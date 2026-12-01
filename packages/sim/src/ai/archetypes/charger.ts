/**
 * charger: notices the player, plants its feet and shows a line telegraph
 * along its charge path (tracking for the first half of the tell, then
 * locked), then dashes in a straight line. Hitting a wall stuns it (the
 * kernel's stun: no AI, vulnerable); running out of path or reaching a ledge
 * ends in a skid recovery. Side-view walkers charge horizontally; flyers and
 * top view charge straight at where the player was.
 */
import { setAnim } from "../../entity";
import type { Archetype } from "../registry";
import { canSee, centerY, endTell, halt, holdArmed, startTell, tellReady, WALK_LEDGE, WALK_WALL, walkSide } from "../helpers";
import { approach, attackEvent, facePlayer, idleMove, lineAim, mainTell, recover, recovering } from "../kit";
import { HIT_D, HIT_L, HIT_R, HIT_U } from "../../world/collide";
import { walker } from "./walker";
import type { Entity } from "../../entity";
import type { Game } from "../../game";

const dashSpeed = (e: Entity) => e.ai.speed * 2.2 + 5;

function pathLen(e: Entity, g: Game, dir: number): number {
  const reach = e.ai.aggro * 1.3;
  return Math.max(2.5, Math.min(reach, g.grid.castDist(e.x, centerY(g, e), dir, reach, e.mask) - e.w * 0.5));
}

function stunned(e: Entity, g: Game): void {
  e.dmg = e.ai.contact;
  e.stunT = 0.9;
  e.vx = -Math.cos(e.ai.aim) * 2;
  if (!g.side || !e.gravity) e.vy = -Math.sin(e.ai.aim) * 2;
  g.shake(0.15);
  g.emit({ t: "move_fx", fx: "land", id: e.id, x: e.x, y: e.y });
  e.ai.st = "idle";
  e.ai.cd = e.ai.cooldown;
}

export const charger: Archetype = {
  init(e, g) {
    walker.init(e, g);
    e.ai.st = "idle";
    e.ai.contact = e.dmg;
    e.ai.aim = 0;
  },
  interrupt(e) {
    e.dmg = e.ai.contact;
  },
  update(e, g) {
    const dt = g.dt;
    e.ai.cd -= dt;
    if (recovering(e, g)) return;
    if (e.ai.st === "tell") {
      halt(e, g);
      const tg = mainTell(e);
      if (!tg) return void (e.ai.st = "idle");
      if (tg.t < 0.5) e.ai.aim = lineAim(e, g);
      tg.x = e.x;
      tg.y = centerY(g, e);
      tg.dir = e.ai.aim;
      tg.r = pathLen(e, g, e.ai.aim);
      e.facing = Math.cos(e.ai.aim) >= 0 ? 1 : -1;
      if (!tellReady(tg)) return;
      e.ai.len = tg.r + 0.6;
      endTell(e, tg, 0.2);
      e.ai.st = "dash";
      e.ai.dist = 0;
      e.dmg = Math.round(e.ai.contact * 1.3);
      setAnim(e, "dash");
      attackEvent(e, g, "charge", e.ai.aim);
      return;
    }
    if (e.ai.st === "dash") {
      holdArmed(e, 0.1);
      const sp = dashSpeed(e);
      const c = Math.cos(e.ai.aim);
      const s = Math.sin(e.ai.aim);
      if (g.side && e.gravity) {
        const wall = (e.hits & (HIT_L | HIT_R)) !== 0 && e.ai.dist > 0.2;
        if (wall) return stunned(e, g);
        if (e.grounded) {
          const r = walkSide(e, g, c >= 0 ? 1 : -1, sp);
          if (r === WALK_WALL && e.ai.dist > 0.2) return stunned(e, g);
          if (r === WALK_LEDGE) {
            e.dmg = e.ai.contact;
            return recover(e, g, 0.6);
          }
        } else e.vx = c * sp;
      } else {
        if (e.hits & (HIT_L | HIT_R | HIT_U | HIT_D) && e.ai.dist > 0.2) return stunned(e, g);
        e.vx = c * sp;
        e.vy = s * sp;
      }
      e.ai.dist += sp * dt;
      if (e.ai.dist >= e.ai.len) {
        e.dmg = e.ai.contact;
        recover(e, g, 0.55);
      }
      return;
    }
    const aggro: number = e.ai.aggro;
    if (!canSee(e, aggro)) return idleMove(e, g);
    facePlayer(e);
    const level = !(g.side && e.gravity) || Math.abs(e.ai.pdy) < 1.6;
    if (e.ai.cd <= 0 && level && (!g.side || !e.gravity || e.grounded)) {
      e.ai.aim = lineAim(e, g);
      e.ai.st = "tell";
      halt(e, g);
      const len = pathLen(e, g, e.ai.aim);
      startTell(e, g, "charge", "line", e.x, centerY(g, e), len, g.side ? e.h : e.w, e.ai.aim, e.tellTime);
      return;
    }
    // Waiting for the next charge: edge closer slowly.
    if (e.ai.pdist > 3) approach(e, g, g.player.x, g.side ? g.player.y - g.player.h / 2 : g.player.y, e.ai.speed * 0.5, false);
    else {
      halt(e, g);
      setAnim(e, "idle");
    }
  },
};
