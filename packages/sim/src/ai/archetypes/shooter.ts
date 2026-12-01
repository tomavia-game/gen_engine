/**
 * shooter: keeps a comfortable distance and fires an aimed projectile after a
 * line telegraph. The aim tracks the player for the first 70% of the tell, then
 * locks, so a sidestep at the end of the warning always dodges.
 */
import { setAnim } from "../../entity";
import type { Archetype } from "../registry";
import {
  aimAtPlayer, canSee, centerY, endTell, enemyShot, halt, startTell, steer, tellReady, wander, WALK_OK, walkSide,
} from "../helpers";
import { MASK } from "../../world/grid";
import { walker } from "./walker";

export const shooter: Archetype = {
  init(e, g) {
    walker.init(e, g);
    e.ai.st = "idle";
    e.ai.strafe = g.rand() < 0.5 ? -1 : 1;
    e.ai.strafeT = 1.5;
  },
  interrupt(e) {
    e.ai.engaged = false;
  },
  update(e, g) {
    const aggro: number = e.ai.aggro;
    const dt = g.dt;
    e.ai.cd -= dt;
    if (e.ai.st === "tell") {
      halt(e, g);
      const tg = e.telegraphs[0];
      if (!tg) {
        e.ai.st = "idle";
        return;
      }
      if (tg.t < 0.7) e.ai.aim = aimAtPlayer(e);
      tg.x = e.x;
      tg.y = centerY(g, e);
      tg.dir = e.ai.aim;
      if ((g.d.state.tick + e.id) % 4 === 0) tg.r = g.grid.castDist(e.x, tg.y, e.ai.aim, aggro * 1.4, MASK.projectile);
      e.facing = Math.cos(e.ai.aim) >= 0 ? 1 : -1;
      if (tellReady(tg)) {
        endTell(e, tg, 0.2);
        enemyShot(e, g, e.ai.aim, { range: aggro * 1.5 });
        e.ai.cd = e.ai.cooldown;
        e.ai.st = "recover";
        e.ai.stT = 0.35;
        setAnim(e, "attack");
      }
      return;
    }
    if (e.ai.st === "recover") {
      halt(e, g);
      e.ai.stT -= dt;
      if (e.ai.stT <= 0) e.ai.st = "idle";
      return;
    }
    const engaged = canSee(e, e.ai.engaged ? aggro * 1.5 : aggro);
    e.ai.engaged = engaged;
    if (!engaged) {
      if (g.side) {
        if (e.gravity) {
          if (!e.grounded) return;
          if (walkSide(e, g, e.ai.dir, e.ai.speed * 0.4) !== WALK_OK) e.ai.dir = -e.ai.dir;
          setAnim(e, "move");
        } else {
          e.vx = 0;
          e.vy = Math.sin(e.t * 2 + e.id) * 0.6;
          setAnim(e, "idle");
        }
      } else wander(e, g, e.ai.speed * 0.4);
      return;
    }
    const d: number = e.ai.pdist;
    const pref = Math.min(aggro * 0.7, 6);
    const p = g.player;
    const py = g.side ? p.y - p.h / 2 : p.y;
    if (g.side && e.gravity) {
      const away = -Math.sign(e.ai.pdx) || 1;
      if (!e.grounded) return;
      if (d < pref * 0.6) walkSide(e, g, away, e.ai.speed * 0.8);
      else if (Math.abs(e.ai.pdx) > aggro * 0.85) walkSide(e, g, -away, e.ai.speed);
      else e.vx = 0;
      e.facing = -away;
    } else {
      const ex = e.x;
      const ey = centerY(g, e);
      if (d < pref * 0.6) steer(e, g, ex - (e.ai.pdx / d) * 2, ey - (e.ai.pdy / d) * 2, e.ai.speed * 0.8);
      else if (d > aggro * 0.85) steer(e, g, p.x, py, e.ai.speed);
      else {
        e.ai.strafeT -= dt;
        if (e.ai.strafeT <= 0 || e.hits) {
          e.ai.strafe = -e.ai.strafe;
          e.ai.strafeT = 1.2 + g.rand();
        }
        const a = Math.atan2(e.ai.pdy, e.ai.pdx) + (Math.PI / 2) * e.ai.strafe;
        e.vx = Math.cos(a) * e.ai.speed * 0.4;
        e.vy = Math.sin(a) * e.ai.speed * 0.4;
      }
      e.facing = e.ai.pdx >= 0 ? 1 : -1;
    }
    setAnim(e, Math.abs(e.vx) + Math.abs(e.vy) > 0.1 ? "move" : "idle");
    if (e.ai.cd <= 0 && e.ai.see) {
      e.ai.aim = aimAtPlayer(e);
      e.ai.st = "tell";
      halt(e, g);
      const cy = centerY(g, e);
      startTell(e, g, "shoot", "line", e.x, cy, g.grid.castDist(e.x, cy, e.ai.aim, aggro * 1.4, MASK.projectile), 0.35, e.ai.aim, e.tellTime);
    }
  },
};
