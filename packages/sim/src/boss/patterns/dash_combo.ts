/**
 * dash_combo: two to four short dashes in quick succession (by power). Each
 * has its own brief line telegraph (75% of the attack's tell, never below
 * FAIR.minTell) that tracks the player for its first 30%, then a dash of a
 * few tiles along it with heavier contact damage. Grounded side-view bosses
 * dash horizontally; walls cut a dash short.
 */
import { setAnim } from "../../entity";
import type { BossPatternModule } from "../registry";
import { aimAtPlayer, halt, holdArmed, sense, tellReady } from "../../ai/helpers";
import { mainTell } from "../../ai/kit";
import { HIT_D, HIT_L, HIT_R, HIT_U } from "../../world/collide";
import { bodyStrike, chargeBand, dashLine, restContact } from "../helpers";
import { bcy, endAll, tellMany } from "../kit";
import type { Entity } from "../../entity";
import type { Game } from "../../game";
import type { BossAttack } from "@gen/spec";

export const dashCount = (power: number) => 2 + Math.floor((Math.max(1, power) - 1) / 2);

function dir(b: Entity, g: Game): number {
  sense(b, g);
  return g.side && b.gravity ? ((b.ai.pdx ?? 0) >= 0 ? 0 : Math.PI) : aimAtPlayer(b);
}

function len(b: Entity, g: Game, atk: BossAttack, d: number): number {
  const want = 4.5 + 0.3 * atk.speed;
  return Math.max(1, Math.min(want, g.grid.castDist(b.x, bcy(g, b), d, want + b.w, b.mask) - b.w * 0.5));
}

function tell(b: Entity, g: Game, atk: BossAttack): void {
  const p = b.boss!.pat;
  p.dir = dir(b, g);
  p.len = len(b, g, atk, p.dir);
  // The centre travels p.len; the old line ran from the centre to the front's reach (dashLine adds the rear).
  const ln = dashLine(g, b, p.dir, bcy(g, b), p.len, p.len + b.w * 0.5, chargeBand(g, b, bcy(g, b)).w);
  tellMany(g, b, atk, [["line", ln.x, ln.y, ln.r, ln.w, p.dir]], 0.75);
  setAnim(b, "tell");
}

export const dash_combo: BossPatternModule = {
  // The body is the attack: each dash along its own line telegraph.
  body: true,
  start(b, atk, g) {
    halt(b, g);
    b.boss!.pat = { st: "tell", n: 0, count: dashCount(atk.power), dir: 0, len: 0, dist: 0, wait: 0 };
    tell(b, g, atk);
  },
  update(b, atk, g) {
    const p = b.boss!.pat;
    if (p.st === "tell") {
      halt(b, g);
      const tg = mainTell(b);
      if (!tg) return true;
      if (tg.t < 0.3) {
        p.dir = dir(b, g);
        p.len = len(b, g, atk, p.dir);
      }
      const ln = dashLine(g, b, p.dir, bcy(g, b), p.len, p.len + b.w * 0.5, tg.w);
      tg.x = ln.x;
      tg.y = ln.y;
      tg.dir = p.dir;
      tg.r = ln.r;
      tg.w = ln.w;
      b.facing = Math.cos(p.dir) >= 0 ? 1 : -1;
      if (!tellReady(tg)) return false;
      endAll(b, 0.2);
      p.st = "dash";
      p.dist = 0;
      bodyStrike(g, b, atk);
      setAnim(b, "dash");
      g.emit({ t: "attack", id: b.id, weapon: b.ref, kind: "dash", x: b.x, y: bcy(g, b), dir: p.dir, combo: p.n });
      return false;
    }
    if (p.st === "dash") {
      holdArmed(b, 0.1);
      const speed = 13 + 1.2 * atk.speed;
      b.vx = Math.cos(p.dir) * speed;
      if (!g.side || !b.gravity) b.vy = Math.sin(p.dir) * speed;
      p.dist += speed * g.dt * b.speedMul;
      const wall = g.side && b.gravity ? b.hits & (HIT_L | HIT_R) : b.hits & (HIT_L | HIT_R | HIT_U | HIT_D);
      if (p.dist >= p.len || (wall && p.dist > 0.3)) {
        halt(b, g);
        b.dmg = restContact(g, b);
        p.n++;
        if (p.n >= p.count) return true;
        p.st = "pause";
        p.wait = 0.2;
      }
      return false;
    }
    halt(b, g);
    p.wait -= g.dt;
    if (p.wait <= 0) {
      p.st = "tell";
      tell(b, g, atk);
    }
    return false;
  },
  end(b, _atk, g) {
    if (b.boss) b.dmg = restContact(g, b);
  },
};
