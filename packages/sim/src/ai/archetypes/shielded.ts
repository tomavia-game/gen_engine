/**
 * shielded: carries a shield on its front (`ai.frontShield`, which the damage
 * pipeline honours: non-arcane hits from the front are blocked). It turns
 * slowly toward the player (top view: a limited turn rate, so circling behind
 * it works; side view: a short delay before it turns round, so jumping over
 * it works). Close up it shows a cone telegraph and bashes with the shield;
 * for a while after the bash the shield is lowered (`ai.shieldDown`) and it is
 * open from every side.
 */
import { setAnim, type Entity } from "../../entity";
import type { Game } from "../../game";
import type { Archetype } from "../registry";
import { canSee, centerY, endTell, halt, startTell, strike, tellReady, walkSide } from "../helpers";
import { attackEvent, idleMove, mainTell, recover, recovering } from "../kit";
import { angDiff } from "../../math";
import { walker } from "./walker";

const TURN_RATE = 2.4;
const SIDE_TURN_DELAY = 0.45;
const OPEN_TIME = 1.0;

function faceDir(e: Entity, g: Game): number {
  return g.side ? (e.facing >= 0 ? 0 : Math.PI) : e.dir;
}

/** Turn toward the player at the archetype's limited rate. */
function turn(e: Entity, g: Game): void {
  if (g.side) {
    const want = e.ai.pdx >= 0 ? 1 : -1;
    if (want === e.facing) e.ai.turnT = 0;
    else {
      e.ai.turnT += g.dt;
      if (e.ai.turnT >= SIDE_TURN_DELAY) {
        e.facing = want;
        e.ai.turnT = 0;
      }
    }
    e.dir = faceDir(e, g);
    return;
  }
  const want = Math.atan2(e.ai.pdy, e.ai.pdx);
  const d = angDiff(want, e.dir);
  const step = TURN_RATE * g.dt;
  e.dir += Math.max(-step, Math.min(step, d));
  e.facing = Math.cos(e.dir) >= 0 ? 1 : -1;
}

export const shielded: Archetype = {
  init(e, g) {
    walker.init(e, g);
    e.ai.frontShield = true;
    e.ai.shieldDown = false;
    e.ai.openT = 0;
    e.ai.turnT = 0;
    e.kbResist = Math.max(e.kbResist, 0.5);
    e.dir = g.side ? faceDir(e, g) : e.ai.a ?? 0;
  },
  update(e, g) {
    const dt = g.dt;
    e.ai.cd -= dt;
    e.ai.openT -= dt;
    e.ai.shieldDown = e.ai.openT > 0;
    if (recovering(e, g)) return;
    const reach = 1.5 + e.w * 0.5;
    if (e.ai.st === "tell") {
      halt(e, g);
      const tg = mainTell(e);
      if (!tg) return void (e.ai.st = "idle");
      tg.x = e.x;
      tg.y = centerY(g, e);
      tg.dir = faceDir(e, g);
      if (!tellReady(tg)) return;
      endTell(e, tg, 0.15);
      strike(e, g, "cone", tg.x, tg.y, tg.r, tg.w, tg.dir, e.dmg);
      attackEvent(e, g, "bash", tg.dir);
      setAnim(e, "attack");
      e.vx = Math.cos(tg.dir) * 3;
      if (!g.side) e.vy = Math.sin(tg.dir) * 3;
      e.ai.openT = OPEN_TIME;
      e.ai.shieldDown = true;
      e.ai.cd = e.ai.cooldown;
      return recover(e, g, OPEN_TIME * 0.8);
    }
    const aggro: number = e.ai.aggro;
    if (!canSee(e, aggro)) {
      idleMove(e, g, 0.35);
      if (!g.side && (Math.abs(e.vx) + Math.abs(e.vy)) > 0.05) e.dir = Math.atan2(e.vy, e.vx);
      else e.dir = faceDir(e, g);
      return;
    }
    turn(e, g);
    const f = faceDir(e, g);
    const facingPlayer = Math.cos(angDiff(Math.atan2(e.ai.pdy, e.ai.pdx), f)) > 0.6;
    if (e.ai.pdist <= reach + 0.3 && facingPlayer && e.ai.cd <= 0) {
      e.ai.st = "tell";
      halt(e, g);
      startTell(e, g, "bash", "cone", e.x, centerY(g, e), reach + 0.2, 0.75, f, e.tellTime);
      return;
    }
    const speed = e.ai.speed * 0.6;
    if (!facingPlayer || e.ai.pdist <= reach) {
      halt(e, g);
      setAnim(e, "idle");
      return;
    }
    // Advance shield-first: never strafe.
    if (g.side && e.gravity) {
      if (e.grounded) {
        const facing = e.facing;
        walkSide(e, g, facing, speed);
        e.facing = facing;
      }
    } else {
      e.vx = Math.cos(f) * speed;
      e.vy = Math.sin(f) * speed;
    }
    setAnim(e, "move");
  },
};
