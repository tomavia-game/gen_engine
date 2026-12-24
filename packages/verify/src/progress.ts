/**
 * Lock-and-key and win reachability, reported from the abstract state search.
 */
import type { Ctx } from "./context";
import { paidOnTheWay } from "./gifts";
import { unusedItems } from "./uses";
import { isFactRule } from "./facts";
import { isReadRule } from "./reading";
import { buildModel, INF, type Model } from "./solver/model";
import { Engine, search, trace, type SearchResult, type Union } from "./solver/search";
import { Explainer, formatWhy, type Why } from "./solver/explain";

export const DEFAULT_MAX_STATES = 20_000;
/** Difficulty may dip this much below the running maximum before it is flagged. */
export const DIFFICULTY_SLACK = 2;

export interface ProgressNotes {
  model: Model;
  result: SearchResult;
  /**
   * Open worlds whose ordinary search ran out of states: the mission-ordered (paced) search, which goes deep
   * along the mission chain where the ordinary one goes wide. A stage or a mission the ordinary search never
   * got to is only a finding when this one did not get to it either.
   */
  paced?: SearchResult;
}

const short = (steps: string[], max = 10) => (steps.length > max ? [...steps.slice(0, max), `… ${steps.length - max} more`] : steps).join(" → ");

export function checkProgress(ctx: Ctx): void {
  const spec = ctx.spec;
  const model = buildModel(spec);
  const result = search(model, ctx.options.maxStates ?? DEFAULT_MAX_STATES);
  const { union: u, nodes, complete } = result;
  // A big survival world (items, tools, recipes) fills the state budget before the ordinary search has played
  // the last missions; it used to report the finale's last stages as impossible there.
  const paced = !complete && model.open ? search(model, ctx.options.maxStates ?? DEFAULT_MAX_STATES, { paced: true }) : undefined;
  ctx.notes.set("progress", { model, result, ...(paced ? { paced } : {}) } satisfies ProgressNotes);
  const ex = new Explainer(model, u);

  if (!complete) {
    ctx.add("progress.search_truncated", "", `The progression search stopped at ${nodes.length} states; softlock and never-fires results are skipped.`,
      `Simplify branching (fewer conditional dialogue paths or shared keys), or raise maxStates.`);
  }

  // Regions never entered. Regions with no incoming connection at all are already reported as disconnected.
  spec.regions.forEach((r, ri) => {
    if (u.regions.has(r.id) || !model.conns.some((c) => c.to === r.id)) return;
    const why = ex.region(r.id);
    const text = why ? formatWhy(why) : "no order of play reaches it";
    ctx.add(why?.cycle ? "progress.circular" : "progress.region_unreachable", `regions[${ri}]`,
      `Region ${r.id} can never be entered: ${text}.`,
      why?.cycle ? `Break the loop: place what the gate needs outside ${r.id}, or gate the way in on something obtainable earlier.`
        : `Make the requirement obtainable before the way into ${r.id}.`);
  });

  // Gates in reach that never open.
  for (const g of model.gates.values()) {
    if (!u.regions.has(g.region) || (u.pos.get(g.region) ?? 0) < g.pos || u.opened.has(g.id) || everMet(model, u, g.id)) continue;
    // The count check already said exactly how many copies are missing.
    if (ctx.issues.some((i) => i.code === "item.count_short" && i.path === `${g.path}.n`)) continue;
    const why = ex.gate(g.id);
    if (!why) continue;
    ctx.add(why.cycle ? "progress.circular" : "progress.gate_unsatisfiable", g.path,
      `The ${g.label} can never be opened: ${formatWhy(why)}.`,
      `Place what it needs (${g.gate.kind} ${g.gate.ref}) somewhere the player can reach before this gate.`);
  }

  // Win.
  // The declared condition must hold somewhere; a win action alone does not count (that is reported as a bypass).
  const won = result.winning.filter((i) => nodes[i]!.s.won === 1);
  if (!won.length) {
    const why = ex.win();
    ctx.add(why?.cycle ? "progress.circular" : "win.unreachable", "win",
      `The win condition (${spec.win.kind}${spec.win.ref ? ` ${spec.win.ref}` : ""}) can never be met: ${why ? formatWhy(why) : "no order of play reaches it"}.`,
      `Fix the first broken link in that chain.`);
  } else {
    checkCurve(ctx, model, result, won[0]!);
  }
  const bypass = nodes.findIndex((n) => n.s.won === 2);
  if (bypass >= 0 && spec.win.kind !== "survive") {
    ctx.add("win.bypass", "rules", `A win action ends the game before the win condition (${spec.win.kind} ${spec.win.ref}) holds, after: ${short(trace(nodes, bypass))}.`,
      `Guard the win action with a condition on the win quest or flag, or let the win condition alone end the game.`);
  }
  // Any victory (even by a bypassing action) counts as not stuck.
  if (complete && result.winning.length) reportSoftlock(ctx, model, result);

  // Quests that stall.
  spec.quests.forEach((q, qi) => {
    const ua = u.quests.get(q.id);
    const pa = paced?.union.quests.get(q.id);
    const at = ua === undefined ? pa : pa === undefined ? ua : Math.max(ua, pa);
    if (at === q.stages.length) return;
    const starters = model.questStarters.get(q.id) ?? [];
    if (at === undefined && !starters.length) return; // reported as quest.never_started
    // A mission never offered is reported by the open-world pass (open.mission_locked, open.giver_unreachable).
    if (at === undefined && q.mission && model.open) return;
    const severity = q.main ? "error" : "warn";
    const k = at ?? 0;
    // A static quest check already explained this stage.
    if (at !== undefined && ctx.issues.some((i) => i.path.startsWith(`quests[${qi}].stages[${k}]`) && !i.fixed)) return;
    const why = at === undefined ? ex.quest(q.id) : ex.objective(q.id, k);
    const o = q.stages[k]!.objective;
    const path = at === undefined ? `quests[${qi}]` : `quests[${qi}].stages[${k}].objective`;
    const text = why ? formatWhy(why) : `quest ${q.id} never progresses`;
    let code: "quest.stage_unreachable" | "quest.npc_unplaced" | "quest.item_unobtainable" | "progress.circular" = "quest.stage_unreachable";
    if (why?.cycle) code = "progress.circular";
    else if (at !== undefined && (o.type === "talk" || (o.type === "deliver" && model.ix.npcs.has(o.to)))) {
      const npc = model.ix.npcs.get(o.type === "talk" ? o.ref : o.to);
      if (npc && !u.regions.has(npc.region)) code = "quest.npc_unplaced";
    }
    if (code === "quest.stage_unreachable" && at !== undefined && (o.type === "collect" || o.type === "deliver") && (u.items.get(o.ref) ?? 0) < o.n) {
      code = "quest.item_unobtainable";
    }
    ctx.add(code, path, `${at === undefined ? `Quest ${q.id} never starts` : `Stage ${k + 1} of quest ${q.id} can never be completed`}: ${text}.`,
      at === undefined ? `Start ${q.id} from something the player reaches.` : `Make "${q.stages[k]!.text}" achievable: fix the first broken link in that chain.`, severity);
  });

  // Rules that never fire.
  if (complete) {
    spec.rules.forEach((r, ri) => {
      if (u.rules.has(ri) || isFactRule(spec, r) || isReadRule(spec, r)) return;
      const why = ex.rule(ri);
      ctx.add("rule.never_fires", `rules[${ri}]`, `Rule ${r.id} never fires in any order of play${why ? `: ${formatWhy(why)}` : ""}.`,
        `Check its trigger (${r.on}${r.ref ? ` ${r.ref}` : ""}) and conditions.`);
    });
  }

  // Items with no source at all.
  spec.items.forEach((it, ii) => {
    if ((model.itemSources.get(it.id) ?? []).length) return;
    ctx.add("item.unobtainable", `items[${ii}]`, `Nothing gives the player ${it.id}: no treasure beat, chest, drop, shop, start item or give_item names it.`,
      `Name it in a treasure or secret beat ref, a drop, a shop or a give_item action, or delete it.`);
  });

  // Plain items (currency, quest items) that nothing reads (round B, Straw Sentinel): picking them up does nothing.
  const unused = new Set(unusedItems(spec));
  spec.items.forEach((it, ii) => {
    if (!unused.has(it.id)) return;
    ctx.add("item.no_use", `items[${ii}]`, `Nothing reads ${it.id} (${it.kind}): no shop, gate, objective, condition, rule or recipe uses it, so picking it up does nothing.`,
      it.kind === "currency" ? "Sell something for it in a shop, or make it a collectible the HUD counts." : "Use it in a quest objective, gate or delivery, or delete it.");
  });

  // Keys that open nothing.
  const anonymousDoors = new Set(spec.regions.filter((r) => r.beats.some((b) => b.beat === "key_door" && !b.ref)).map((r) => r.id));
  spec.items.forEach((it, ii) => {
    if (it.kind !== "key" || model.keyGates.has(it.id)) return;
    if ([...model.gates.values()].some((g) => g.gate.ref === it.id)) return;
    const local = (model.itemSources.get(it.id) ?? []).some((s) => s.type === "treasure" && anonymousDoors.has(s.region));
    if (!local) {
      ctx.add("item.key_unused", `items[${ii}]`, `Key ${it.id} opens nothing: no gate names it.`,
        `Gate a connection or door with { kind: "key", ref: "${it.id}" }, or change its kind.`);
    }
  });

  for (const t of u.teachEarly) {
    const [rid, idx] = t.split(":");
    const ri = spec.regions.findIndex((r) => r.id === rid);
    const b = spec.regions[ri]!.beats[Number(idx)]!;
    if (paidOnTheWay(model, b.ref, rid!, Number(idx))) continue;
    ctx.add("progress.teach_order", `regions[${ri}].beats[${idx}]`, `The teach beat for ${b.ref} in ${rid} can be reached before the player has ${b.ref}.`,
      `Put the ${b.ref} source (treasure beat or grant) before this teach beat in ${rid}.`);
  }
}

