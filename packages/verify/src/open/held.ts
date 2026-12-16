/**
 * What the player holds at a point of an open world's story, and the story stages whose item has every source
 * closed at that point (issue #216, Last Ferry Out: the first mission asked for Scrap, Scrap came from a Wrecked
 * Car that needs a pick, the pick is made at a Workbench and the Workbench costs Scrap; an act-2 activity's
 * reward of 4 Scrap was counted as held from the start, so neither compile nor verify saw the circle, and seven
 * playtests found it instead).
 *
 * "Given" at a point is what the story has handed over by then: start items, shop stock, and the item hand-outs
 * (give_item, spawn_item) of the missions the point's mission requires (its `mission.requires` quest gates, the
 * one mission that sets a flag it requires, a quest whose `next` it is; transitively), plus its own stages before
 * the point and the point's own begin actions. A side mission or activity the stage's mission does not require
 * does not count, nor does a later mission's reward. Quests without mission metadata have no order to read and
 * count everywhere; a game with no missions at all counts every quest (the regional reading, unchanged).
 *
 * "Reach" plays mining and crafting forward from what is given, district by district (a block growing only
 * behind a seal that is still shut there is not in reach), together with the sources that wait on nothing
 * the story orders: chests and pickups, treasure beats, the loot of searched buildings, dialogue hand-outs and
 * animals. An enemy's drop is a matter of luck (a quarter of the Runners at night) and is not a source the
 * story can lean on here; the playtest bot still hunts for it (dynamic/open/survival.ts).
 *
 * Pure and deterministic; used by verify's `open.source_loop` and by compile (pipeline compile/open/closure.ts,
 * tiers.ts) and the open ladder's source rung (pipeline compile/open/sources.ts), so all three read "held" alike.
 */
import type { Action, Block, GameSpec, Quest, Recipe } from "@gen/spec";
import type { Ctx } from "../context";

/** The parts of a spec the reading needs; compile calls it on a spec still being built. */
export type HeldSpec = Pick<GameSpec, "quests" | "player" | "npcs" | "items" | "start"> & {
  regions?: GameSpec["regions"];
  blocks?: Block[];
  recipes?: Recipe[];
  rules?: GameSpec["rules"];
  objects?: GameSpec["objects"];
  dialogues?: GameSpec["dialogues"];
  creatures?: GameSpec["creatures"];
  open?: GameSpec["open"];
};

/** A stage of a mission: what has been handed over by the time it begins. */
export interface StoryPoint {
  quest: string;
  stage: number;
}

const NATURAL = new Set(["tree", "plant", "rock", "ore", "soil"]);
const handsOut = (a: Action) => a.do === "give_item" || a.do === "spawn_item";
const actsOf = (q: Quest): Action[] => [...q.rewards, ...q.stages.flatMap((st) => [...(st.then ?? []), ...(st.begin ?? [])])];
const story = (q: Quest) => q.mission?.kind === "story" || q.mission?.kind === "finale";

/** The quests that must be done before `quest` is offered, transitively (see the file comment). */
export function questsBefore(s: Pick<GameSpec, "quests">, quest: string): Set<string> {
  const out = new Set<string>();
  const work = [quest];
  while (work.length) {
    const id = work.pop();
    const q = s.quests.find((x) => x.id === id);
    if (!q) continue;
    const pre: string[] = [];
    for (const g of q.mission?.requires ?? []) {
      if (g.kind === "quest") pre.push(g.ref);
      else if (g.kind === "flag") {
        const setters = s.quests.filter((x) => actsOf(x).some((a) => a.do === "set_flag" && a.ref === g.ref));
        if (setters.length === 1) pre.push(setters[0]!.id);
      }
    }
    for (const x of s.quests) if (x.next === q.id) pre.push(x.id);
    for (const p of pre) if (p !== quest && !out.has(p)) (out.add(p), work.push(p));
  }
  return out;
}

/**
 * What the story has handed the player at a point: a stage of a mission, or "story" (every story mission and the
 * finale, and what they require: the gifts the story itself makes, without the side missions'). With `rules`, the
 * hand-outs of rules count too (they fire on conditions, with no place in the story to read).
 */
