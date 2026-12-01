/**
 * Economy (docs/OPENWORLD.md, "Static checks"): anything the main chain must buy is
 * affordable from story rewards alone, before the mission that needs it.
 *
 * A purchase is on the critical path when a main mission's objective or requirement
 * needs an item (collect, deliver, a key or items gate, a vehicle-ownership item for a
 * vehicle gate) that only shops sell. Its cheapest price is compared with the story
 * money the plan holds at the start of the first main mission that needs it.
 */
import type { Gate } from "@gen/spec";
import type { Ctx } from "../context";
import type { Model } from "../solver/model";
import type { MissionPlan } from "./plan";

export function checkEconomy(ctx: Ctx, m: Model, plan: MissionPlan): void {
  const o = m.open;
  if (!o?.currency || !plan.won) return;
  const needs = new Map<string, { quest: string; n: number }>();
  const need = (item: string, n: number, quest: string) => { if (!needs.has(item)) needs.set(item, { quest, n }); };
  const gateNeed = (g: Gate, quest: string) => {
    if (g.kind === "key" || g.kind === "items") need(g.ref, Math.max(1, g.n), quest);
    if (g.kind === "vehicle") for (const [item, v] of o.vehicleItems) if (o.vehicles.get(v)?.kind === g.ref) need(item, 1, quest);
  };
  for (const start of plan.missions) {
    const q = m.ix.quests.get(start.quest)!;
    if (!q.main) continue;
    for (const st of q.stages) if (st.objective.type === "collect" || st.objective.type === "deliver") need(st.objective.ref, st.objective.n, q.id);
    for (const g of q.mission?.requires ?? []) gateNeed(g, q.id);
    // Gates into regions this mission's stages lead to.
    for (const st of q.stages) {
      if (st.objective.type !== "reach") continue;
      for (const c of m.conns) if (c.to === st.objective.ref && c.gateId) gateNeed(m.gates.get(c.gateId)!.gate, q.id);
    }
  }
  for (const [item, { quest, n }] of needs) {
    const sources = m.itemSources.get(item) ?? [];
    if (!sources.length || sources.some((s) => s.type !== "shop")) continue;
    const offers = sources.flatMap((s) => (s.type === "shop" ? [s] : [])).sort((a, b) => a.price - b.price);
    const cheapest = offers[0]!;
    const cost = cheapest.price * n;
    const start = plan.missions.find((x) => x.quest === quest)!;
    if (cost <= start.money) continue;
    ctx.add("open.unaffordable", `${cheapest.path}.price`,
      `Mission ${quest} needs ${n} × ${item}, which only ${cheapest.npc} sells, for ${cost} ${o.currency}; the story pays ${start.money} by then.`,
      `Lower the price to at most ${Math.floor(start.money / n)}, raise the reward tier of a mission before ${quest}, or give ${item} as a reward.`);
  }
}
