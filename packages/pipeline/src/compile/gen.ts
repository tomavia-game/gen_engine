/**
 * The generator version a new game is built with (spec.meta.gen). Worldgen features that would move
 * things in a stored game are switched on by it; compile writes it only when such a feature applies,
 * so every other compiled spec (and the identity hashes) stays as it was.
 */
import { GEN_ARENA_PYLONS, GEN_ONE_COPY, GEN_OPEN_SECRETS, GEN_PEOPLE_AT, GEN_PEOPLE_SEEN, GEN_SIEGE, type GameSpec } from "@gen/spec";
import { mayDouble, screensSecrets } from "@gen/worldgen";

/** Whether a top arena has a pylon a defend stage names (#69 d: worldgen places it in the arena). */
export function hasDefendedArenaPylon(spec: GameSpec): boolean {
  const defended = new Set(spec.quests.flatMap((q) => q.stages).filter((st) => st.objective.type === "defend").map((st) => st.objective.ref));
  return spec.objects.some((o) => o.type === "pylon" && defended.has(o.id) && spec.regions.some((r) => r.id === o.region && r.layout === "top_arena"));
}

/**
 * Whether a defend stage names an object: the siege (#69 c) applies to any defend target in any area,
 * not only top arenas, so every such game needs version GEN_SIEGE.
 */
export function hasDefendedObject(spec: GameSpec): boolean {
  const defended = new Set(spec.quests.flatMap((q) => q.stages).filter((st) => st.objective.type === "defend").map((st) => st.objective.ref));
  return spec.objects.some((o) => defended.has(o.id));
}

export function hasTopViewPeople(spec: GameSpec): boolean {
  return spec.meta.view === "top" && !spec.open && spec.npcs.length > 0;
}

export function settleGenVersion(spec: GameSpec, isNew = false): void {
  const need = Math.max(
    hasDefendedArenaPylon(spec) ? GEN_ARENA_PYLONS : 1,
    hasDefendedObject(spec) ? GEN_SIEGE : 1,
    mayDouble(spec) ? GEN_ONE_COPY : 1,
    screensSecrets(spec) ? GEN_OPEN_SECRETS : 1,
    isNew && hasTopViewPeople(spec) ? Math.max(GEN_PEOPLE_SEEN, GEN_PEOPLE_AT) : 1,
  );
  if (need > 1) spec.meta.gen = Math.max(spec.meta.gen ?? 1, need);
}