export function givenAt(s: HeldSpec, at: StoryPoint | "story" = "story", opts: { rules?: boolean } = {}): Set<string> {
  const given = new Set<string>([...s.player.items.map((i) => i.item), ...s.npcs.flatMap((n) => n.shop.map((x) => x.item))]);
  const add = (acts: readonly Action[]) => { for (const a of acts) if (handsOut(a)) given.add(a.ref); };
  if (opts.rules) for (const r of s.rules ?? []) add(r.do);
  if (!s.quests.some((q) => q.mission)) {
    for (const q of s.quests) add(actsOf(q));
    return given;
  }
  for (const q of s.quests) if (!q.mission) add(actsOf(q));
  if (at === "story") {
    const ids = new Set<string>();
    for (const q of s.quests.filter(story)) {
      ids.add(q.id);
      for (const p of questsBefore(s, q.id)) ids.add(p);
    }
    for (const q of s.quests) if (q.mission && ids.has(q.id)) add(actsOf(q));
    return given;
  }
  for (const id of questsBefore(s, at.quest)) {
    const q = s.quests.find((x) => x.id === id);
    if (q?.mission) add(actsOf(q));
  }
  const q = s.quests.find((x) => x.id === at.quest);
  if (!q) return given;
  for (const st of q.stages.slice(0, at.stage)) add([...(st.begin ?? []), ...(st.then ?? [])]);
  add(q.stages[at.stage]?.begin ?? []);
  return given;
}

/** Sources that wait on nothing the story orders (see the file comment). */
function freeSources(s: HeldSpec): Set<string> {
  const out = new Set<string>();
  for (const o of s.objects ?? []) if (o.item) out.add(o.item);
  for (const r of s.regions ?? []) for (const b of r.beats) if (b.beat === "treasure" && b.ref) out.add(b.ref);
  for (const id of s.open?.explore?.loot ?? []) out.add(id);
  for (const d of s.dialogues ?? []) for (const n of d.nodes) for (const a of [...n.do, ...n.choices.flatMap((c) => c.do)]) if (a.do === "give_item") out.add(a.ref);
  for (const c of s.creatures ?? []) for (const d of c.drops) out.add(d.item);
  return out;
}

const tierOf = (n: number | undefined) => Math.max(1, Math.round(n || 1));

/**
 * Mining and crafting played forward from `given` at a point: the districts open there (an ungated way, a quest
 * gate on a mission done before, a flag one of them sets or nothing in the story sets, a tool or key held; other
 * gates count as open, their own checks prove them), the natural blocks growing in them that the tools held
 * mine, the recipes known or learnable whose inputs and station are held.
 */
export function reachAt(s: HeldSpec, given: ReadonlySet<string>, done?: ReadonlySet<string>): Set<string> {
  const have = new Set<string>([...given, ...freeSources(s)]);
  const blocks = s.blocks ?? [];
  const regions = s.regions ?? [];
  const tools = s.items.filter((i) => i.kind === "tool");
  const learnable = new Set<string>();
  for (const q of s.quests) for (const a of actsOf(q)) if (a.do === "unlock_recipe") learnable.add(a.ref);
  for (const i of s.items) if (i.kind === "blueprint" && i.ref) learnable.add(i.ref);
  const setBy = new Map<string, string[]>();
  for (const q of s.quests) for (const a of actsOf(q)) if (a.do === "set_flag") setBy.set(a.ref, [...(setBy.get(a.ref) ?? []), q.id]);
  const holds = (kind: string, tier: number) => tier <= 0 || tools.some((t) => have.has(t.id) && t.ref === kind && tierOf(t.n) >= tier);
  const open = new Set<string>([s.start]);
  const passes = (g: NonNullable<GameSpec["regions"][number]["connections"][number]["gate"]>): boolean => {
    switch (g.kind) {
      case "tool": return holds(g.ref, g.n);
      case "key": case "items": return have.has(g.ref);
      case "quest": return !done || done.has(g.ref);
      case "flag": return !done || !(setBy.get(g.ref)?.length) || setBy.get(g.ref)!.some((q) => done.has(q));
      default: return true;
    }
  };
  for (let changed = true; changed; ) {
    changed = false;
    for (const r of regions) {
      if (!open.has(r.id)) continue;
      for (const c of r.connections) if (!open.has(c.to) && (!c.gate || passes(c.gate))) (open.add(c.to), (changed = true));
    }
    for (const b of blocks) {
      if (!NATURAL.has(b.kind) || b.abundance <= 0) continue;
      if (!(b.regions?.length ? b.regions.some((r) => open.has(r)) : open.has(s.start))) continue;
      if (b.tool && b.tool !== "hand" && !holds(b.tool, b.tier ?? 0)) continue;
      for (const d of b.drops) if (!have.has(d.item)) (have.add(d.item), (changed = true));
    }
    for (const r of s.recipes ?? []) {
      if (have.has(r.item) || !(r.known || learnable.has(r.id))) continue;
      const st = r.station ? blocks.find((b) => b.id === r.station) : undefined;
      if (r.station && (!st?.item || !have.has(st.item))) continue;
      if (r.inputs.every((x) => have.has(x.item))) (have.add(r.item), (changed = true));
    }
  }
  return have;
}

