/**
 * Wayfinding: engine-written quest instructions, quest targets and the guide.
 *
 * `refreshGuide` runs at the end of every step. It is cheap per tick (follow
 * moving targets, count the no-progress timer) and recomputes the plans only
 * when something that matters happened (`d.guideDirty`, set by events and
 * signals) or every half second. All of its state lives in GameData, so a
 * loaded save continues exactly like the original run.
 */
import { placeInSentence, type Exit, type GuideView, type Objective, type ObjectiveTarget } from "@gen/spec";
import type { QuestData } from "../data";
import type { Entity } from "../entity";
import type { Game } from "../game";
import { Knowledge } from "./knowledge";
import { Ctx } from "./places";
import { Planner, type Plan, type Spot } from "./plan";
import { howFits, keyForText } from "./how";
import { HOW_GUIDES, OBJECTIVE_GUIDES } from "./registry";
import { trackedQuest } from "../open/tutorial/data";
import { bossName, enemyCount, itemCount, itemOne, landmarkName, npcName } from "./names";
import { sentence } from "./words";
import { nightGuide } from "./night";

/** Recompute at least this often (ticks) while playing, so slow changes (walking past a landmark) show. */
const REFRESH_TICKS = 30;
/** Seconds without getting closer to the guide's target before it is repeated as a hint. */
export const NAG_SECONDS = 45;

const known = new WeakMap<Game, Knowledge>();

export function knowledge(g: Game): Knowledge {
  let k = known.get(g);
  if (!k) {
    k = new Knowledge(g.spec, g.world);
    known.set(g, k);
  }
  return k;
}

/** Plain words for a plan whose spot may be elsewhere: add which exit to take. */
function withDirections(c: Ctx, plan: Plan): string {
  const s = plan.spot;
  if (!s || s.area === c.area) return plan.text;
  const r = c.route(c.area, s.area, true) ?? c.route(c.area, s.area);
  const ex = r?.[0];
  if (!ex) return plan.text;
  const open = openExit(c, ex);
  if (open) return open.words ? `${plan.text} ${open.words}` : plan.text;
  return `${plan.text} ${c.exitDirections(c.area, ex)}`;
}

/**
 * Exits of an open world read as buildings, not compass exits: inside a building the way
 * is out of it ("Leave Juno's Loft."); in the open area an exit is a building's door (its
 * name and district are already in the sentence) or the entrance of a special region
 * ("Its entrance is in the Glass Mile."). Null outside open worlds.
 */
function openExit(c: Ctx, ex: Exit): { words: string; label: string } | null {
  const g = c.g;
  if (!g.spec.open) return null;
  const here = g.world.areas[c.area]!;
  const to = g.world.areas[ex.toArea];
  if (here.parent && to?.open) {
    const poi = to.open.pois.find((p) => p.interior === here.id);
    const name = poi ? placeInSentence(poi.name) : "";
    return { words: name ? `Leave ${name}.` : "Go back outside.", label: "the way out" };
  }
  if (here.open && to) {
    const poi = here.open.pois.find((p) => p.interior === to.id);
    if (poi) return { words: "", label: placeInSentence(poi.name) };
    const door = { x: ex.rect.x + ex.rect.w / 2, y: ex.rect.y + ex.rect.h / 2 };
    return { words: `Its entrance is ${c.where(c.area, door)}.`, label: `the way to ${placeInSentence(c.k.regionName(to.regionId))}` };
  }
  return null;
}

/** The target in the current area for a spot: the spot itself, or the exit toward it. */
export function targetOf(c: Ctx, s: Spot | null): ObjectiveTarget | null {
  if (!s) return null;
  if (s.area === c.area) {
    const t: ObjectiveTarget = { area: s.area, x: s.x, y: s.y, label: s.label };
    if (s.entity) t.entity = s.entity;
    return t;
  }
  const r = c.route(c.area, s.area, true) ?? c.route(c.area, s.area);
  const ex = r?.[0];
  if (!ex) return null;
  const open = openExit(c, ex);
  if (open) return { area: c.area, x: ex.rect.x + ex.rect.w / 2, y: ex.rect.y + ex.rect.h / 2, label: open.label };
  return c.exitTarget(ex, c.k.regionOf(s.area));
}

