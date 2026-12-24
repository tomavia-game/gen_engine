/**
 * The mission plan: the solver's winning path cut at each mission's start, in the form
 * the per-mission playtests (V2) inject (docs/OPENWORLD.md, "Proving completable within
 * the time budget").
 *
 * The plan follows the first winning trace of a paced search (breadth-first, so few
 * detours): one that mines and crafts only what the active missions need, so a
 * mission's start holds what the missions before it produced, not everything the
 * world allows (see Engine.paced). If the paced search finds no win, the plan falls
 * back to the ordinary search's trace. For every mission accepted on the path, the
 * state just before "accept mission" is that mission's start: what the player holds, their tools and tiers, flags, quests
 * done, money, reputation and where the mission is offered. Natural and crafted items
 * the search treats as renewable have no count; they are listed in `renewable`.
 *
 * The injection carries what a real playthrough would hold at that point, so a mission
 * can be proven on its own (V2 also chains runs, but a failure must not hide the rest):
 * - one of each renewable tool, station item, vehicle item and key (a key crafted from
 *   mined materials, such as a sunkey, or any item a gate or door asks for);
 * - renewable items the path was handed (start items, rewards and stage hand-outs of the
 *   missions done), at the count handed over: ammo bought or dropped is renewable to the
 *   search, but the rounds a mission paid are in the player's pocket;
 * - a note a mission done had the player collect and nothing took, when this mission delivers it
 *   without collecting it again;
 * - ammo as rounds where the game has an arsenal: start items count rounds, every other
 *   ammo item handed over is ARSENAL.pickup[n] rounds, as in the sim;
 * - the seals of tool-gated crossings into districts already reached, broken
 *   (`Injection.seals`).
 * Leftover mined materials and stations already placed are not predicted: the bot mines
 * and places what the mission needs, which costs simulated time, not correctness.
 *
 * Money is story money: start money plus the reward of every mission done and any
 * currency their actions give. Farming and repeatable activities are left out on
 * purpose: the economy check (economy.ts) asks whether the story alone pays for the
 * main chain.
 */
import { ARSENAL, t5, type GameSpec, type Injection } from "@gen/spec";
import { buildModel, INF, type Model } from "../solver/model";
import { search, trace, type SearchResult } from "../solver/search";
import type { S } from "../solver/state";
import { rewardMoney } from "./model";

export interface MissionStart {
  quest: string;
  kind: "story" | "side" | "activity" | "finale";
  /** Position on the winning path, from 0. */
  order: number;
  giver: string;
  at: string;
  /** Region id where the mission is offered (the giver's or the place's). */
  district: string;
  /** Finite item counts held (currency excluded: see money). */
  items: Record<string, number>;
  /** Items the player can produce without limit by now (mined, crafted from mined, farmed). */
  renewable: string[];
  /** Tool kind to the highest tier held. */
  tools: Record<string, number>;
  abilities: string[];
  flags: string[];
  questsDone: string[];
  bosses: string[];
  /** Regions the player has reached. */
  regions: string[];
  /** Story money in currency items. */
  money: number;
  vehicles: string[];
  /** Unknown recipes learned so far. */
  recipes: string[];
  rep: Record<string, number>;
  /** Seal blocks of tool-gated crossings into districts already reached (broken by the path). */
  seals: string[];
  /** Ready to pass to Sim.inject: hour 10, the state above; position is V2's to choose (at the giver). */
  injection: Injection;
}

export interface MissionPlan {
  /** A winning path exists (by the win condition). */
  won: boolean;
  /** The plan comes from the paced search (false: the fallback to the ordinary search). */
  paced: boolean;
  /** The search explored every state (else the plan may miss a cheaper path). */
  complete: boolean;
  /** Event labels of the winning path. */
  steps: string[];
  missions: MissionStart[];
}

/** Hour the per-mission playtests start at. */
export const PLAN_HOUR = 10;

/** Story money held in a state, in currency items. */
export function storyMoney(m: Model, s: S): number {
  const o = m.open;
  if (!o?.currency) return 0;
  let money = 0;
  for (const it of m.spec.player.items) if (it.item === o.currency) money += it.n * o.currencyValue;
  for (const [id, k] of s.quests) {
    const q = m.ix.quests.get(id);
    if (!q || k < q.stages.length) continue;
    if (q.mission) money += Math.max(0, rewardMoney(q.mission.reward));
    for (const a of [...q.rewards, ...q.stages.flatMap((st) => [...st.then, ...(st.begin ?? [])])]) {
      if ((a.do === "give_item" || a.do === "spawn_item") && a.ref === o.currency) money += Math.max(1, a.n) * o.currencyValue;
      if (a.do === "give_money") money += rewardMoney(a.n);
    }
  }
  return Math.floor(money / o.currencyValue);
}

