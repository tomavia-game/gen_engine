/**
 * charge: a line telegraph from the boss toward the player (horizontal in side
 * view) that tracks for half the tell, then a fast dash along it. Hitting a
 * wall shakes the screen and leaves the boss stunned and open.
 */
import { setAnim } from "../../entity";
import type { BossPatternModule } from "../registry";
import { aimAtPlayer, centerY, endTell, halt, sense, tellReady } from "../../ai/helpers";
import { bodyStrike, bossTellStart, chargeBand, restContact } from "../helpers";
import { HIT_L, HIT_R, HIT_D, HIT_U } from "../../world/collide";

function lineDir(b: Parameters<BossPatternModule["start"]>[0], g: Parameters<BossPatternModule["start"]>[2]): number {
  if (g.side) return (b.ai.pdx ?? 0) >= 0 ? 0 : Math.PI;
  return aimAtPlayer(b);
}

function lineLen(b: Parameters<BossPatternModule["start"]>[0], g: Parameters<BossPatternModule["start"]>[2], dir: number): number {
  return Math.max(2, g.grid.castDist(b.x, centerY(g, b), dir, 16, b.mask) - b.w * 0.5);
}

export const charge: BossPatternModule = {
  // The body is the attack: the dash along the line telegraph.
  body: true,
  start(b, atk, g) {
    sense(b, g);
    const dir = lineDir(b, g);
    const len = lineLen(b, g, dir);
    b.boss!.pat = { dir, len, st: "tell", dist: 0, t: 0 };
    const band = chargeBand(g, b, centerY(g, b));
    bossTellStart(g, b, atk, "line", b.x, band.y, len, band.w, dir);
    halt(b, g);
  },
  update(b, atk, g) {
    const p = b.boss!.pat;
    const dt = g.dt;
    if (p.st === "tell") {
      halt(b, g);
      const tg = b.telegraphs[0];
      if (!tg) return true;
      if (tg.t < 0.5) {
        p.dir = lineDir(b, g);
        p.len = lineLen(b, g, p.dir);
      }
      tg.x = b.x;
      tg.y = chargeBand(g, b, centerY(g, b)).y;
      tg.dir = p.dir;
      tg.r = p.len;
      b.facing = Math.cos(p.dir) >= 0 ? 1 : -1;
      if (!tellReady(tg)) return false;
      endTell(b, tg, 3);
      p.st = "dash";
      bodyStrike(g, b, atk);
      setAnim(b, "dash");
      return false;
    }
    if (p.st === "dash") {
      const speed = (13 + 2 * (atk.speed - 3)) * (b.boss!.enraged ? 1.15 : 1);
      b.vx = Math.cos(p.dir) * speed;
      if (!g.side || !b.gravity) b.vy = Math.sin(p.dir) * speed;
      p.dist += speed * dt;
      const wall = g.side ? b.hits & (HIT_L | HIT_R) : b.hits & (HIT_L | HIT_R | HIT_U | HIT_D);
      if (wall && p.dist > 0.3) {
        g.shake(0.35);
        g.emit({ t: "move_fx", fx: "land", id: b.id, x: b.x, y: b.y });
        p.st = "stun";
        p.t = 0.7;
        b.dmg = restContact(b);
        halt(b, g);
        setAnim(b, "stun");
        return false;
      }
      if (p.dist >= p.len + 1) {
        p.st = "slow";
        p.t = 0.25;
        b.dmg = restContact(b);
      }
      return false;
    }
    p.t -= dt;
    b.vx *= 0.8;
    if (!g.side || !b.gravity) b.vy *= 0.8;
    return p.t <= 0;
  },
  end(b) {
    b.dmg = restContact(b);
  },
};
