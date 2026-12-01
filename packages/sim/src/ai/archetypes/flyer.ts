/**
 * flyer: always airborne (ignores gravity and pits whatever its spec flag
 * says). Unaware, it drifts around its home in a slow wave. Aware, it cruises
 * in a wave above (side) or around (top) the player, then shows a line
 * telegraph of its swoop path (tracking for 70% of the tell, then locked) and
 * dives along it. After the swoop it hangs, open, before climbing back.
 */
import { setAnim, type Entity } from "../../entity";
import type { Game } from "../../game";
import type { Archetype } from "../registry";
import { aimAtPlayer, canSee, centerY, endTell, halt, holdArmed, startTell, steer, tellReady } from "../helpers";
import { attackEvent, forceFlight, mainTell, playerCY, recover, recovering } from "../kit";

function cruise(e: Entity, g: Game, tx: number, ty: number, speed: number): void {
  const dx = tx - e.x;
  const dy = ty - centerY(g, e);
  const d = Math.hypot(dx, dy);
  if (d > 3 && !g.grid.los(e.x, centerY(g, e), tx, ty, e.mask)) steer(e, g, tx, ty, speed);
  else {
    const k = Math.min(1, d / 1.5);
    e.vx = d > 0.01 ? (dx / d) * speed * k : 0;
    e.vy = d > 0.01 ? (dy / d) * speed * k : 0;
  }
  if (Math.abs(e.vx) > 0.1) e.facing = e.vx > 0 ? 1 : -1;
  setAnim(e, "move");
}

const swoopSpeed = (e: Entity) => e.ai.speed * 2 + 4;

export const flyer: Archetype = {
  init(e, g) {
    forceFlight(e);
    e.ai.homeX = e.x;
    e.ai.homeY = centerY(g, e);
    e.ai.ph = g.rand() * Math.PI * 2;
    e.ai.side = g.rand() < 0.5 ? -1 : 1;
    e.ai.contact = e.dmg;
  },
  interrupt(e) {
    e.dmg = e.ai.contact;
  },
  update(e, g) {
    const dt = g.dt;
    e.ai.cd -= dt;
    if (recovering(e, g)) {
      e.vy = g.side ? -1 : e.vy;
      return;
    }
    const t = e.t + e.ai.ph;
    if (e.ai.st === "tell") {
      halt(e, g);
      const tg = mainTell(e);
      if (!tg) return void (e.ai.st = "idle");
      if (tg.t < 0.7) {
        e.ai.aim = aimAtPlayer(e);
        e.ai.len = Math.min(e.ai.aggro * 1.4, e.ai.pdist + 1.5);
      }
      tg.x = e.x;
      tg.y = centerY(g, e);
      tg.dir = e.ai.aim;
      tg.r = Math.max(1, Math.min(e.ai.len, g.grid.castDist(e.x, tg.y, e.ai.aim, e.ai.len, e.mask)));
      e.facing = Math.cos(e.ai.aim) >= 0 ? 1 : -1;
      if (!tellReady(tg)) return;
      e.ai.len = tg.r;
      endTell(e, tg, 0.2);
      e.ai.st = "swoop";
      e.ai.dist = 0;
      setAnim(e, "dash");
      attackEvent(e, g, "swoop", e.ai.aim);
      return;
    }
    if (e.ai.st === "swoop") {
      holdArmed(e, 0.1);
      const sp = swoopSpeed(e);
      e.vx = Math.cos(e.ai.aim) * sp;
      e.vy = Math.sin(e.ai.aim) * sp;
      e.ai.dist += sp * dt;
      if (e.ai.dist >= e.ai.len || (e.hits && e.ai.dist > 0.3)) {
        // Hang open, then climb back to cruising height before the next swoop.
        e.ai.cd = Math.max(e.ai.cd, e.ai.cooldown + 0.8);
        recover(e, g, 0.6);
      }
      return;
    }
    const aggro: number = e.ai.aggro;
    if (!canSee(e, aggro)) {
      cruise(e, g, e.ai.homeX + Math.sin(t * 0.6) * 2.5, e.ai.homeY + Math.sin(t * 1.7) * 0.6, e.ai.speed * 0.5);
      return;
    }
    const p = g.player;
    const py = playerCY(g);
    if (g.side) {
      if (Math.abs(e.ai.pdx) > 6) e.ai.side = e.ai.pdx > 0 ? -1 : 1;
      cruise(e, g, p.x + e.ai.side * 3.5 + Math.sin(t * 0.9) * 1.2, py - 3 + Math.sin(t * 2.2) * 0.7, e.ai.speed * 0.8);
    } else {
      const a = Math.atan2(e.y - p.y, e.x - p.x) + 0.6 * dt;
      cruise(e, g, p.x + Math.cos(a) * 4 + Math.sin(t * 2) * 0.6, p.y + Math.sin(a) * 4, e.ai.speed * 0.8);
    }
    const poised = g.side ? centerY(g, e) < py - 1.5 : e.ai.pdist > 2.5;
    if (e.ai.cd <= 0 && e.ai.pdist < aggro && poised) {
      e.ai.aim = aimAtPlayer(e);
      e.ai.len = Math.min(aggro * 1.4, e.ai.pdist + 1.5);
      e.ai.st = "tell";
      e.ai.cd = e.ai.cooldown;
      halt(e, g);
      startTell(e, g, "swoop", "line", e.x, centerY(g, e), e.ai.len, e.w, e.ai.aim, e.tellTime);
    }
  },
};
