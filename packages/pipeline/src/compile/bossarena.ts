/**
 * A side arena with a boss has one boss (round C #229).
 *
 * The side arena generator makes the region's FIRST fight beat its arena and, when the region has a boss,
 * treats any such beat but `waves` as the boss fight. A gauntlet, ambush, miniboss or combat room written (or
 * left by a ladder cut) before the boss beat therefore spawned the boss there and again in the boss room; the
 * first one died, the game was won, and the real boss room was never used. Changing the generator would move
 * stored worlds, so the shape is settled in the spec instead: in a side arena with a boss, a fight beat that
 * comes before the first `waves` or `boss` beat is left out. Used by compile and after every ladder step.
 */
import type { Region } from "@gen/spec";

/** The generator's own list (packages/worldgen/src/side/arena.ts, COMBAT). */
const ARENA_FIGHTS: ReadonlySet<string> = new Set(["boss", "waves", "miniboss", "ambush", "gauntlet", "combat_room"]);

export function oneBossPerArena(regions: Region[], fix: (msg: string) => void): void {
  for (const r of regions) {
    if (r.layout !== "side_arena" || !r.boss || !r.beats.some((b) => b.beat === "boss")) continue;
    const cut: string[] = [];
    for (;;) {
      const at = r.beats.findIndex((b) => ARENA_FIGHTS.has(b.beat));
      const first = r.beats[at];
      if (!first || first.beat === "boss" || first.beat === "waves") break;
      cut.push(first.beat);
      r.beats.splice(at, 1);
    }
    if (cut.length) fix(`region ${r.id}: in a side arena the first fight is the boss; left out ${cut.join(", ")} before it`);
  }
}