function everMet(m: Model, u: Union, id: string): boolean {
  const g = m.gates.get(id)!.gate;
  switch (g.kind) {
    case "key": return u.opened.has(id);
    case "items": return (u.items.get(g.ref) ?? 0) >= Math.max(1, g.n);
    case "ability": return u.abilities.has(g.ref);
    case "flag": return u.flags.has(g.ref);
    case "quest": { const q = m.ix.quests.get(g.ref); return !!q && u.quests.get(g.ref) === q.stages.length; }
    case "boss": return u.bosses.has(g.ref);
    case "clear": return u.enemies.size > 0 || m.startCanDamage;
    case "tool": return (u.tools.get(g.ref) ?? 0) >= Math.max(1, g.n);
    case "rep": return (u.rep.get(g.ref) ?? m.open?.repStart.get(g.ref) ?? 0) >= g.n;
    case "vehicle": return u.vehicleKinds.has(g.ref);
    default: return false;
  }
}

/** A reachable state from which no win is reachable (the one progress.softlock reports), or -1. */
export function softlockNode(res: SearchResult): number {
  const { nodes } = res;
  const pred: number[][] = nodes.map(() => []);
  nodes.forEach((n, i) => n.succ.forEach((j) => pred[j]!.push(i)));
  const canWin = new Uint8Array(nodes.length);
  const stack = [...res.winning];
  for (const i of stack) canWin[i] = 1;
  while (stack.length) {
    const i = stack.pop()!;
    for (const p of pred[i]!) if (!canWin[p]) { canWin[p] = 1; stack.push(p); }
  }
  return nodes.findIndex((n, i) => !canWin[i] && !n.s.lost && n.s.won === 0);
}

