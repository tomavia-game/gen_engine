/**
 * ring: radial bursts of pellets from the boss, each preceded by a ring
 * telegraph around it. Every burst has two opposite gaps at least
 * FAIR.minGapBodies player-widths wide (measured close to the boss, so they
 * only widen further out); each successive ring is rotated and its gaps move.
 * Two rings, three at power 4+.
 */
import type { BossPatternModule } from "../registry";
import { halt, tellReady } from "../../ai/helpers";
import { ringWave } from "../../ai/waves";
import { mainTell } from "../../ai/kit";
import { angDiff } from "../../math";
import { atkDamage } from "../helpers";
import { arenaOf, atkShotSpeed, bcy, endAll, playerW, tellMany } from "../kit";
import type { Entity } from "../../entity";
import type { Game } from "../../game";
import { FAIR, type BossAttack } from "@gen/spec";

export const RING_PELLET_R = 0.25;

/** Radius at which the gap width is guaranteed. */
export const gapRadius = (b: Entity) => b.w * 0.5 + 2.5;

/** Angular width of each gap. */
export function gapAngle(g: Game, b: Entity): number {
  return (FAIR.minGapBodies * playerW(g) + 2 * RING_PELLET_R) / gapRadius(b);
}

function tell(b: Entity, g: Game, atk: BossAttack, mul: number): void {
  tellMany(g, b, atk, [["ring", b.x, bcy(g, b), b.w * 0.5 + 0.9, 0.5, 0]], mul);
}

export const ring: BossPatternModule = {
  start(b, atk, g) {
    halt(b, g);
    b.boss!.pat = { n: 0, vol: atk.power >= 4 ? 3 : 2, off: g.rand() * Math.PI * 2, gap: g.rand() * Math.PI * 2, wait: 0 };
    tell(b, g, atk, 1);
  },
  update(b, atk, g) {
    const p = b.boss!.pat;
    halt(b, g);
    const tg = mainTell(b);
    if (tg) {
      if (!tellReady(tg)) return false;
      endAll(b, 0.2);
      const n = 16 + 2 * atk.power;
      const half = gapAngle(g, b) / 2;
      const gap = p.gap as number;
      const a = arenaOf(b, g);
      const speed = atkShotSpeed(g, atk, 4.5, 0.7);
      const range = Math.hypot(a.w, a.h);
      const dmg = atkDamage(g, b, atk);
      const skip = (ang: number) => Math.abs(angDiff(ang, gap)) < half || Math.abs(angDiff(ang, gap + Math.PI)) < half;
      const keep = b.shotSpeed;
      b.shotSpeed = speed;
      ringWave(b, g, b.x, bcy(g, b), n, p.off, { dmg, element: atk.element, speed, range, r: RING_PELLET_R, variant: b.ref }, skip);
      b.shotSpeed = keep;
      b.anim = "attack";
      p.n++;
      p.off += Math.PI / n;
      p.gap += 0.7 + g.rand() * 0.6;
      p.wait = 0.4;
      return p.n >= p.vol;
    }
    p.wait -= g.dt;
    if (p.wait <= 0) tell(b, g, atk, 0.75);
    return false;
  },
};
