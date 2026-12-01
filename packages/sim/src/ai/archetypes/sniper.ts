/**
 * sniper: engages from long range with line of sight through tiles and backs
 * away when the player closes in. Its tell is a thin laser sight that tracks
 * the player for 75% of a long warning (at least 1.8x its aggression tell),
 * then locks; one fast (the FAIR cap), double-damage shot follows down the
 * locked line. Long recovery afterwards.
 */
import { setAnim } from "../../entity";
import type { Archetype } from "../registry";
import { aimAtPlayer, canSee, centerY, endTell, enemyShot, halt, startTell, tellReady } from "../helpers";
import { approach, facePlayer, idleMove, mainTell, maxShotSpeed, playerCY, recover, recovering, retreat } from "../kit";
import { MASK } from "../../world/grid";

export const sniper: Archetype = {
  init(e, g) {
    e.ai.dir = g.rand() < 0.5 ? -1 : 1;
    e.shotSpeed = maxShotSpeed(g);
    e.ai.range = Math.max(10, e.ai.aggro * 1.6);
  },
  update(e, g) {
    const dt = g.dt;
    e.ai.cd -= dt;
    if (recovering(e, g)) return;
    const range: number = e.ai.range;
    if (e.ai.st === "tell") {
      halt(e, g);
      const tg = mainTell(e);
      if (!tg) return void (e.ai.st = "idle");
      if (tg.t < 0.75) e.ai.aim = aimAtPlayer(e);
      tg.x = e.x;
      tg.y = centerY(g, e);
      tg.dir = e.ai.aim;
      tg.r = g.grid.castDist(tg.x, tg.y, e.ai.aim, range * 1.2, MASK.projectile);
      e.facing = Math.cos(e.ai.aim) >= 0 ? 1 : -1;
      if (!tellReady(tg)) return;
      endTell(e, tg, 0.2);
      enemyShot(e, g, e.ai.aim, { speed: e.shotSpeed, dmg: Math.round(e.dmg * 2), range: range * 1.2, r: 0.16 });
      setAnim(e, "attack");
      e.ai.cd = e.ai.cooldown * 1.6;
      return recover(e, g, 0.7);
    }
    if (!canSee(e, range)) return idleMove(e, g, 0.3);
    if (e.ai.pdist < 4.5) retreat(e, g, e.ai.speed);
    else if (e.ai.pdist > range * 0.95) approach(e, g, g.player.x, playerCY(g), e.ai.speed * 0.6, false);
    else {
      halt(e, g);
      facePlayer(e);
      setAnim(e, "idle");
    }
    if (e.ai.cd <= 0 && e.ai.pdist >= 3) {
      e.ai.aim = aimAtPlayer(e);
      e.ai.st = "tell";
      halt(e, g);
      const cy = centerY(g, e);
      startTell(e, g, "snipe", "line", e.x, cy, g.grid.castDist(e.x, cy, e.ai.aim, range * 1.2, MASK.projectile), 0.12, e.ai.aim, Math.max(e.tellTime * 1.8, 0.9));
    }
  },
};