/** The instruction for a quest's current stage, composed now (used for quest events too). */
export function stageInstruction(g: Game, q: QuestData): { text: string; target: ObjectiveTarget | null } {
  const qd = g.spec.quests.find((x) => x.id === q.id);
  const st = qd?.stages[q.stage];
  if (!qd || !st) return { text: "", target: null };
  const c = new Ctx(g, knowledge(g));
  return instructionIn(c, st.objective, q, st.text);
}

function instructionIn(c: Ctx, o: Objective, q: QuestData, fallback: string): { text: string; target: ObjectiveTarget | null } {
  let plan: Plan | null = null;
  const p = new Planner(c, false);
  try {
    plan = p.objective(o, q);
  } catch (err) {
    c.g.warnOnce(`guide:${o.type}`, `instruction for ${o.type} failed: ${(err as Error).message}`);
  }
  if (!plan) return { text: (c.g.spec.open && namedFallback(c, o)) || sentence(fallback), target: null };
  return { text: withDirections(c, plan), target: stageTarget(p, o, q, plan) };
}

/**
 * Open worlds: when nothing in the world can be pointed at yet (the item is not out
 * there yet), the stage is still said from names, not from the model's tracker text.
 */
function namedFallback(c: Ctx, o: Objective): string {
  const k = c.k;
  switch (o.type) {
    case "collect":
      return sentence(`Get ${o.n > 1 ? itemCount(k, o.ref, o.n) : itemOne(k, o.ref)}`);
    case "talk":
      return k.npcs.has(o.ref) ? sentence(`Talk to ${npcName(k, o.ref)}`) : "";
    case "defeat":
      return sentence(`Defeat ${k.bosses.has(o.ref) ? bossName(k, o.ref) : enemyCount(k, o.ref, Math.max(1, o.n))}`);
    case "deliver":
      return k.npcs.has(o.to) ? sentence(`Bring ${itemCount(k, o.ref, Math.max(1, o.n))} to ${npcName(k, o.to)}`) : "";
    case "reach":
      return sentence(`Reach ${k.regions.has(o.ref) ? placeInSentence(k.regionName(o.ref)) : landmarkName(k, o.ref)}`);
    default:
      return "";
  }
}

/** The target of a plan for an objective: the objective's own targeter when it has one, else the plan's spot. */
function stageTarget(p: Planner, o: Objective, q: QuestData | null, plan: Plan): ObjectiveTarget | null {
  const own = OBJECTIVE_GUIDES[o.type]?.target?.(p, o, q, plan);
  return own === undefined ? targetOf(p.c, plan.spot) : own;
}

/**
 * The objective the guide works toward: the first active main quest stage, else the win
 * condition. In an open world the active mission comes first whatever its kind (only one
 * runs at a time), and with none active the guide works toward the finale mission, so it
 * walks back through the mission chain to the next giver.
 */
function mainGoal(g: Game): { o: Objective; q: QuestData | null; fallback: string } | null {
  if (g.spec.open) {
    for (const q of g.d.quests) {
      if (q.state !== "active") continue;
      const qd = g.spec.quests.find((x) => x.id === q.id);
      const st = qd?.mission ? qd.stages[q.stage] : undefined;
      if (st) return { o: st.objective, q, fallback: st.text };
    }
  }
  for (const q of g.d.quests) {
    if (q.state !== "active") continue;
    const qd = g.spec.quests.find((x) => x.id === q.id);
    if (!qd?.main) continue;
    const st = qd.stages[q.stage];
    if (st) return { o: st.objective, q, fallback: st.text };
  }
  const w = g.spec.win;
  if (w.kind === "boss") return { o: { type: "defeat", ref: w.ref, to: "", n: 1 }, q: null, fallback: w.text };
  if (w.kind === "flag") return { o: { type: "choice", ref: w.ref, to: "", n: 1 }, q: null, fallback: w.text };
  if (w.kind === "survive") return { o: { type: "survive", ref: "", to: "", n: w.n }, q: null, fallback: "" };
  return null;
}

