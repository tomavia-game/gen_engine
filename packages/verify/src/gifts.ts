import type { Action, Cond, GameSpec, Item, Quest } from "@gen/spec";
import type { Ctx } from "./context";
import { buildModel, type Model, type Source } from "./solver/model";
import { search, type Union } from "./solver/search";
import { copiesAsked } from "./promises";
import { forEachActionList } from "./view";

type Spec = GameSpec;

const GIFT_KINDS = new Set<Item["kind"]>(["ability", "key", "quest", "weapon"]);
const PAID = new Set(["deliver", "defeat", "activate", "defend", "survive", "clear"]);
const PLACED = new Set<Source["type"]>(["treasure", "object"]);
const NEVER = "never_paid";
const SEARCH_STATES = 4_000;
const GAME_STATES = 4 * SEARCH_STATES;

export interface Gift {
  item: string;
  quest: number;
  stage: number;
  payers: string[];
  placed: Extract<Source, { type: "treasure" | "object" }>[];
  early: boolean;
}

const gives = (a: Action, item: string) => (a.do === "give_item" || a.do === "spawn_item") && a.ref === item;

function mainChain(spec: Spec): Set<string> {
  const out = new Set<string>();
  const start = spec.win.kind === "quest" ? spec.quests.find((q) => q.id === spec.win.ref) : undefined;
  const add = (q: Quest | undefined) => {
    if (!q || out.has(q.id)) return;
    out.add(q.id);
    for (const p of spec.quests) if (p.next === q.id && p.main) add(p);
  };
  add(start);
  return out;
}

function doneBy(spec: Spec, c: Cond): { quest: number; stage: number } | null {
  if (c.test === "quest" && c.op === "done") {
    const quest = spec.quests.findIndex((q) => q.id === c.ref);
    return quest < 0 ? null : { quest, stage: spec.quests[quest]!.stages.length - 1 };
  }
  if (c.test !== "flag" || c.op === "not") return null;
  const setters: { quest: number; stage: number }[] = [];
  let others = spec.objects.some((o) => o.flag === c.ref) || JSON.stringify(spec.behaviors).includes(`"${c.ref}"`);
  forEachActionList(spec, (arr, path) => {
    if (!(arr as Action[]).some((a) => a.do === "set_flag" && a.ref === c.ref)) return;
    const m = /^quests\[(\d+)\]\.stages\[(\d+)\]\.then/.exec(path);
    if (m) setters.push({ quest: Number(m[1]), stage: Number(m[2]) });
    else others = true;
  });
  return !others && setters.length === 1 ? setters[0]! : null;
}

export function paidBy(spec: Spec, path: string): { quest: number; stage: number } | null {
  let m = /^quests\[(\d+)\]\.(?:stages\[(\d+)\]\.then|rewards)/.exec(path);
  if (m) return { quest: Number(m[1]), stage: m[2] === undefined ? spec.quests[Number(m[1])]!.stages.length - 1 : Number(m[2]) };
  m = /^rules\[(\d+)\]/.exec(path);
  if (m) {
    const r = spec.rules[Number(m[1])]!;
    const quest = spec.quests.findIndex((q) => q.id === r.ref);
    if (quest < 0 || r.if.length) return null;
    const stages = spec.quests[quest]!.stages.length;
    if (r.on === "quest_done") return { quest, stage: stages - 1 };
    return r.on === "quest_stage" && r.n >= 1 && r.n <= stages ? { quest, stage: r.n - 1 } : null;
  }
  m = /^dialogues\[(\d+)\]\.nodes\[(\d+)\]/.exec(path);
  if (!m) return null;
  const d = spec.dialogues[Number(m[1])]!;
  const node = d.nodes[Number(m[2])]!.id;
  const leads = (from: string) => {
    const seen = new Set<string>();
    const walk = (id: string) => {
      const n = d.nodes.find((x) => x.id === id);
      if (!n || seen.has(id)) return;
      seen.add(id);
      walk(n.next);
      for (const c of n.choices) walk(c.next);
    };
    walk(from);
    return seen.has(node);
  };
  const by = d.starts.filter((s) => leads(s.node)).map((s) => s.if.map((c) => doneBy(spec, c)).find((x) => x) ?? null);
  const first = by[0];
  return first && by.every((x) => x && x.quest === first.quest && x.stage === first.stage) ? first : null;
}

export function payPlace(model: Model, quest: number, stage: number): { region: string; beat: number } | null {
  const o = model.spec.quests[quest]!.stages[stage]!.objective;
  const id = o.type === "deliver" ? o.to : o.ref;
  const p = model.objects.find((x) => x.value.id === id) ?? model.npcs.find((x) => x.value.id === id) ?? model.bossAt.get(id);
  const region = p?.region ?? (model.ix.regions.has(id) ? id : "");
  return region ? { region, beat: p && p.pos > 0 ? p.pos : -1 } : null;
}

export function paidOnTheWay(model: Model, ability: string, region: string, beat: number): boolean {
  const ids = model.spec.items.filter((i) => i.kind === "ability" && i.ref === ability).map((i) => i.id);
  return ids.flatMap((id) => model.itemSources.get(id) ?? []).some((s) => {
    const by = s.type === "action" ? paidBy(model.spec, s.path) : null;
    const at = by && payPlace(model, by.quest, by.stage);
    return !!at && at.region === region && at.beat >= 0 && at.beat < beat;
  });
}

