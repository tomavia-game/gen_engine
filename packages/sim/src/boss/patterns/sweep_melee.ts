/**
 * sweep_melee: a wide cone telegraph around the boss (220 degrees, tracking
 * the player for 60% of the tell), then a cleave across it. Only the narrow
 * wedge behind the boss and the space beyond its reach are safe. Power 4+
 * follows with a back-swing across the other side, separately telegraphed.
 */
import { setAnim } from "../../entity";
import type { BossPatternModule } from "../registry";
import { aimAtPlayer, halt, sense, strike, tellReady } from "../../ai/helpers";
import { mainTell } from "../../ai/kit";
import { atkDamage } from "../helpers";
import { bcy, endAll, tellMany } from "../kit";
import type { Entity } from "../../entity";
import type { Game } from "../../game";
import type { BossAttack } from "@gen/spec";

export const SWEEP_HALF = 1.9;
export const sweepR = (b: Entity) => b.w * 0.5 + 2.0;

function aim(b: Entity, g: Game): number {
  sense(b, g);
  return g.side ? ((b.ai.pdx ?? 0) >= 0 ? 0 : Math.PI) : aimAtPlayer(b);
}

function tell(b: Entity, g: Game, atk: BossAttack, dir: number, mul: number): void {
  b.boss!.pat.aim = dir;
  tellMany(g, b, atk, [["cone", b.x, bcy(g, b), sweepR(b), SWEEP_HALF, dir]], mul);
  setAnim(b, "tell");
}

export const sweep_melee: BossPatternModule = {
  start(b, atk, g) {
    halt(b, g);
    b.boss!.pat = { aim: 0, n: 0, vol: atk.power >= 4 ? 2 : 1, wait: 0, track: true };
    tell(b, g, atk, aim(b, g), 1);
  },
  update(b, atk, g) {
    const p = b.boss!.pat;
    halt(b, g);
    const tg = mainTell(b);
    if (tg) {
      if (p.track && tg.t < 0.6) p.aim = aim(b, g);
      tg.x = b.x;
      tg.y = bcy(g, b);
      tg.dir = p.aim;
      b.facing = Math.cos(p.aim) >= 0 ? 1 : -1;
      if (!tellReady(tg)) return false;
      endAll(b, 0.15);
      strike(b, g, "cone", b.x, bcy(g, b), sweepR(b), SWEEP_HALF, p.aim, atkDamage(g, b, atk));
      g.emit({ t: "attack", id: b.id, weapon: b.ref, kind: "sweep", x: b.x, y: bcy(g, b), dir: p.aim, combo: p.n });
      setAnim(b, "attack");
      p.n++;
      p.wait = 0.3;
      return p.n >= p.vol;
    }
    p.wait -= g.dt;
    if (p.wait <= 0) {
      p.track = false;
      tell(b, g, atk, p.aim + Math.PI, 0.75);
    }
    return false;
  },
};
