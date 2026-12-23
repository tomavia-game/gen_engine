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