/** A story stage whose item every source leaves closed at that point, and what the stage can be handed instead. */
export interface SourceLoop {
  qi: number;
  si: number;
  quest: string;
  /** The item the stage needs (its objective's item; a build stage's placing item). */
  item: string;
  /** The item to hand over at the stage's begin so the stage can be done, and how many copies. */
  hand: string;
  copies: number;
  /** Plain explanation of the closed sources (ids), for the message and the fix line. */
  why: string;
}

/** Most copies one stage is handed. */
export const MAX_HANDED = 8;

/** The item a stage needs from the survival loop, or "" (not an item, or not something mined or made). */
function stageItem(s: HeldSpec, q: Quest, si: number): string {
  const o = q.stages[si]!.objective;
  let item = "";
  if (o.type === "collect" || o.type === "deliver" || o.type === "gather" || o.type === "craft") item = o.ref;
  else if (o.type === "build") item = (s.blocks ?? []).find((b) => b.id === o.ref)?.item ?? "";
  if (!item || !s.items.some((i) => i.id === item)) return "";
  // An item an earlier stage of the same mission was about is held by then (collect, then deliver).
  if (q.stages.slice(0, si).some((x) => x.objective.ref === o.ref && ["collect", "gather", "craft", "build"].includes(x.objective.type))) return "";
  return item;
}

/**
 * Story stages (story missions and the finale) whose item is mined or made in this game but out of reach at
 * that point of the story: every block that drops it, every recipe that makes it, needs it (or what only a
 * later mission gives, or what grows behind a seal still shut) first. In spec order.
 */
export function sourceLoops(s: HeldSpec): SourceLoop[] {
  const out: SourceLoop[] = [];
  const blocks = s.blocks ?? [];
  const recipes = s.recipes ?? [];
  if (!s.quests.some((q) => q.mission) || (!blocks.length && !recipes.length)) return out;
  const designed = (item: string) => recipes.some((r) => r.item === item) || blocks.some((b) => NATURAL.has(b.kind) && b.abundance > 0 && b.drops.some((d) => d.item === item));
  s.quests.forEach((q, qi) => {
    if (!story(q)) return;
    const done = questsBefore(s, q.id);
    for (let si = 0; si < q.stages.length; si++) {
      const item = stageItem(s, q, si);
      if (!item || !designed(item)) continue;
      const given = givenAt(s, { quest: q.id, stage: si });
      const have = reachAt(s, given, done);
      if (have.has(item)) continue;
      const o = q.stages[si]!.objective;
      const hand = handOver(s, given, done, have, item, o.type === "collect" || o.type === "deliver" ? Math.max(1, o.n) : 0, o.type === "collect" || o.type === "deliver", Math.max(1, o.n));
      out.push({ qi, si, quest: q.id, item, hand: hand?.item ?? "", copies: hand?.copies ?? 0, why: whyClosed(s, item, have, done, q.id) });
    }
  });
  return out;
}

