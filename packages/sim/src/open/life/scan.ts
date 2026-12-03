/**
 * Entities near a point, by a direct scan of the live list.
 *
 * Life does not use `g.spatial`: the hash is built at the start of a tick, so it misses
 * entities spawned during the tick (an event's bystanders) and its indices are stale
 * once `compact()` has run, which is before the `sync` hook that fills `nearby`.
 * Life only asks a few times a tick around the player, so a scan is cheap enough.
 */
import type { Entity } from "../../entity";
import type { Game } from "../../game";

export function around(g: Game, x: number, y: number, r: number, out: Entity[] = [], dead = false): Entity[] {
  out.length = 0;
  for (const e of g.d.state.entities as Entity[]) {
    if (e.gone || (!e.alive && !dead)) continue;
    if (Math.abs(e.x - x) > r || Math.abs(e.y - y) > r) continue;
    out.push(e);
  }
  return out;
}
