/**
 * spiral: two to four rotating streams of pellets for a few seconds. The
 * tell shows a line along each arm's starting direction; the arms then turn
 * steadily (direction picked at random) while firing, so the safe lanes
 * between arms rotate at a readable rate.
 */
import type { BossPatternModule } from "../registry";
import { halt, tellReady } from "../../ai/helpers";
import { mainTell } from "../../ai/kit";
import { arenaOf, atkShotSpeed, bcy, bossShot, endAll, tellMany } from "../kit";
import type { Entity } from "../../entity";
import type { Game } from "../../game";

export const spiralArms = (power: number) => 2 + (power >= 3 ? 1 : 0) + (power >= 5 ? 1 : 0);

function armAngle(b: Entity, k: number): number {
  const p = b.boss!.pat;
  return p.a0 + p.spin * p.t + (k * Math.PI * 2) / p.arms;
}

export const spiral: BossPatternModule = {
  start(b, atk, g) {
    halt(b, g);
    const arms = spiralArms(atk.power);
    b.boss!.pat = {
      arms, a0: g.rand() * Math.PI * 2, spin: (g.rand() < 0.5 ? -1 : 1) * (0.9 + 0.1 * atk.speed), t: 0, dur: 2.2 + 0.2 * atk.power, fireT: 0, firing: false,
    };
    const list: Array<["line", number, number, number, number, number]> = [];
    for (let k = 0; k < arms; k++) list.push(["line", b.x, bcy(g, b), 5, 0.5, armAngle(b, k)]);
    tellMany(g, b, atk, list);
  },
  update(b, atk, g) {
    const p = b.boss!.pat;
    halt(b, g);
    if (!p.firing) {
      const tg = mainTell(b);
      if (tg && !tellReady(tg)) return false;
      endAll(b, p.dur + 0.3);
      p.firing = true;
      b.anim = "cast";
    }
    p.t += g.dt;
    p.fireT -= g.dt;
    if (p.fireT <= 0) {
      p.fireT += 0.16;
      const a = arenaOf(b, g);
      const speed = atkShotSpeed(g, atk, 4, 0.6);
      for (let k = 0; k < p.arms; k++) {
        const ang = armAngle(b, k);
        bossShot(b, g, atk, ang, { x: b.x + Math.cos(ang) * b.w * 0.4, y: bcy(g, b) + Math.sin(ang) * b.w * 0.4, speed, range: Math.hypot(a.w, a.h), r: 0.22 });
      }
    }
    return p.t >= p.dur;
  },
};