/**
 * What to hand over so a stage needing `item` can be done: for a collect or a delivery, the item itself (as many
 * as asked, plus what opening its own source costs: the Workbench's 2 Scrap beside the 1 asked); for a craft, a
 * gather or a build, the cheapest missing input or station on the way to it.
 */
function handOver(s: HeldSpec, given: ReadonlySet<string>, done: ReadonlySet<string>, have: ReadonlySet<string>, item: string, asked: number, itself: boolean, n: number): { item: string; copies: number } | null {
  const recipes = (s.recipes ?? []).filter((r) => r.known || (s.quests.some((q) => actsOf(q).some((a) => a.do === "unlock_recipe" && a.ref === r.id))));
  const blocks = s.blocks ?? [];
  const stationItem = (r: Recipe) => (r.station ? blocks.find((b) => b.id === r.station)?.item ?? "" : "");
  const tools = s.items.filter((i) => i.kind === "tool");
  // Copies of `x` making `k` of `target` costs when `x` is the only thing handed.
  const cost = (x: string, target: string, k: number, seen = new Set<string>()): number => {
    if (target === x) return k;
    if (have.has(target)) return 0;
    if (seen.has(target)) return Infinity;
    const next = new Set(seen).add(target);
    let best = Infinity;
    for (const r of recipes.filter((y) => y.item === target)) {
      const crafts = Math.ceil(k / Math.max(1, r.n));
      let c = r.inputs.reduce((sum, i) => sum + cost(x, i.item, i.n * crafts, next), 0);
      const si = stationItem(r);
      if (si && !have.has(si)) c += cost(x, si, 1, next);
      best = Math.min(best, c);
    }
    for (const b of blocks) {
      if (!NATURAL.has(b.kind) || b.abundance <= 0 || !b.drops.some((d) => d.item === target) || !b.tool || b.tool === "hand" || (b.tier ?? 0) <= 0) continue;
      const t = tools.filter((u) => u.ref === b.tool && tierOf(u.n) >= (b.tier ?? 0)).sort((u, v) => tierOf(u.n) - tierOf(v.n))[0];
      if (t) best = Math.min(best, cost(x, t.id, 1, next));
    }
    return best;
  };
  // Once `x` is renewable: the cheapest tool or station whose holding alone opens a source of `x`.
  const opener = (x: string): number => {
    let best = Infinity;
    const keys = new Set([...tools.map((t) => t.id), ...blocks.filter((b) => b.kind === "station" && b.item).map((b) => b.item)]);
    for (const k of keys) {
      if (have.has(k) || k === x) continue;
      if (!reachAt(s, new Set([...given, k]), done).has(x)) continue;
      best = Math.min(best, cost(x, k, 1));
    }
    return best;
  };
  const fit = (c: number) => Math.max(1, Math.min(MAX_HANDED, c));
  if (itself) {
    const op = opener(item);
    return { item, copies: fit(asked + (Number.isFinite(op) ? op : 0)) };
  }
  // The missing inputs and stations on the way to the item, nearest first.
  const chain: string[] = [];
  const walk = (it: string, seen: Set<string>) => {
    if (have.has(it) || seen.has(it)) return;
    seen.add(it);
    for (const r of recipes.filter((y) => y.item === it)) {
      for (const x of [...r.inputs.map((i) => i.item), stationItem(r)]) if (x && !have.has(x) && !chain.includes(x)) chain.push(x);
      for (const x of [...r.inputs.map((i) => i.item), stationItem(r)]) if (x) walk(x, seen);
    }
    for (const b of blocks) {
      if (!NATURAL.has(b.kind) || !b.drops.some((d) => d.item === it) || !b.tool || b.tool === "hand") continue;
      const t = tools.filter((u) => u.ref === b.tool && tierOf(u.n) >= (b.tier ?? 0)).sort((u, v) => tierOf(u.n) - tierOf(v.n))[0];
      if (t && !have.has(t.id) && !chain.includes(t.id)) (chain.push(t.id), walk(t.id, seen));
    }
  };
  walk(item, new Set());
  let best: { item: string; copies: number } | null = null;
  for (const x of chain) {
    if (x === item || !reachAt(s, new Set([...given, x]), done).has(item)) continue;
    const op = opener(x);
    const c = Math.min(cost(x, item, n), Number.isFinite(op) ? op : Infinity);
    if (!Number.isFinite(c)) continue;
    if (!best || fit(c) < best.copies) best = { item: x, copies: fit(c) };
  }
  return best;
}

