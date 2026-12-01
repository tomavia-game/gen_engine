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
 * the search treats as renewable have no count; they are listed in `renewable`, and the
 * injection gives one of each tool, station item and vehicle item among them.
 *
 * Money is story money: start money plus the reward of every mission done and any
 * currency their actions give. Farming and repeatable activities are left out on
 * purpose: the economy check (economy.ts) asks whether the story alone pays for the
 * main chain.
 */
import type { GameSpec, Injection } from "@gen/spec";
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

function startOf(m: Model, s: S, quest: string, order: number): MissionStart {
  const o = m.open!;
  const info = o.missions.get(quest)!;
  const items: Record<string, number> = {};
  const renewable: string[] = [];
  const inject: Record<string, number> = {};
  const stationItems = new Set([...o.blocks.values()].filter((b) => b.kind === "station" && b.item).map((b) => b.item));
  for (const [id, n] of s.items) {
    if (n <= 0 || id === o.currency) continue;
    if (n >= INF / 2) {
      renewable.push(id);
      if (o.tools.has(id) || stationItems.has(id) || o.vehicleItems.has(id)) inject[id] = 1;
    } else {
      items[id] = n;
      inject[id] = n;
    }
  }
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
  return {
    quest, kind: info.mission.kind, order, giver: info.mission.giver, at: info.mission.at, district: info.region,
    items, renewable: renewable.sort(), tools, abilities: [...s.abilities].sort(), flags, questsDone: questsDone.sort(),
    bosses: [...s.bosses].sort(), regions: [...s.regions].sort(), money, vehicles: [...s.vehicles].sort(),
    recipes: [...s.recipes].sort(), rep, injection,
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
export function planFor(m: Model, ordinary: SearchResult, maxStates?: number): MissionPlan {
  const plan = missionPlanFrom(m, search(m, maxStates, { paced: true }), true);
  return plan.won ? plan : missionPlanFrom(m, ordinary);
}

/** Build the model, search and plan in one call (for V2 and tools). */
export function missionPlan(spec: GameSpec, maxStates?: number): MissionPlan {
  const m = buildModel(spec);
  const plan = missionPlanFrom(m, search(m, maxStates, { paced: true }), true);
  return plan.won ? plan : missionPlanFrom(m, search(m, maxStates));
}
