import type { Region } from "@gen/spec";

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
