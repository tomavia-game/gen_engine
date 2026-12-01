/**
 * slam: the boss rises (z, and a crouch-and-lift anim) while telegraphs show
 * the impact circle under it and where the shockwaves will run, then slams.
 * Side view: the impact plus a low shockwave along the floor each way to the
 * arena walls (jump it or dash through). Top view: the impact plus an
 * expanding ring of pellets (dash through it, or slip through once it thins).
 * Power 4+: a second, separately telegraphed slam.
 */
import { setAnim } from "../../entity";
import type { BossPatternModule } from "../registry";
import { halt, strike, tellReady } from "../../ai/helpers";
import { floorWaves, ringWave } from "../../ai/waves";
import { mainTell } from "../../ai/kit";
import { atkDamage } from "../helpers";
import { arenaOf, atkShotSpeed, bcy, bossFloor, endAll, tellMany } from "../kit";
import type { Entity } from "../../entity";
import type { Game } from "../../game";
import type { BossAttack } from "@gen/spec";

const impactR = (b: Entity) => b.w * 0.5 + 1.2;

function ringRange(b: Entity, g: Game): number {
  const a = arenaOf(b, g);
  return Math.min(10, Math.hypot(a.w, a.h) * 0.5);
}

function tell(b: Entity, g: Game, atk: BossAttack, mul: number): void {
  const a = arenaOf(b, g);
  if (g.side) {
    const f = bossFloor(b, g);
    tellMany(g, b, atk, [
      ["circle", b.x, f - 0.8, impactR(b), 0, 0],
      ["line", b.x, f - 0.4, Math.max(0.5, a.x + a.w - b.x), 0.8, 0],
      ["line", b.x, f - 0.4, Math.max(0.5, b.x - a.x), 0.8, Math.PI],
    ], mul);
  } else {
    const R = ringRange(b, g);
    const r0 = impactR(b);
    tellMany(g, b, atk, [
      ["circle", b.x, b.y, r0, 0, 0],
      ["ring", b.x, b.y, (r0 + R) / 2, R - r0, 0],
    ], mul);
  }
}

export const slam: BossPatternModule = {
  start(b, atk, g) {
    halt(b, g);
    b.boss!.pat = { n: 0, vol: atk.power >= 4 ? 2 : 1, wait: 0 };
    tell(b, g, atk, 1);
    setAnim(b, "tell");
  },
  update(b, atk, g) {
    const p = b.boss!.pat;
    halt(b, g);
    const tg = mainTell(b);
    if (tg) {
      b.z = 1.2 * Math.min(1, tg.t * 1.4) * (tg.t < 0.85 ? 1 : (1 - tg.t) / 0.15);
      if (!tellReady(tg)) return false;
      b.z = 0;
      endAll(b, 0.2);
      const dmg = atkDamage(g, b, atk);
      const keep = b.shotSpeed;
      b.shotSpeed = atkShotSpeed(g, atk, 6, 0.8);
      if (g.side) {
        const f = bossFloor(b, g);
        strike(b, g, "circle", b.x, f - 0.8, impactR(b), 0, 0, dmg);
        const a = arenaOf(b, g);
        floorWaves(b, g, b.x, f, [-1, 1], { dmg, element: atk.element, speed: b.shotSpeed, range: a.w });
      } else {
        strike(b, g, "circle", b.x, bcy(g, b), impactR(b), 0, 0, dmg);
        ringWave(b, g, b.x, b.y, 22 + 2 * atk.power, g.rand() * Math.PI, { dmg, element: atk.element, speed: Math.min(b.shotSpeed, 7), range: ringRange(b, g) });
      }
      b.shotSpeed = keep;
      g.shake(0.4);
      g.emit({ t: "move_fx", fx: "ground_pound", id: b.id, x: b.x, y: b.y });
      setAnim(b, "attack");
      p.n++;
      p.wait = 0.45;
      return p.n >= p.vol;
    }
    p.wait -= g.dt;
    if (p.wait <= 0) tell(b, g, atk, 0.75);
    return false;
  },
  end(b) {
    b.z = 0;
  },
};