/** Why every source of `item` is closed at the point: what its blocks and recipes still need, and who gives it later. */
function whyClosed(s: HeldSpec, item: string, have: ReadonlySet<string>, done: ReadonlySet<string>, quest: string): string {
  const parts: string[] = [];
  for (const b of (s.blocks ?? []).filter((x) => NATURAL.has(x.kind) && x.abundance > 0 && x.drops.some((d) => d.item === item))) {
    const t = b.tool && b.tool !== "hand" && (b.tier ?? 0) > 0 ? `a ${b.tool} of tier ${b.tier}` : "";
    parts.push(`block ${b.id}${t ? ` needs ${t}` : " grows only where the way is still shut"}`);
  }
  for (const r of (s.recipes ?? []).filter((x) => x.item === item)) {
    const miss = [...r.inputs.map((i) => i.item), ...(r.station ? [(s.blocks ?? []).find((b) => b.id === r.station)?.item ?? r.station] : [])].filter((x) => !have.has(x));
    parts.push(`recipe ${r.id} needs ${miss.join(" and ") || "a recipe not yet known"}`);
  }
  const later = s.quests.filter((q) => q.id !== quest && !done.has(q.id) && actsOf(q).some((a) => handsOut(a) && a.ref === item)).map((q) => q.id);
  const loops = loopsBack(s, item, have) ? `, and each of those needs ${item} first` : "";
  return `${parts.join("; ")}${loops}${later.length ? `; only ${later.slice(0, 3).join(", ")} hand${later.length === 1 ? "s" : ""} it out, later` : ""}`;
}

/** Does making or mining `item` need `item` itself on the way (inputs, stations, tools; not held)? */
function loopsBack(s: HeldSpec, item: string, have: ReadonlySet<string>): boolean {
  const blocks = s.blocks ?? [];
  const tools = s.items.filter((i) => i.kind === "tool");
  const needs = (it: string): string[] => {
    const out: string[] = [];
    for (const r of (s.recipes ?? []).filter((y) => y.item === it)) {
      out.push(...r.inputs.map((i) => i.item));
      const st = r.station ? blocks.find((b) => b.id === r.station)?.item : "";
      if (st) out.push(st);
    }
    for (const b of blocks) {
      if (!NATURAL.has(b.kind) || !b.drops.some((d) => d.item === it) || !b.tool || b.tool === "hand" || (b.tier ?? 0) <= 0) continue;
      const t = tools.filter((u) => u.ref === b.tool && tierOf(u.n) >= (b.tier ?? 0)).sort((u, v) => tierOf(u.n) - tierOf(v.n))[0];
      if (t) out.push(t.id);
    }
    return out.filter((x) => !have.has(x));
  };
  const seen = new Set<string>();
  const work = needs(item);
  while (work.length) {
    const x = work.pop()!;
    if (x === item) return true;
    if (seen.has(x)) continue;
    seen.add(x);
    work.push(...needs(x));
  }
  return false;
}

/**
 * `open.source_loop`: a story stage asks for an item whose every source is closed at that point of the story (see
 * `sourceLoops`). An error: no playtest can finish the stage, and seven full runs found that out in Last Ferry Out.
 */
export function checkSourceLoops(ctx: Ctx): void {
  for (const l of sourceLoops(ctx.spec)) {
    const q = ctx.spec.quests[l.qi]!;
    ctx.add("open.source_loop", `quests[${l.qi}].stages[${l.si}].objective`,
      `Stage ${l.si + 1} of ${q.id} needs ${l.item}, but at that point of the story every source of it is closed: ${l.why}.`,
      l.hand ? `Hand over ${l.copies} ${l.hand} when the stage begins (give_item), make the block that drops ${l.item} minable by hand, or give it earlier in the story.`
        : `Give ${l.item} earlier in the story, or make the block that drops it minable with what the player holds by then.`);
  }
}
