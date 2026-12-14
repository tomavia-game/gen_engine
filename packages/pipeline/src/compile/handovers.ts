/**
 * A conversation that takes an item a deliver stage hands to the same person (round B's detective
 * hotel, job 8spgc25rcdqj69pp). Lucy Crane's conversation plays "that is my Pawn Ticket" whenever the
 * player holds it and runs `take_item pawn_ticket`; the quest asks to find the ticket (a collect stage)
 * and then show it to her (a deliver stage). A player who finds the ticket early and talks to her
 * loses it before the collect stage, which then never completes: a real softlock the solver found
 * (`progress.softlock`) while the bots, following the guide in order, won. The deliver stage already
 * takes the item when it is handed over, so the conversation's own `take_item` goes. Regional games.
 */
import type { GameSpec } from "@gen/spec";

type Action = GameSpec["rules"][number]["do"][number];

export function dropDoubleTakes(spec: GameSpec, fix: (msg: string) => void): void {
  if (spec.open) return;
  const delivered = new Set(spec.quests.flatMap((q) => q.stages.filter((s) => s.objective.type === "deliver" && s.objective.to).map((s) => `${s.objective.to}:${s.objective.ref}`)));
  if (!delivered.size) return;
  for (const npc of spec.npcs) {
    const d = spec.dialogues.find((x) => x.id === npc.dialogue);
    if (!d) continue;
    const keep = (a: Action) => !(a.do === "take_item" && delivered.has(`${npc.id}:${a.ref}`));
    for (const n of d.nodes ?? []) {
      const lists: Action[][] = [n.do ?? [], ...(n.choices ?? []).map((c) => c.do ?? [])];
      for (const list of lists) {
        const gone = list.filter((a) => !keep(a));
        if (!gone.length) continue;
        list.splice(0, list.length, ...list.filter(keep));
        fix(`dialogue ${d.id}: take_item ${gone.map((a) => a.ref).join(", ")} removed: the deliver stage to ${npc.id} takes it, and taking it early would leave its collect stage unfinishable`);
      }
    }
  }
}
