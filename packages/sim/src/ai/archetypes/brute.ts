/**
 * brute: big, slow, heavy (high knockback resistance from spawn). Plods
 * toward the player; close up it raises its arms for a long tell (at least
 * 1.6x its aggression tell) showing the impact circle in front of it and
 * where the shockwave will run, then slams: the impact hurts inside the
 * circle and a shockwave leaves it (side: along the floor both ways, jump
 * it; top: an expanding ring, dash through it or stay out of its range). A
 * long recovery follows.
 */
import { setAnim, type Entity } from "../../entity";
import type { Game } from "../../game";
import type { Archetype } from "../registry";
import { canSee, endTell, halt, startTell, strike, tellReady } from "../helpers";
import { approach, attackEvent, dropMainTells, facePlayer, idleMove, mainTell, maxShotSpeed, playerCY, recover, recovering } from "../kit";
import { floorWaves, ringWave } from "../waves";
import { walker } from "./walker";

const IMPACT_R = 1.5;
export const BRUTE_WAVE_RANGE = 5;

function impact(e: Entity, g: Game): { x: number; y: number; dir: number } {
  if (g.side) return { x: e.x + e.facing * (e.w * 0.5 + 0.6), y: e.y - 0.6, dir: e.facing >= 0 ? 0 : Math.PI };
  const dir = e.ai.aim ?? 0;
  return { x: e.x + Math.cos(dir) * (e.w * 0.5 + 0.5), y: e.y + Math.sin(dir) * (e.w * 0.5 + 0.5), dir };
}

export const brute: Archetype = {
  init(e, g) {
    walker.init(e, g);
    e.heavy = true;
    e.kbResist = Math.max(e.kbResist, 0.8);
  },
  update(e, g) {
    const dt = g.dt;
    e.ai.cd -= dt;
    if (recovering(e, g)) return;
    if (e.ai.st === "tell") {
      halt(e, g);
      const tg = mainTell(e);
      if (!tg) return void (e.ai.st = "idle");
      if (!tellReady(tg)) return;
      const im = impact(e, g);
      dropMainTells(e);
      endTell(e, tg, 0.2);
      const dmg = Math.round(e.dmg * 1.3);
      strike(e, g, "circle", im.x, im.y, IMPACT_R, 0, 0, dmg);
      const speed = Math.min(maxShotSpeed(g), 7 + e.ai.speed * 0.5);
      if (g.side) {
        if (e.gravity && e.grounded) floorWaves(e, g, im.x, e.y, [-1, 1], { dmg: e.dmg, element: e.atkElement, speed, range: BRUTE_WAVE_RANGE });
      } else ringWave(e, g, im.x, im.y, 16, 0, { dmg: e.dmg, element: e.atkElement, speed: Math.min(speed, 6.5), range: BRUTE_WAVE_RANGE - 1 });
      g.shake(0.25);
      attackEvent(e, g, "slam", im.dir);
      setAnim(e, "attack");
      e.ai.cd = e.ai.cooldown;
      return recover(e, g, 1.0);
    }
    const aggro: number = e.ai.aggro;
    if (!canSee(e, aggro)) return idleMove(e, g, 0.3);
    facePlayer(e);
    const reach = 2.2 + e.w * 0.5;
    if (e.ai.pdist <= reach && e.ai.cd <= 0 && (!g.side || !e.gravity || e.grounded)) {
      e.ai.aim = Math.atan2(e.ai.pdy, e.ai.pdx);
      e.ai.st = "tell";
      halt(e, g);
      const im = impact(e, g);
      const dur = Math.max(e.tellTime * 1.6, 0.9);
      startTell(e, g, "slam", "circle", im.x, im.y, IMPACT_R, 0, 0, dur);
      if (g.side) {
        if (e.gravity) {
          startTell(e, g, "slam", "line", im.x, e.y - 0.4, BRUTE_WAVE_RANGE, 0.8, 0, dur);
          startTell(e, g, "slam", "line", im.x, e.y - 0.4, BRUTE_WAVE_RANGE, 0.8, Math.PI, dur);
        }
      } else startTell(e, g, "slam", "ring", im.x, im.y, (IMPACT_R + BRUTE_WAVE_RANGE - 1) / 2, BRUTE_WAVE_RANGE - 1 - IMPACT_R, 0, dur);
      return;
    }
    if (e.ai.pdist > reach * 0.8) approach(e, g, g.player.x, playerCY(g), e.ai.speed * 0.6);
    else {
      halt(e, g);
      setAnim(e, "idle");
    }
  },
};
