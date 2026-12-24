import { ECONOMY, type GameSpec } from "@gen/spec";
import { boughtVehicles, earlyVehicleGifts, missionsAfter } from "@gen/verify";

type Spec = Pick<GameSpec, "items" | "npcs" | "quests">;

const isStory = (q: GameSpec["quests"][number]) => q.mission?.kind === "story" || q.mission?.kind === "finale";

export function settleBoughtVehicles(s: Spec, fix: (m: string) => void): void {
  const bought = boughtVehicles(s);
  if (!bought.length) return;
  const gifts = earlyVehicleGifts(s).sort((a, b) => b.qi - a.qi || b.stage - a.stage || b.action - a.action);
  for (const g of gifts) {
    const st = s.quests[g.qi]!.stages[g.stage]!;
    st.begin = (st.begin ?? []).filter((_, i) => i !== g.action);
    fix(`mission ${g.quest} stage ${g.stage + 1}: no longer hands over ${g.vehicle}, which is bought in ${g.buyer}`);
  }
  const first = s.quests.find(isStory);
  for (const b of bought) {
    const buyer = s.quests.find((q) => q.id === b.buyer)!;
    const before = s.quests.filter((q) => q.id !== b.buyer && isStory(q) && missionsAfter(s, q.id).has(b.buyer));
    const earned = before.reduce((n, q) => n + (ECONOMY.reward[q.mission!.reward] ?? 0), 0);
    let tier = Math.min(ECONOMY.price.length - 1, (first && first.id !== buyer.id ? first.mission!.reward : 0) + 1);
    while (tier > 1 && ECONOMY.price[tier]! > earned) tier--;
    const floor = ECONOMY.price[tier]!;
    for (const at of b.shops) {
      const row = s.npcs[at.npc]!.shop[at.row]!;
      if (row.price >= floor) continue;
      fix(`shop ${s.npcs[at.npc]!.id}: ${b.item} costs ${floor}, not ${row.price} (a vehicle the story asks to buy costs more than its first prize)`);
      row.price = floor;
    }
  }
}