/** Find a reachable state from which no win is reachable, and explain it. */
function reportSoftlock(ctx: Ctx, model: Model, res: SearchResult): void {
  const { nodes } = res;
  const stuck = softlockNode(res);
  if (stuck < 0) return;

  // Explain from what is still possible after the fatal step.
  const engine = new Engine(model);
  const seen = new Set<number>([stuck]);
  const work = [stuck];
  while (work.length) {
    const i = work.pop()!;
    engine.record(nodes[i]!.s);
    for (const j of nodes[i]!.succ) if (!seen.has(j)) { seen.add(j); work.push(j); }
  }
  const why: Why | null = new Explainer(model, engine.union).win();
  const steps = trace(nodes, stuck);
  const s = nodes[stuck]!.s;
  const missing = why ? formatWhy(why) : "the win condition";
  const keyHint = [...model.keyGates.keys()].some((k) => s.count(k) < INF / 2 && steps.some((x) => x.startsWith(`use ${k} `)));
  ctx.add("progress.softlock", "win",
    `The game can become unwinnable: after ${short(steps)}, ${missing}.`,
    keyHint
      ? `A key is consumed in an order that strands a later need: give one key per door and make quest stages need the door opened (reach) rather than the key held.`
      : `Make sure no choice or order of play destroys something the win needs (a consumed item, an exclusive choice, a missed one-time event).`);
}

function checkCurve(ctx: Ctx, model: Model, res: SearchResult, win: number): void {
  // Regions in order of first entry along the first winning trace.
  const chain: number[] = [];
  for (let n = win; n >= 0; n = res.nodes[n]!.parent) chain.push(n);
  chain.reverse();
  const order: string[] = [];
  for (const i of chain) for (const r of res.nodes[i]!.s.regions) if (!order.includes(r)) order.push(r);
  let top = 0;
  let topRegion = "";
  for (const id of order) {
    const r = model.ix.regions.get(id)!;
    if (r.difficulty < top - DIFFICULTY_SLACK) {
      const ri = ctx.spec.regions.indexOf(r);
      ctx.add("progress.difficulty_curve", `regions[${ri}].difficulty`,
        `${id} (difficulty ${r.difficulty}) comes after ${topRegion} (difficulty ${top}) on the way to the win.`,
        `Raise ${id}'s difficulty to at least ${top - DIFFICULTY_SLACK}, or reorder the regions.`);
    }
    if (r.difficulty > top) { top = r.difficulty; topRegion = id; }
  }
}
