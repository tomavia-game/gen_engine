/**
 * The generator version a new game is built with (spec.meta.gen). Worldgen features that would move
 * things in a stored game are switched on by it; compile writes it only when such a feature applies,
 * so every other compiled spec (and the identity hashes) stays as it was.
 */
import { GEN_ARENA_PYLONS, type GameSpec } from "@gen/spec";

/** Whether a top arena has a pylon a defend stage names (#69 d: worldgen places it in the arena). */
export function hasDefendedArenaPylon(spec: GameSpec): boolean {
  const defended = new Set(spec.quests.flatMap((q) => q.stages).filter((st) => st.objective.type === "defend").map((st) => st.objective.ref));
  return spec.objects.some((o) => o.type === "pylon" && defended.has(o.id) && spec.regions.some((r) => r.id === o.region && r.layout === "top_arena"));
}

export function settleGenVersion(spec: GameSpec): void {
  if (hasDefendedArenaPylon(spec)) spec.meta.gen = Math.max(spec.meta.gen ?? 1, GEN_ARENA_PYLONS);
}
