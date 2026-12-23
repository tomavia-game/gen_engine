/**
 * guard: holds a post (its spawn point). When the player enters its zone
 * (a radius around the post, from its aggro range) it engages: closes in and
 * swings, each swing a cone telegraph then a strike, then a short recovery.
 * It never strays more than a little beyond its zone; when the player has
 * been outside the zone for half a second it walks back to the post and
 * faces its original direction.
 */
import { setAnim, type Entity } from "../../entity";
import type { Game } from "../../game";
import type { Archetype } from "../registry";
import { centerY, endTell, halt, startTell, strike, tellReady } from "../helpers";
import { approach, attackEvent, facePlayer, mainTell, playerCY, recover, recovering } from "../kit";
import { walker } from "./walker";
import { guardRange } from "../looks";
import { guardSees, looksOut, remember, watch } from "../sight";

export const guardZone = (e: Entity) => guardRange(e.ai.aggro);

function playerInZone(e: Entity, g: Game, extra: number): boolean {
  const p = g.player;
  if (!p.alive) return false;
  const dx = p.x - e.ai.postX;
  const dy = g.side ? p.y - e.ai.postY : p.y - e.ai.postY;
  return Math.hypot(dx, g.side ? dy * 0.7 : dy) <= guardZone(e) + extra;
}

export const guard: Archetype = {
  init(e, g) {
    walker.init(e, g);
    e.ai.postX = e.x;
    e.ai.postY = e.y;
    e.ai.postFacing = e.facing;
    e.ai.outT = 0;
  },
  update(e, g) {
    e.ai.cd -= g.dt;
    if (!looksOut(e, g)) return post(e, g, true);
    const before = e.ai.st;
    post(e, g, guardSees(e, g, guardZone(e)));
    remember(e, before);
    watch(e, g, guardZone(e));
  },
};

function post(e: Entity, g: Game, aware: boolean): void {
  if (recovering(e, g)) return;
  const reach = 1.4 + e.w * 0.5;
  if (e.ai.st === "tell") {
    halt(e, g);
    const tg = mainTell(e);
    if (!tg) return void (e.ai.st = "idle");
    tg.x = e.x;
    tg.y = centerY(g, e);
    if (!tellReady(tg)) return;
    endTell(e, tg, 0.15);
    strike(e, g, "cone", tg.x, tg.y, tg.r, tg.w, tg.dir, e.dmg);
    attackEvent(e, g, "swing", tg.dir);
    setAnim(e, "attack");
    e.ai.cd = e.ai.cooldown * 0.8;
    return recover(e, g, 0.5);
  }
  const inZone = aware && playerInZone(e, g, e.ai.st === "engage" ? 1 : 0) && (e.ai.see || e.ai.st === "engage");
  if (inZone) {
    e.ai.st = "engage";
    e.ai.outT = 0;
  } else if (e.ai.st === "engage") {
    e.ai.outT += g.dt;
    if (e.ai.outT > 0.5) e.ai.st = "return";
  }
  if (e.ai.st === "engage") {
    facePlayer(e);
    if (e.ai.pdist <= reach && e.ai.cd <= 0) {
      e.ai.st = "tell";
      halt(e, g);
      const dir = g.side ? (e.facing >= 0 ? 0 : Math.PI) : Math.atan2(e.ai.pdy, e.ai.pdx);
      startTell(e, g, "swing", "cone", e.x, centerY(g, e), reach + 0.2, 0.9, dir, e.tellTime);
      return;
    }
    const leash = Math.hypot(e.x - e.ai.postX, g.side ? 0 : e.y - e.ai.postY) > guardZone(e) + 1;
    if (e.ai.pdist > reach * 0.8 && !leash) approach(e, g, g.player.x, playerCY(g), e.ai.speed * 0.9, false);
    else {
      halt(e, g);
      setAnim(e, "idle");
    }
    return;
  }
  // At or returning to the post.
  const dx = e.ai.postX - e.x;
  const dy = e.ai.postY - e.y;
  if (Math.hypot(dx, g.side && e.gravity ? 0 : dy) > 0.3) {
    e.ai.st = "return";
    approach(e, g, e.ai.postX, g.side ? e.ai.postY - e.h / 2 : e.ai.postY, e.ai.speed * 0.7, true);
    return;
  }
  e.ai.st = "idle";
  halt(e, g);
  if (!e.sight) e.facing = e.ai.postFacing;
  setAnim(e, "idle");
}
