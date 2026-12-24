import type { GameSpec, Quest } from "@gen/spec";
import type { Ctx } from "../context";

export interface BoughtVehicle {
  vehicle: string;
  item: string;
  buyer: string;
  shops: { npc: number; row: number }[];
}

export interface EarlyGift {
  vehicle: string;
  buyer: string;
  quest: string;
  path: string;
  qi: number;
  stage: number;
  action: number;
}

type Spec = Pick<GameSpec, "items" | "npcs" | "quests">;

export function boughtVehicles(spec: Spec): BoughtVehicle[] {
  const out: BoughtVehicle[] = [];
  for (const it of spec.items) {
    if (it.kind !== "vehicle" || !it.ref) continue;
    const shops: BoughtVehicle["shops"] = [];
    spec.npcs.forEach((n, ni) => n.shop.forEach((x, k) => { if (x.item === it.id) shops.push({ npc: ni, row: k }); }));
    if (!shops.length) continue;
    const buyer = spec.quests.find((q) => q.mission && q.stages.some((s) => s.objective.type === "collect" && s.objective.ref === it.id));
    if (buyer) out.push({ vehicle: it.ref, item: it.id, buyer: buyer.id, shops });
  }
  return out;
}

export function missionsAfter(spec: Pick<GameSpec, "quests">, id: string): Set<string> {
  const after = new Set<string>();
  const needs = (q: Quest) => (q.mission?.requires ?? []).filter((g) => g.kind === "quest").map((g) => g.ref);
  for (let changed = true; changed; ) {
    changed = false;
    for (const q of spec.quests) {
      if (after.has(q.id) || q.id === id) continue;
      if (needs(q).some((r) => r === id || after.has(r))) (after.add(q.id), (changed = true));
    }
  }
  return after;
}

export function earlyVehicleGifts(spec: Spec): EarlyGift[] {
  const out: EarlyGift[] = [];
  for (const b of boughtVehicles(spec)) {
    const after = missionsAfter(spec, b.buyer);
    spec.quests.forEach((q, qi) => {
      if (!q.mission || after.has(q.id)) return;
      q.stages.forEach((st, k) => (st.begin ?? []).forEach((a, ai) => {
        if (a.do === "give_vehicle" && a.ref === b.vehicle) out.push({ vehicle: b.vehicle, buyer: b.buyer, quest: q.id, path: `quests[${qi}].stages[${k}].begin[${ai}]`, qi, stage: k, action: ai });
      }));
    });
  }
  return out;
}

export function checkBoughtVehicles(ctx: Ctx): void {
  if (!ctx.spec.open) return;
  for (const g of earlyVehicleGifts(ctx.spec)) {
    ctx.add("open.vehicle_given_before_sale", g.path, `Mission ${g.quest} hands over ${g.vehicle}, which the player is asked to buy in ${g.buyer}: it is theirs before they pay for it.`,
      `Drop the give_vehicle, or give ${g.vehicle} only in missions that come after ${g.buyer}.`, "warn");
  }
}
