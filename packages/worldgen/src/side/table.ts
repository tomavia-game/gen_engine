/**
 * Which chunks serve which beat. Several variants per beat; the stage picks
 * one by seed, and ability-dependent variants fall back to a plain one when
 * the player lacks the ability at that point.
 */
import {
  ambush, boss, climb, descent, floaters, gauntlet, hazards, intro, keyDoor, landmark, miniboss, movingPlatforms,
  npc, puzzle, rest, secret, stairsLeap, stones, teach, treasure, waves, type Chunk,
} from "./chunks";
import { chimneySecret, dashSecret, islands, shaftClimb, terraces, tunnel, twoTier } from "./chunks2";

export const SIDE_CHUNKS: Record<string, Chunk[]> = {
  intro: [intro],
  teach: [teach],
  platforming: [islands, twoTier, floaters, stones, stairsLeap, islands],
  vertical: [climb, descent, tunnel, shaftClimb],
  moving_platforms: [movingPlatforms],
  hazards: [hazards],
  gauntlet: [terraces, tunnel, gauntlet, terraces],
  ambush: [ambush],
  combat_room: [ambush],
  puzzle: [puzzle],
  maze: [twoTier, islands],
  key_door: [keyDoor],
  treasure: [treasure],
  choice: [treasure],
  secret: [secret, chimneySecret, dashSecret, chimneySecret],
  rest: [rest],
  npc: [npc],
  shop: [npc],
  landmark: [landmark],
  waves: [waves],
  miniboss: [miniboss],
  boss: [boss],
};

/** Short variants for layouts where the beat is not the main event (around an arena). */
export const COMPACT: Record<string, Chunk[]> = {
  platforming: [stones, floaters],
  vertical: [climb],
  gauntlet: [gauntlet],
  maze: [stones],
  secret: [secret],
  moving_platforms: [movingPlatforms],
};

/** Abilities that make a variant the natural choice when the player has them. */
const STRUCTURED = new Set<Chunk>([islands, twoTier, tunnel, terraces]);
const PREFERS: [Chunk, string][] = [[chimneySecret, "wall_jump"], [shaftClimb, "wall_jump"], [dashSecret, "dash"]];

/**
 * Pick a variant: unused ones first (duplicates in a list weigh more), and a
 * strong preference for a variant built around an ability the player holds.
 */
export function pickChunk(list: Chunk[], used: Set<unknown>, abilities: readonly string[], rng: { weighted<T>(a: readonly T[], w: (t: T) => number): T }): Chunk {
  const fresh = list.filter((c) => !used.has(c));
  const pool = fresh.length ? fresh : list;
  return rng.weighted(pool, (c) => {
    const pref = PREFERS.find(([p]) => p === c);
    if (pref) return abilities.includes(pref[1]) ? 4 : 0.3;
    return STRUCTURED.has(c) ? 2 : 1;
  });
}

/** Filler traversal used to grow larger stages: the structured pieces first. */
export const FILLERS: Chunk[] = [tunnel, twoTier, islands, terraces, shaftClimb, stones, climb];