function computeGuide(c: Ctx): GuideView | null {
  const g = c.g;
  const goal = mainGoal(g);
  let plan: Plan | null = null;
  const p = new Planner(c, true);
  const finale = goal?.q ? "" : openFinale(g);
  // Work from the first unfinished mission of the chain, not the finale, so a long story
  // never runs the planner out of depth (and never falls back to the win text).
  const front = finale ? openFront(g, finale) : "";
  try {
    if (front) plan = p.questDone(front);
    if (!plan && finale && front !== finale) plan = new Planner(c, true).questDone(finale);
    if (!plan && goal) plan = goal.q ? p.within(goal.q.id, () => p.objective(goal.o, goal.q)) : p.objective(goal.o, goal.q);
    else if (!plan && g.spec.win.kind === "quest" && g.spec.win.ref) plan = p.questDone(g.spec.win.ref);
  } catch (err) {
    g.warnOnce("guide:plan", `guide failed: ${(err as Error).message}`);
  }
  if (plan) {
    const target = goal && !finale && !plan.reason ? stageTarget(p, goal.o, goal.q, plan) : targetOf(c, plan.spot);
    const view: GuideView = { instruction: withDirections(c, plan), reason: plan.reason, target };
    if (g.spec.open) openExtras(c, view, plan, finale ? null : goal, front);
    return view;
  }
  if (!goal) return null;
  // Nothing sensible to work back through: the stage's own instruction.
  const own = goal.q ? instructionIn(c, goal.o, goal.q, goal.fallback) : { text: sentence(goal.fallback), target: null };
  if (!own.text) return null;
  const view: GuideView = { instruction: own.text, reason: "", target: own.target };
  if (g.spec.open) openExtras(c, view, { text: own.text, reason: "", spot: null }, goal, "");
  return view;
}

/** Open worlds: the mission the guide works toward when none is active (the finale, else the last main mission not done). */
function openFinale(g: Game): string {
  if (!g.spec.open) return "";
  const missions = g.spec.quests.filter((q) => q.mission && q.main);
  const pick = missions.find((q) => q.mission!.kind === "finale") ?? missions[missions.length - 1];
  if (!pick) return "";
  return g.d.quests.find((x) => x.id === pick.id)?.state === "done" ? "" : pick.id;
}

/**
 * Where the guide starts when no mission is active: the mission the player chose to track,
 * else the first unfinished mission on the way to the finale, found by walking back through
 * the `quest` requirements one step at a time (no recursion, so chains of any length cost
 * the same as one). The planner then works back from there only through what that mission
 * itself needs.
 */
export function openFront(g: Game, finale: string): string {
  const tracked = trackedQuest(g);
  if (tracked) return tracked;
  const state = (id: string) => g.d.quests.find((x) => x.id === id)?.state;
  let cur = finale;
  const seen = new Set<string>();
  while (!seen.has(cur)) {
    seen.add(cur);
    const qd = g.spec.quests.find((x) => x.id === cur);
    if (!qd?.mission || state(cur) === "active") return cur;
    const prev = qd.mission.requires.find((r) => r.kind === "quest" && !!r.ref && state(r.ref) !== "done" && g.spec.quests.some((x) => x.id === r.ref));
    if (!prev) return cur;
    cur = prev.ref!;
  }
  return cur;
}

/** The HOW_GUIDES key each view's `how` line was written from (for tests and debugging). */
const HOW_KEYS = new WeakMap<GuideView, string>();

/** The key the guide's `how` line came from ("step:fight", "gate:tool", an objective type), or "". */
export function howKeyOf(view: GuideView | null | undefined): string {
  return view ? HOW_KEYS.get(view) ?? "" : "";
}

/**
 * Open worlds: fill `how`, `progress` and `after` for the step. `how` is the plan's own
 * line, else the objective's when the step is the stage itself, else the line its words
 * name. Each must fit the step's words (guide/how.ts `howFits`): a detour on the way to a
 * fight shows how to do the detour, and a fight never shows how to mine. `progress` is the
 * plan's count, else the stage's. `after` is what follows: the stage itself after a
 * detour, the next stage after a stage, or the mission's first step after going to its giver.
 */