/** Items whose gate or door asks for them (keys and item gates on connections and objects). */
function gateItems(spec: GameSpec): Set<string> {
  const out = new Set<string>();
  const add = (g: { kind: string; ref?: string } | undefined) => {
    if (g && (g.kind === "key" || g.kind === "items") && g.ref) out.add(g.ref);
  };
  for (const r of spec.regions) for (const c of r.connections) add(c.gate);
  for (const ob of spec.objects) add(ob.gate);
  return out;
}

/**
 * Items the path handed over by the time of state s: start items, and the rewards and
 * stage hand-outs (`give_item` in `then` and `begin`) of every quest done. `start` and
 * `given` are kept apart because start ammo counts rounds and handed-over ammo counts pickups.
 */
function handedOver(m: Model, s: S): Map<string, { start: number; given: number }> {
  const out = new Map<string, { start: number; given: number }>();
  const at = (id: string) => {
    let e = out.get(id);
    if (!e) out.set(id, (e = { start: 0, given: 0 }));
    return e;
  };
  for (const it of m.spec.player.items) at(it.item).start += it.n;
  for (const [id, k] of s.quests) {
    const q = m.ix.quests.get(id);
    if (!q || k < q.stages.length) continue;
    for (const a of [...q.rewards, ...q.stages.flatMap((st) => [...st.then, ...(st.begin ?? [])])]) {
      if (a.do === "give_item" && a.ref) at(a.ref).given += Math.max(1, a.n);
    }
  }
  return out;
}

function notesKept(m: Model, s: S, quest: string): string[] {
  const doneQuests = [...s.quests].flatMap(([id, k]) => {
    const q = m.ix.quests.get(id);
    return q && k >= q.stages.length ? [q] : [];
  });
  const gone = new Set(doneQuests.flatMap((q) => q.stages.flatMap((st) => [
    ...(st.objective.type === "deliver" ? [st.objective.ref] : []),
    ...[...st.then, ...(st.begin ?? [])].filter((a) => a.do === "take_item").map((a) => a.ref),
  ])));
  const held = new Set(doneQuests.flatMap((q) => q.stages.filter((st) => st.objective.type === "collect").map((st) => st.objective.ref)));
  const stages = m.ix.quests.get(quest)?.stages ?? [];
  return stages.flatMap(({ objective: o }, i) => {
    const own = stages.slice(0, i).some((st) => st.objective.type === "collect" && st.objective.ref === o.ref);
    return o.type === "deliver" && !own && held.has(o.ref) && !gone.has(o.ref) && m.ix.items.get(o.ref)?.kind === "note" ? [o.ref] : [];
  });
}

/** Seal blocks of tool-gated crossings into districts the path has reached. */
function sealsBroken(spec: GameSpec, s: S): string[] {
  const out = new Set<string>();
  for (const r of spec.regions) {
    for (const c of r.connections) {
      if (c.gate?.kind !== "tool" || !s.regions.has(c.to) || !s.regions.has(r.id)) continue;
      const seals = (spec.blocks ?? []).filter((b) => b.kind === "seal" && b.tool === c.gate!.ref);
      const b = seals.find((x) => x.tier === c.gate!.n) ?? seals.find((x) => x.tier >= c.gate!.n);
      if (b) out.add(b.id);
    }
  }
  return [...out].sort();
}

