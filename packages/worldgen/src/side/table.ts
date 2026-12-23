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

export const COMPACT: Record<string, Chunk[]> = {
  platforming: [stones, floaters],
  vertical: [climb],
  gauntlet: [gauntlet],
  maze: [stones],
  secret: [secret],
  moving_platforms: [movingPlatforms],
};

const STRUCTURED = new Set<Chunk>([islands, twoTier, tunnel, terraces]);
const PREFERS: [Chunk, string][] = [[chimneySecret, "wall_jump"], [shaftClimb, "wall_jump"], [dashSecret, "dash"]];

export function pickChunk(list: Chunk[], used: Set<unknown>, abilities: readonly string[], rng: { weighted<T>(a: readonly T[], w: (t: T) => number): T }): Chunk {
  const fresh = list.filter((c) => !used.has(c));
  const pool = fresh.length ? fresh : list;
  return rng.weighted(pool, (c) => {
    const pref = PREFERS.find(([p]) => p === c);
    if (pref) return abilities.includes(pref[1]) ? 4 : 0.3;
    return STRUCTURED.has(c) ? 2 : 1;
  });
}

export const FILLERS: Chunk[] = [tunnel, twoTier, islands, terraces, shaftClimb, stones, climb];