function openExtras(c: Ctx, view: GuideView, plan: Plan, goal: { o: Objective; q: QuestData | null } | null, front: string): void {
  const g = c.g;
  const stageItself = !!goal?.q && !plan.reason;
  const at = (key: string, o?: Objective) => {
    const fn = HOW_GUIDES[key];
    return fn ? fn({ g, ...(o ? { o } : {}), name: plan.spot?.label ?? "", driving: !!g.d.state.open?.vehicle }) : "";
  };
  let how = "";
  let key = "";
  if (plan.how && howFits(plan.howKey ?? "", plan.text)) (how = plan.how), (key = plan.howKey ?? "");
  if (!how && stageItself && howFits(goal!.o.type, plan.text)) (how = at(goal!.o.type, goal!.o)), (key = goal!.o.type);
  // G2: a step another system wrote (a roof route, a crop, a hunt) is known by its first words.
  if (!how) {
    const k = keyForText(plan.text);
    if (k) (how = at(k, goal?.o)), (key = k);
  }
  if (!how) (how = doorHow(c, plan)), (key = how ? "door" : "");
  // G2: what fails the stage that changes how to do it (stay hidden): `fail:<kind>` lines.
  const fails = goal?.q ? g.spec.quests.find((x) => x.id === goal.q!.id)?.stages[goal.q.stage]?.fail : undefined;
  for (const f of fails ?? []) {
    const fn = HOW_GUIDES[`fail:${f.kind}`];
    const line = fn ? fn({ g, o: goal!.o, name: "", driving: !!g.d.state.open?.vehicle }) : "";
    if (line && !how.includes(line)) how = how ? `${how} ${line}` : line;
  }
  if (how) {
    view.how = how;
    HOW_KEYS.set(view, key);
  }
  let progress = plan.progress;
  if (!progress && stageItself) {
    const qv = g.d.state.quests.find((x) => x.id === goal!.q!.id);
    if (qv && qv.goal > 1) progress = { n: Math.min(qv.progress, qv.goal), of: qv.goal };
  }
  if (progress) view.progress = progress;
  const after = afterLines(c, plan, goal, front);
  if (after.length) view.after = after;
}

/**
 * G2: a step whose spot is inside a building the player is outside of (or the other way
 * round) says how to go through the door, when nothing else said how.
 */
function doorHow(c: Ctx, plan: Plan): string {
  const s = plan.spot;
  const g = c.g;
  if (!s || s.area === c.area) return "";
  const here = g.world.areas[c.area];
  const to = g.world.areas[s.area];
  if (!here || !to) return "";
  const key = here.open && to.parent ? "step:enter" : here.parent && !to.parent ? "step:leave" : "";
  const fn = key ? HOW_GUIDES[key] : undefined;
  return fn ? fn({ g, name: s.label, driving: !!g.d.state.open?.vehicle }) : "";
}

/** At most two short lines of what follows the step. */
function afterLines(c: Ctx, plan: Plan, goal: { o: Objective; q: QuestData | null } | null, front: string): string[] {
  const g = c.g;
  const q = goal?.q;
  if (q) {
    const qd = g.spec.quests.find((x) => x.id === q.id);
    if (!qd) return [];
    if (plan.reason) {
      const line = g.d.state.quests.find((x) => x.id === q.id)?.instruction ?? "";
      return line ? [line] : [];
    }
    const nx = qd.stages[q.stage + 1];
    if (nx) {
      const text = instructionIn(c, nx.objective, { id: q.id, state: "active", stage: q.stage + 1, progress: 0, timer: 0, base: 0 }, nx.text).text;
      return text ? [text] : [];
    }
    if (!qd.mission) return [];
    // The mission this one opens, and where it is taken (issue #152: the finale's giver stood 180 m away, and
    // nothing during the last step said the next move was a trip back to her).
    const next = openedBy(c, qd.id);
    return next ? [`That finishes ${qd.title}.`, next] : [`That finishes ${qd.title}.`];
  }
  if (!front) return [];
  const qd = g.spec.quests.find((x) => x.id === front);
  const fq = g.d.quests.find((x) => x.id === front);
  const first = qd?.stages[0];
  if (!qd?.mission || !fq || fq.state === "active" || !first) return [];
  const text = instructionIn(c, first.objective, { id: qd.id, state: "inactive", stage: 0, progress: 0, timer: 0, base: 0 }, first.text).text;
  return [text ? `${qd.title}: ${text}` : `${qd.title}.`];
}

/**
 * "King of the Cannery: Talk to Maggie Doyle in Blue Anchor Bar in Fishtown." for the story mission (the finale
 * first) that finishing `quest` makes available, taken from a giver; "" when none is, or it is not certain (another
 * requirement still open).
 */
