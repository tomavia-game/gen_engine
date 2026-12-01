/**
 * chaser: idles (patrols in side view, wanders in top view) until the player is
 * visible within aggro range, then pursues. Side view: hops one-tile steps and
 * waits at ledges rather than falling; flyers chase in both axes. Top view:
 * steering with an A* fallback around walls. Hurts on contact only.
 */
import { setAnim } from "../../entity";
import type { Archetype } from "../registry";
import { canSee, hop, steer, wander, WALK_LEDGE, WALK_OK, WALK_WALL, walkSide } from "../helpers";
import { walker } from "./walker";

export const chaser: Archetype = {
  init(e, g) {
    walker.init(e, g);
    e.ai.st = "idle";
    e.ai.lost = 0;
  },
  update(e, g) {
    const aggro: number = e.ai.aggro;
    if (e.ai.st !== "chase") {
      if (canSee(e, aggro)) {
        e.ai.st = "chase";
        e.ai.lost = 0;
      } else {
        if (g.side) {
          if (e.gravity && !e.grounded) return;
          if (!e.gravity) {
            // Hover in place with a slow bob.
            e.vx = 0;
            e.vy = Math.sin(e.t * 2 + e.id) * 0.6;
            setAnim(e, "idle");
            return;
          }
          if (walkSide(e, g, e.ai.dir, e.ai.speed * 0.4) !== WALK_OK) e.ai.dir = -e.ai.dir;
          setAnim(e, "move");
        } else wander(e, g, e.ai.speed * 0.4);
        return;
      }
    }
    // Chasing
    if (!canSee(e, aggro * 1.6)) e.ai.lost += g.dt;
    else e.ai.lost = 0;
    if (e.ai.lost > 2) {
      e.ai.st = "idle";
      return;
    }
    const speed: number = e.ai.speed;
    const p = g.player;
    if (g.side && e.gravity) {
      const dx: number = e.ai.pdx;
      const dir = Math.abs(dx) < 0.3 ? 0 : Math.sign(dx);
      if (!e.grounded) return;
      const r = walkSide(e, g, dir, speed);
      if (r === WALK_WALL) {
        // Hop a one-tile step if the tile above it is clear.
        const ahead = Math.floor(e.x + dir * (e.w / 2 + 0.1));
        const top = Math.floor(e.y - e.h - 1);
        if (!g.grid.blocked(ahead, top, e.mask) && !g.grid.blocked(ahead, Math.floor(e.y - 1.5), e.mask)) {
          hop(e, g);
          e.vx = dir * speed;
        }
      } else if (r === WALK_LEDGE && e.ai.pdy > 1) {
        // The player is below: commit to the drop.
        e.vx = dir * speed;
      }
      if (dir) e.facing = dir;
    } else {
      steer(e, g, p.x, g.side ? p.y - p.h / 2 : p.y, speed);
    }
    setAnim(e, "move");
  },
};
