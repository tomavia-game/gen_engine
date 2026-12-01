/**
 * aimed_burst: a line telegraph from the boss to the player that tracks for
 * 70% of the tell, then locks; a quick volley (3 to 5 shots by power) goes
 * down the locked line, so a sidestep late in the tell dodges all of it.
 * Power 4+ re-aims for a second, separately telegraphed volley.
 */
import type { BossPatternModule } from "../registry";
import { aimAtPlayer, halt, sense, tellReady } from "../../ai/helpers";
import { mainTell } from "../../ai/kit";
import { MASK } from "../../world/grid";
import { atkShotSpeed, bcy, bossShot, endAll, tellMany } from "../kit";
import type { Entity } from "../../entity";
import type { Game } from "../../game";
import type { BossAttack } from "@gen/spec";

const lineLen = (b: Entity, g: Game, dir: number) => g.grid.castDist(b.x, bcy(g, b), dir, 24, MASK.projectile);

function tell(b: Entity, g: Game, atk: BossAttack, mul: number): void {
  sense(b, g);
  const aim = aimAtPlayer(b);
  b.boss!.pat.aim = aim;
  tellMany(g, b, atk, [["line", b.x, bcy(g, b), lineLen(b, g, aim), 0.6, aim]], mul);
}

export const aimed_burst: BossPatternModule = {
  start(b, atk, g) {
    halt(b, g);
    b.boss!.pat = { aim: 0, n: 0, shots: 3 + Math.floor(atk.power / 2), vol: atk.power >= 4 ? 2 : 1, v: 0, fireT: 0, wait: 0, firing: false };
    tell(b, g, atk, 1);
  },
  update(b, atk, g) {
    const p = b.boss!.pat;
    halt(b, g);
    const tg = mainTell(b);
    if (tg) {
      if (tg.t < (g.side ? 0.5 : 0.7)) p.aim = aimAtPlayer(b);
      tg.x = b.x;
      tg.y = bcy(g, b);
      tg.dir = p.aim;
      tg.r = lineLen(b, g, p.aim);
      b.facing = Math.cos(p.aim) >= 0 ? 1 : -1;
      if (!tellReady(tg)) return false;
      endAll(b, 0.07 * p.shots + 0.2);
      p.firing = true;
      p.n = 0;
      p.fireT = 0;
    }
    if (p.firing) {
      p.fireT -= g.dt;
      if (p.fireT <= 0) {
        bossShot(b, g, atk, p.aim, { speed: atkShotSpeed(g, atk, 7, 0.8), range: 24, r: 0.22 });
        p.n++;
        p.fireT = 0.06;
        b.anim = "attack";
      }
      if (p.n >= p.shots) {
        p.firing = false;
        p.v++;
        p.wait = 0.35;
        if (p.v >= p.vol) return true;
      }
      return false;
    }
    p.wait -= g.dt;
    if (p.wait <= 0) tell(b, g, atk, 0.7);
    return false;
  },
};