function startOf(m: Model, s: S, quest: string, order: number): MissionStart {
  const o = m.open!;
  const info = o.missions.get(quest)!;
  const items: Record<string, number> = {};
  const renewable: string[] = [];
  const inject: Record<string, number> = {};
  const stationItems = new Set([...o.blocks.values()].filter((b) => b.kind === "station" && b.item).map((b) => b.item));
  const gated = gateItems(m.spec);
  const handed = handedOver(m, s);
  const arsenal = !!m.spec.open?.arsenal;
  const def = (id: string) => m.ix.items.get(id);
  // Ammo in rounds (the arsenal's unit): start items count rounds, handed-over items ARSENAL.pickup[n] each.
  const rounds = (id: string, n: number) => {
    const it = def(id);
    if (!arsenal || it?.kind !== "ammo") return n;
    const h = handed.get(id) ?? { start: 0, given: 0 };
    return h.start + Math.max(0, n - h.start) * t5(ARSENAL.pickup, it.n || 1);
  };
  for (const [id, n] of s.items) {
    if (n <= 0 || id === o.currency) continue;
    if (n >= INF / 2) {
      renewable.push(id);
      const it = def(id);
      const h = handed.get(id);
      if (o.tools.has(id) || stationItems.has(id) || o.vehicleItems.has(id) || it?.kind === "key" || gated.has(id)) inject[id] = 1;
      if (h && h.start + h.given > 0) inject[id] = Math.max(inject[id] ?? 0, rounds(id, h.start + h.given));
    } else {
      items[id] = n;
      inject[id] = rounds(id, n);
    }
  }
  for (const id of notesKept(m, s, quest)) inject[id] = Math.max(inject[id] ?? 0, 1);
  const money = storyMoney(m, s);
  if (o.currency && money > 0) inject[o.currency] = money;
  const tools: Record<string, number> = {};
  for (const [id, t] of o.tools) if (s.count(id) > 0) tools[t.kind] = Math.max(tools[t.kind] ?? 0, t.tier);
  const questsDone = [...s.quests].filter(([id, k]) => k >= (m.ix.quests.get(id)?.stages.length ?? Infinity)).map(([id]) => id);
  const rep = Object.fromEntries(s.rep);
  const flags = [...s.flags].sort();
  const injection: Injection = {
    hour: PLAN_HOUR,
    items: inject,
    abilities: [...s.abilities].sort(),
    flags: Object.fromEntries(flags.map((f) => [f, true])),
    quests: Object.fromEntries(questsDone.map((q) => [q, -1])),
  };
  if (s.rep.size) injection.rep = rep;
  if (s.recipes.size) injection.recipes = [...s.recipes].sort();
  const seals = sealsBroken(m.spec, s);
  if (seals.length) injection.seals = seals;
  return {
    quest, kind: info.mission.kind, order, giver: info.mission.giver, at: info.mission.at, district: info.region,
    items, renewable: renewable.sort(), tools, abilities: [...s.abilities].sort(), flags, questsDone: questsDone.sort(),
    bosses: [...s.bosses].sort(), regions: [...s.regions].sort(), money, vehicles: [...s.vehicles].sort(),
    recipes: [...s.recipes].sort(), rep, seals, injection,
  };
}

/** The plan from a finished search (the static pass publishes both in ctx.notes "progress"). */
export function missionPlanFrom(m: Model, result: SearchResult, paced = false): MissionPlan {
  // Of the winning states, the one that finished the most main quests (a boss win may come before its finale mission).
  const mainDone = (i: number) => m.spec.quests.filter((q) => q.main && result.nodes[i]!.s.quests.get(q.id) === q.stages.length).length;
  let win: number | undefined;
  for (const i of result.winning) if (result.nodes[i]!.s.won === 1 && (win === undefined || mainDone(i) > mainDone(win))) win = i;
  if (win === undefined || !m.open) return { won: false, paced, complete: result.complete, steps: [], missions: [] };
  const chain: number[] = [];
  for (let n = win; n >= 0; n = result.nodes[n]!.parent) chain.push(n);
  chain.reverse();
  const missions: MissionStart[] = [];
  for (const i of chain) {
    const node = result.nodes[i]!;
    const mm = /^accept mission (\S+)$/.exec(node.label);
    if (!mm || node.parent < 0) continue;
    missions.push(startOf(m, result.nodes[node.parent]!.s, mm[1]!, missions.length));
  }
  return { won: true, paced, complete: result.complete, steps: trace(result.nodes, win), missions };
}

/** The plan from a model, given the ordinary search's result for the fallback. */
export function planFor(m: Model, ordinary: SearchResult, maxStates?: number, paced?: SearchResult): MissionPlan {
  const plan = missionPlanFrom(m, paced ?? search(m, maxStates, { paced: true }), true);
  return plan.won ? plan : missionPlanFrom(m, ordinary);
}

/** Build the model, search and plan in one call (for V2 and tools). */
export function missionPlan(spec: GameSpec, maxStates?: number): MissionPlan {
  const m = buildModel(spec);
  const plan = missionPlanFrom(m, search(m, maxStates, { paced: true }), true);
  return plan.won ? plan : missionPlanFrom(m, search(m, maxStates));
}
