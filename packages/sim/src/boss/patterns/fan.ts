/**
 * fan: a cone telegraph that tracks the player for 60% of the tell, then a fan
 * of projectiles across the cone. Power 4+ fires a second, separately
 * telegraphed volley.
 */
import { deg } from "../../math";
import type { BossPatternModule } from "../registry";
import { aimAtPlayer, centerY, endTell, enemyShot, halt, sense, tellReady } from "../../ai/helpers";
import { atkDamage, bossTellStart } from "../helpers";

const SPREAD = deg(60);

export const fan: BossPatternModule = {
  start(b, atk, g) {
    sense(b, g);
    b.boss!.pat = { vol: atk.power >= 4 ? 2 : 1, n: 0, aim: aimAtPlayer(b), wait: 0 };
    bossTellStart(g, b, atk, "cone", b.x, centerY(g, b), 7, SPREAD / 2, b.boss!.pat.aim);
    halt(b, g);
  },
  update(b, atk, g) {
    const p = b.boss!.pat;
    halt(b, g);
    const tg = b.telegraphs[0];
    if (tg) {
      if (tg.t < 0.6) p.aim = aimAtPlayer(b);
      tg.x = b.x;
      tg.y = centerY(g, b);
      tg.dir = p.aim;
      b.facing = Math.cos(p.aim) >= 0 ? 1 : -1;
      if (!tellReady(tg)) return false;
      endTell(b, tg, 0.2);
      const n = 5 + (atk.power >= 3 ? 2 : 0);
      const dmg = atkDamage(g, b, atk);
      for (let k = 0; k < n; k++) {
        enemyShot(b, g, p.aim + SPREAD * (k / (n - 1) - 0.5), { dmg, element: atk.element, range: 16, r: 0.24 });
      }
      p.n++;
      p.wait = 0.35;
      b.anim = "attack";
      return p.n >= p.vol;
    }
    p.wait -= g.dt;
    if (p.wait <= 0) bossTellStart(g, b, atk, "cone", b.x, centerY(g, b), 7, SPREAD / 2, p.aim, 0.6);
    return false;
  },
};