export function keysAsked(model: Model, item: string): string[] {
  const opened = new Set<string>();
  forEachActionList(model.spec, (arr, path) => {
    const list = arr as Action[];
    const by = list.some((a) => gives(a, item)) ? paidBy(model.spec, path) : null;
    if (by) for (const a of list) if (a.do === "open") opened.add(model.objectGate.get(a.ref) ?? "");
  });
  return (model.keyGates.get(item) ?? []).filter((id) => !opened.has(id) || model.conns.some((c) => c.gateId === id));
}

function foundBefore(spec: Spec, g: Pick<Gift, "item" | "quest" | "stage">, budget: { states: number }): boolean {
  if (budget.states <= 0) return false;
  const s = structuredClone(spec);
  s.player.items = s.player.items.filter((i) => i.item !== g.item);
  for (const x of [...s.enemies, ...s.bosses]) x.drops = x.drops.filter((d) => d.item !== g.item);
  for (const n of s.npcs) n.shop = n.shop.filter((x) => x.item !== g.item);
  forEachActionList(s, (arr) => {
    const list = arr as Action[];
    for (let i = list.length - 1; i >= 0; i--) if (gives(list[i]!, g.item)) list.splice(i, 1);
  });
  s.quests[g.quest]!.stages[g.stage]!.objective = { type: "choice", ref: NEVER, to: "", n: 1 };
  const got = (u: Union) => (u.items.get(g.item) ?? 0) > 0;
  const r = search(buildModel(s), Math.min(SEARCH_STATES, budget.states), { until: got });
  budget.states -= r.nodes.length;
  return got(r.union);
}

export function doubledGifts(spec: Spec, o: { early?: boolean } = {}): Gift[] {
  if (spec.open) return [];
  const main = mainChain(spec);
  const model = buildModel(spec);
  const budget = { states: GAME_STATES };
  const out: Gift[] = [];
  for (const it of spec.items) {
    if (!GIFT_KINDS.has(it.kind) || copiesAsked(spec, it.id) > 1 || keysAsked(model, it.id).length > 1) continue;
    const sources = model.itemSources.get(it.id) ?? [];
    const placed = sources.filter((s): s is Gift["placed"][number] => PLACED.has(s.type));
    if (!placed.length || spec.quests.some((q) => q.stages.some((st) => st.objective.type === "collect" && st.objective.ref === it.id))) continue;
    const paid = sources.flatMap((s) => {
      const by = s.type === "action" ? paidBy(spec, s.path) : null;
      return by && s.type === "action" ? [{ ...by, path: s.path }] : [];
    }).filter((p) => main.has(spec.quests[p.quest]!.id) && PAID.has(spec.quests[p.quest]!.stages[p.stage]!.objective.type) && spec.quests[p.quest]!.stages[p.stage]!.objective.ref !== it.id);
    const first = paid[0];
    if (!first || paid.some((p) => p.quest !== first.quest || p.stage !== first.stage)) continue;
    const g = { item: it.id, quest: first.quest, stage: first.stage, payers: paid.map((p) => p.path), placed };
    out.push({ ...g, early: o.early !== false && foundBefore(spec, g, budget) });
  }
  return out;
}

export interface Handout { path: string; n: number }

export function repeatedHandouts(spec: Spec): { item: string; need: number; handouts: Handout[] }[] {
  if (spec.open) return [];
  const out: { item: string; need: number; handouts: Handout[] }[] = [];
  for (const it of spec.items) {
    if (it.kind !== "quest") continue;
    const stages = spec.quests.flatMap((q) => q.stages.map((st) => st.objective)).filter((o) => o.ref === it.id);
    if (!stages.length || stages.some((o) => o.type !== "deliver")) continue;
    const need = stages.reduce((n, o) => n + Math.max(1, o.n), 0);
    const handouts: Handout[] = spec.player.items.flatMap((x, i) => (x.item === it.id ? [{ path: `player.items[${i}]`, n: x.n }] : []));
    forEachActionList(spec, (arr, path) => (arr as Action[]).forEach((a, i) => { if (gives(a, it.id)) handouts.push({ path: `${path}[${i}]`, n: Math.max(1, a.n) }); }));
    const full = handouts.filter((h) => h.n >= need);
    if (full.length > 1) out.push({ item: it.id, need, handouts });
  }
  return out;
}

export function checkGifts(ctx: Ctx): void {
  if (ctx.options.gifts === false) return;
  const spec = ctx.spec;
  const name = (id: string) => spec.items.find((i) => i.id === id)?.name ?? id;
  for (const g of doubledGifts(spec)) {
    if (!g.early) continue;
    const st = spec.quests[g.quest]!.stages[g.stage]!;
    ctx.add("item.before_payment", g.placed[0]!.path,
      `The step "${st.text}" pays ${name(g.item)}, but a chest or pickup gives it before that step.`,
      `Keep one source of ${g.item}: the step that pays it.`);
  }
  for (const h of repeatedHandouts(spec)) {
    ctx.add("item.oversupplied", h.handouts[1]!.path, `${name(h.item)} is handed out ${h.handouts.length} times, ${h.handouts.reduce((n, x) => n + x.n, 0)} in all, and the game's deliveries take ${h.need}.`,
      `Hand out ${h.need} once, at the step before the first delivery.`);
  }
}
