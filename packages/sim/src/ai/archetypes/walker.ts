/**
 * walker: patrols back and forth, turning at walls and ledges (side) or at
 * walls and on a timer (top). Hurts on contact only, so it has no telegraph.
 */
import { setAnim, type Entity } from "../../entity";
import type { Game } from "../../game";
import type { Archetype } from "../registry";
import { blocks } from "../../world/grid";
import { WALK_OK, walkSide } from "../helpers";

const DIRS = [0, Math.PI / 2, Math.PI, -Math.PI / 2];

function pickTopDir(e: Entity, g: Game): void {
  const options: number[] = [];
  for (const a of DIRS) {
    const tx = Math.floor(e.x + Math.cos(a) * (e.w / 2 + 0.6));
    const ty = Math.floor(e.y + Math.sin(a) * (e.h / 2 + 0.6));
    if (!blocks(g.grid.at(tx, ty), e.mask) && Math.abs(a - (e.ai.a ?? 99)) > 0.01) options.push(a);
  }
  e.ai.a = options.length ? options[Math.floor(g.rand() * options.length)]! : (e.ai.a ?? 0) + Math.PI;
  e.ai.turnT = 2 + g.rand() * 2.5;
}

export const walker: Archetype = {
  init(e, g) {
    e.ai.dir = g.rand() < 0.5 ? -1 : 1;
    e.facing = e.ai.dir;
    if (!g.side) pickTopDir(e, g);
  },
  update(e, g) {
    const speed = e.ai.speed * 0.75;
    if (g.side) {
      if (e.gravity && !e.grounded) return;
      if (walkSide(e, g, e.ai.dir, speed) !== WALK_OK) {
        e.ai.dir = -e.ai.dir;
        e.facing = e.ai.dir;
      }
      setAnim(e, "move");
      return;
    }
    e.ai.turnT -= g.dt;
    if (e.hits || e.ai.turnT <= 0) pickTopDir(e, g);
    e.vx = Math.cos(e.ai.a) * speed;
    e.vy = Math.sin(e.ai.a) * speed;
    if (Math.abs(e.vx) > 0.05) e.facing = e.vx > 0 ? 1 : -1;
    e.dir = e.ai.a;
    setAnim(e, "move");
  },
};
