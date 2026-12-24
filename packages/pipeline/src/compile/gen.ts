/**
 * The generator version a new game is built with (spec.meta.gen). Worldgen features that would move
 * things in a stored game are switched on by it; compile writes it only when such a feature applies,
 * so every other compiled spec (and the identity hashes) stays as it was.
 */
import { GEN_ARENA_PYLONS, GEN_CLEAR_WALKS, GEN_FIGHT_PLACES, GEN_OPEN_SECRETS, GEN_OWN_GATES, GEN_OWN_STAIRS, GEN_PAID_MOVES, GEN_PEOPLE_AT, GEN_PEOPLE_SEEN, GEN_PUZZLE_OUTSIDE, GEN_ROOM_PEOPLE, GEN_SECRET_HOLLOW, GEN_SIEGE, GEN_ONE_COPY, GEN_PATH_WIDTH, type GameSpec } from "@gen/spec";
import { fightPlaces, mayDouble, oneCopySince, paidMoves, planWorld, screensSecrets } from "@gen/worldgen";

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

export function hasRoomPeople(spec: GameSpec): boolean {
  const rooms = new Set(spec.regions.flatMap((r) => r.landmarks).filter((l) => l.interior).map((l) => l.id));
  return !!spec.open && spec.npcs.some((n) => rooms.has(n.at));
}

export function hasSideHub(spec: GameSpec): boolean {
  return spec.meta.view === "side" && spec.regions.some((r) => r.layout === "side_hub");
}

export function hasGatedChoice(spec: GameSpec): boolean {
  if (spec.meta.view !== "side") return false;
  return planWorld(spec).ordered.some((p) => {
    const ways = p.exits.filter((e) => !e.back);
    const aside = spec.objects.some((o) => o.region === p.region.id && o.type === "door" && !!o.gate && !ways.some((e) => e.gate?.kind === o.gate!.kind && e.gate.ref === o.gate!.ref));
    return aside || (ways.length > 1 && ways.some((e) => !!e.gate));
  });
}

const OUTDOOR = new Set(["top_overworld", "top_town", "top_arena"]);

export function hasOutdoorPuzzle(spec: GameSpec): boolean {
  return spec.meta.view === "top" && !spec.open && spec.regions.some((r) => OUTDOOR.has(r.layout) && r.beats.some((b) => b.beat === "puzzle"));
}

export function hasDungeonStairs(spec: GameSpec): boolean {
  return spec.meta.view === "top" && !spec.open && planWorld(spec).ordered.some((p) => p.region.layout === "top_dungeon" && p.exits.some((e) => !e.back));
}

export function hasWalkway(spec: GameSpec): boolean {
  return spec.regions.some((r) => r.layout === "side_vertical" && r.beats.some((b) => b.beat === "teach" && b.ref === "double_jump"));
}

export function hasOpenDriving(spec: GameSpec): boolean {
  return !!spec.open && (spec.vehicles ?? []).some((v) => v.kind !== "boat");
}

export function settleOpenGenVersion(spec: GameSpec, isNew: boolean): void {
  if (!isNew || hasDefendedObject(spec)) return;
  const need = Math.max(hasOpenDriving(spec) ? GEN_PATH_WIDTH : 1, hasRoomPeople(spec) ? GEN_ROOM_PEOPLE : 1);
  if (need > 1) spec.meta.gen = Math.max(spec.meta.gen ?? 1, need);
}

export function settleGenVersion(spec: GameSpec, isNew = false): void {
  const need = Math.max(
    hasDefendedArenaPylon(spec) ? GEN_ARENA_PYLONS : 1,
    hasDefendedObject(spec) ? GEN_SIEGE : 1,
    mayDouble(spec) ? oneCopySince(spec) : 1,
    screensSecrets(spec) ? GEN_OPEN_SECRETS : 1,
    hasSideHub(spec) ? GEN_SECRET_HOLLOW : 1,
    hasGatedChoice(spec) ? GEN_OWN_GATES : 1,
    isNew && hasTopViewPeople(spec) ? Math.max(GEN_PEOPLE_SEEN, GEN_PEOPLE_AT) : 1,
    isNew && hasOutdoorPuzzle(spec) ? GEN_PUZZLE_OUTSIDE : 1,
    isNew && spec.regions.some((r) => fightPlaces(spec, r).length > 0) ? GEN_FIGHT_PLACES : 1,
    isNew && spec.meta.view === "side" && (paidMoves(spec).length > 0 || hasWalkway(spec)) ? Math.max(GEN_PAID_MOVES, GEN_CLEAR_WALKS) : 1,
    isNew && hasDungeonStairs(spec) ? GEN_OWN_STAIRS : 1,
  );
  if (need > 1) spec.meta.gen = Math.max(spec.meta.gen ?? 1, need);
}
