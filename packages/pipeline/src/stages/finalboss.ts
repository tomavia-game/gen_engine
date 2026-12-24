import type { GameSpec } from "@gen/spec";

/** The boss the win condition finally asks for, or "". */
export function finalBoss(spec: GameSpec): string {
  if (spec.win.kind === "boss") return spec.win.ref;
  const q = spec.quests.find((x) => x.id === spec.win.ref) ?? spec.quests.find((x) => x.main);
  return [...(q?.stages ?? [])].reverse().find((st) => st.objective.type === "defeat" && spec.bosses.some((b) => b.id === st.objective.ref))?.objective.ref ?? "";
}