function openedBy(c: Ctx, quest: string): string {
  const g = c.g;
  if (!g.spec.open) return "";
  const order = { finale: 0, story: 1, side: 2, activity: 3 } as const;
  const list = g.spec.quests
    .filter((x) => x.mission && (x.mission.kind === "finale" || x.mission.kind === "story") && x.mission.giver && x.mission.requires.some((r) => r.kind === "quest" && r.ref === quest))
    .sort((a, b) => order[a.mission!.kind] - order[b.mission!.kind]);
  for (const qd of list) {
    const st = g.d.quests.find((x) => x.id === qd.id);
    if (!st || st.state !== "inactive") continue;
    const ready = qd.mission!.requires.every((r) => r.ref === quest || (r.kind === "quest" && g.d.quests.find((x) => x.id === r.ref)?.state === "done"));
    if (!ready) continue;
    let plan: Plan | null = null;
    try {
      plan = new Planner(c, false).talk(qd.mission!.giver);
    } catch (err) {
      g.warnOnce("guide:opened", `next mission line failed: ${(err as Error).message}`);
    }
    return plan ? `${qd.title}: ${withDirections(c, plan)}` : "";
  }
  return "";
}

function sameExtras(a: GuideView, b: GuideView): boolean {
  if (a.how !== b.how || a.progress?.n !== b.progress?.n || a.progress?.of !== b.progress?.of) return false;
  const x = a.after ?? [];
  const y = b.after ?? [];
  return x.length === y.length && x.every((l, i) => l === y[i]);
}

function sameTarget(a: ObjectiveTarget | null, b: ObjectiveTarget | null): boolean {
  if (!a || !b) return a === b;
  return a.area === b.area && a.entity === b.entity && a.label === b.label && Math.abs(a.x - b.x) < 1e-6 && Math.abs(a.y - b.y) < 1e-6;
}

/**
 * While the fight's boss is shielded (boss/patterns/shield_phase.ts), its hits do nothing until its
 * pylons or the minions it named fall, and nothing in the game said so (#136): the step is what
 * breaks the shield, with the nearest of them as the target. Regional games for now, like the
 * sealed-room step (#135).
 */
export function bossShieldGuide(g: Game): GuideView | null {
  if (g.spec.open || !g.d.bossId) return null;
  const b = g.get(g.d.bossId) as Entity | undefined;
  const shield = b?.alive ? b.boss?.shield : null;
  if (!b || !shield) return null;
  const p = g.player;
  let best: Entity | undefined;
  let bestD = Infinity;
  for (const id of shield.ids as number[]) {
    const e = g.get(id) as Entity | undefined;
    if (!e || !e.alive) continue;
    const d = (e.x - p.x) * (e.x - p.x) + (e.y - p.y) * (e.y - p.y);
    if (d < bestD || (d === bestD && best && e.id < best.id)) (best = e), (bestD = d);
  }
  if (!best) return null;
  const boss = g.spec.bosses.find((x) => x.id === b.ref)?.name ?? "the boss";
  const minion = best.kind === "enemy" ? (g.spec.enemies.find((x) => x.id === best!.ref)?.name ?? "") : "";
  const instruction = minion
    ? `Defeat every ${minion} to drop ${boss}'s shield, then strike.`
    : `Break the glowing pylons to drop ${boss}'s shield, then strike.`;
  const target: ObjectiveTarget = { area: g.area.id, x: best.x, y: g.side ? best.y - best.h / 2 : best.y, entity: best.id, label: minion || "a shield pylon" };
  return { instruction, reason: "", target };
}

/** What the guide says while a room that shuts its doors holds the player (#135). */
export const SEALED_ROOM_LINE = "Clear the room: the doors open when every enemy is down.";

/**
 * A room that shuts its doors holds the player until its enemies are down (rooms.ts). The quest's
 * route points beyond a shut door, so while the room is sealed the step is the room itself, with
 * the nearest foe still inside as the target. A boss arena has its own guide.
 */
