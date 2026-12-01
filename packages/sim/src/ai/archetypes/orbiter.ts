/**
 * orbiter: once it notices the player it circles them at a fixed radius
 * (from its aggro range, 3 to 5.5 tiles), reversing when it bumps into
 * something. On its rhythm it stops, shows a line telegraph pointing inward
 * (tracking for 70% of the tell), fires one shot at the player, pauses, and
 * resumes circling. In side view it always flies (a ground orbit is
 * impossible); in top view a non-flying orbiter keeps to walkable ground.
 */
import { setAnim, type Entity } from "../../entity";
import type { Game } from "../../game";
import type { Archetype } from "../registry";
import { aimAtPlayer, canSee, centerY, endTell, enemyShot, halt, startTell, steer, tellReady } from "../helpers";
import { forceFlight, idleMove, mainTell, playerCY, recover, recovering } from "../kit";

export const orbitRadius = (e: Entity) => Math.max(3, Math.min(5.5, e.ai.aggro * 0.5));

export const orbiter: Archetype = {
  init(e, g) {
    if (g.side) forceFlight(e);
    e.ai.dir = g.rand() < 0.5 ? -1 : 1;
    e.ai.spin = g.rand() < 0.5 ? -1 : 1;
    e.ai.engaged = false;
  },
  update(e, g) {
    const dt = g.dt;
    e.ai.cd -= dt;
    if (recovering(e, g)) return;
    if (e.ai.st === "tell") {
      halt(e, g);
      const tg = mainTell(e);
      if (!tg) return void (e.ai.st = "idle");
      if (tg.t < 0.7) e.ai.aim = aimAtPlayer(e);
      tg.x = e.x;
      tg.y = centerY(g, e);
      tg.dir = e.ai.aim;
      tg.r = Math.min(e.ai.pdist + 1, orbitRadius(e) + 2);
      if (!tellReady(tg)) return;
      endTell(e, tg, 0.2);
      enemyShot(e, g, e.ai.aim, { range: orbitRadius(e) + 3 });
      setAnim(e, "attack");
      e.ai.cd = e.ai.cooldown;
      return recover(e, g, 0.3);
    }
    const aggro: number = e.ai.aggro;
    if (!e.ai.engaged) e.ai.engaged = canSee(e, aggro * 1.2);
    else if (e.ai.pdist > aggro * 2.2) e.ai.engaged = false;
    if (!e.ai.engaged) return idleMove(e, g);
    const R = orbitRadius(e);
    const p = g.player;
    const py = playerCY(g);
    const ey = centerY(g, e);
    if (e.hits && (e.ai.bumpT ?? 0) <= 0) {
      e.ai.spin = -e.ai.spin;
      e.ai.bumpT = 0.6;
    }
    e.ai.bumpT = (e.ai.bumpT ?? 0) - dt;
    const ang = Math.atan2(ey - py, e.x - p.x) + (e.ai.spin * e.ai.speed * 0.8 * dt) / R;
    const tx = p.x + Math.cos(ang + e.ai.spin * 0.25) * R;
    const ty = py + Math.sin(ang + e.ai.spin * 0.25) * R;
    if (e.mask === 0 || g.grid.los(e.x, ey, tx, ty, e.mask)) {
      const dx = tx - e.x;
      const dy = ty - ey;
      const d = Math.hypot(dx, dy) || 1;
      const sp = Math.min(e.ai.speed * 1.4, d * 4 + e.ai.speed * 0.5);
      e.vx = (dx / d) * sp;
      e.vy = (dy / d) * sp;
    } else steer(e, g, tx, ty, e.ai.speed);
    e.facing = e.ai.pdx >= 0 ? 1 : -1;
    setAnim(e, "move");
    if (e.ai.cd <= 0 && e.ai.see && Math.abs(e.ai.pdist - R) < 1.2) {
      e.ai.aim = aimAtPlayer(e);
      e.ai.st = "tell";
      halt(e, g);
      startTell(e, g, "orbit_shot", "line", e.x, ey, Math.min(e.ai.pdist + 1, R + 2), 0.35, e.ai.aim, e.tellTime);
    }
  },
};
