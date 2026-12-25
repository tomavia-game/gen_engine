import { GEN_ARENA_PYLONS, GEN_SIEGE, type GameSpec } from "@gen/spec";

export function hasDefendedArenaPylon(spec: GameSpec): boolean {
  const defended = new Set(spec.quests.flatMap((q) => q.stages).filter((st) => st.objective.type === "defend").map((st) => st.objective.ref));
  return spec.objects.some((o) => o.type === "pylon" && defended.has(o.id) && spec.regions.some((r) => r.id === o.region && r.layout === "top_arena"));
}

export function hasDefendedObject(spec: GameSpec): boolean {
  const defended = new Set(spec.quests.flatMap((q) => q.stages).filter((st) => st.objective.type === "defend").map((st) => st.objective.ref));
  return spec.objects.some((o) => defended.has(o.id));
}

export function settleGenVersion(spec: GameSpec): void {
  const need = Math.max(hasDefendedArenaPylon(spec) ? GEN_ARENA_PYLONS : 1, hasDefendedObject(spec) ? GEN_SIEGE : 1);
  if (need > 1) spec.meta.gen = Math.max(spec.meta.gen ?? 1, need);
}