function sealedRoomGuide(g: Game): GuideView | null {
  const s = g.d.state;
  // Regional games only for now: in the open-world acceptance drill pass (a forced fail, then Retry) the
  // open-world bot, which follows the guide, did not finish with this step in place; see ROOT-CAUSES #135.
  if (g.spec.open || !s.roomId || !g.d.sealed.includes(s.roomId) || g.d.bossId) return null;
  const p = g.player;
  let best: Entity | undefined;
  let bestD = Infinity;
  for (const id of s.sealFoes ?? []) {
    const e = g.get(id) as Entity | undefined;
    if (!e || !e.alive) continue;
    const d = (e.x - p.x) * (e.x - p.x) + (e.y - p.y) * (e.y - p.y);
    if (d < bestD || (d === bestD && best && e.id < best.id)) (best = e), (bestD = d);
  }
  const name = best ? (g.spec.enemies.find((x) => x.id === best!.ref)?.name ?? "") : "";
  const target: ObjectiveTarget | null = best ? { area: g.area.id, x: best.x, y: g.side ? best.y - best.h / 2 : best.y, entity: best.id, label: name || "an enemy" } : null;
  return { instruction: SEALED_ROOM_LINE, reason: "", target };
}

/** Recompute instructions, targets and the guide now. */
export function recomputeGuide(g: Game): void {
  const s = g.d.state;
  g.d.guideDirty = false;
  g.d.guideT = s.tick;
  const c = new Ctx(g, knowledge(g));
  for (let i = 0; i < s.quests.length; i++) {
    const v = s.quests[i]!;
    const q = g.d.quests[i];
    if (!q || q.id !== v.id) continue;
    if (q.state !== "active") {
      v.instruction = q.state === "done" ? `${v.title}: done.` : "";
      v.target = null;
      continue;
    }
    const st = g.spec.quests.find((x) => x.id === q.id)?.stages[q.stage];
    const r = st ? instructionIn(c, st.objective, q, st.text) : { text: "", target: null };
    v.instruction = r.text;
    if (!sameTarget(v.target, r.target)) v.target = r.target;
  }
  const step = computeGuide(c);
  // Night falling away from shelter: getting back comes before the step (open worlds with dangerous nights).
  const next = bossShieldGuide(g) || sealedRoomGuide(g) || (g.spec.open && nightGuide(g, step)) || step;
  const cur = s.guide;
  if (!next) s.guide = null;
  else if (!cur || cur.instruction !== next.instruction || cur.reason !== next.reason || !sameTarget(cur.target, next.target) || !sameExtras(cur, next)) s.guide = next;
}

/** Live targets follow their entity; no allocation. */
function follow(g: Game, t: ObjectiveTarget | null): void {
  if (!t || t.entity === undefined) return;
  const e = g.get(t.entity) as Entity | undefined;
  if (!e || !e.alive) {
    g.d.guideDirty = true;
    return;
  }
  t.x = e.x;
  t.y = g.side ? e.y - e.h / 2 : e.y;
}

/** End of every step: keep the read model current. */
export function refreshGuide(g: Game): void {
  const s = g.d.state;
  const mode = s.mode;
  if (mode === "title" || mode === "intro" || mode === "won" || mode === "lost") {
    if (s.guide) s.guide = null;
    if (mode === "won" || mode === "lost") for (const v of s.quests) v.target = null;
    return;
  }
  if (g.d.guideDirty || s.tick - (g.d.guideT ?? -1e9) >= REFRESH_TICKS) recomputeGuide(g);
  for (const v of s.quests) follow(g, v.target);
  follow(g, s.guide?.target ?? null);
  if (mode === "playing") nag(g);
}

/** No headway toward the guide's target for a while: say the step again, once per step. */
function nag(g: Game): void {
  const s = g.d.state;
  const gd = s.guide;
  const t = gd?.target;
  const n = (g.d.nag ??= { key: "", best: 0, t: 0 });
  if (!gd || !t || t.area !== s.areaId) {
    n.t = 0;
    return;
  }
  const p = g.player;
  const d = Math.hypot(p.x - t.x, (g.side ? p.y - p.h / 2 : p.y) - t.y);
  // Next to the target, or fighting a boss: the player knows where to go.
  if (d < 6 || s.boss) {
    n.t = 0;
    n.best = Math.min(n.best, d);
    return;
  }
  if (n.key !== gd.instruction) {
    n.key = gd.instruction;
    n.best = d;
    n.t = 0;
    return;
  }
  if (d < n.best - 1) {
    n.best = d;
    n.t = 0;
    return;
  }
  n.t += g.dt;
  if (n.t < NAG_SECONDS) return;
  n.t = 0;
  const told = `guide:${gd.instruction}`;
  if (g.d.hints.includes(told)) return;
  g.d.hints.push(told);
  g.emit({ t: "hint", about: "guide", text: gd.reason ? `${gd.reason} ${gd.instruction}` : gd.instruction });
}

