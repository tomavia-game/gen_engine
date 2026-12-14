/**
 * fan: a cone telegraph that tracks the player for 60% of the tell, then a fan
 * of projectiles across the cone. Power 4+ fires a second, separately
 * telegraphed volley.
 *
 * Side view, against a player with neither a dash nor a double jump: the fan
 * leaves one gap (FAIR.sideFanGap) where its shots cross the spot the player
 * stood on when the aim locked, centred on where a full jump from there puts
 * the body, so a jump timed to the volley goes through it. Standing still is
 * still hit. With a dash or a double jump the fan is exactly as before.
 */
import { FAIR, type BossAttack } from "@gen/spec";
import { deg } from "../../math";
import type { Entity } from "../../entity";
import type { Game } from "../../game";
import type { BossPatternModule } from "../registry";
import { aimAtPlayer, centerY, endTell, enemyShot, halt, sense, tellReady } from "../../ai/helpers";
import { floorBelow } from "../../ai/kit";
import { atkDamage, bossTellStart } from "../helpers";
import { playerH } from "../kit";

const SPREAD = deg(60);
const SHOT_R = 0.24;

/** Does this fan leave a jump gap (side view, no dash, no double jump)? */
export const fanGap = (g: Game) => g.side && !g.has("dash") && !g.has("double_jump");

/** Remember where the player stands while the aim follows them: the gap is placed there. */
function lockSpot(b: Entity, g: Game): void {
  if (!fanGap(g)) return;
  const p = g.player;
  const f = p.grounded ? p.y : floorBelow(g, p.x, p.y - 0.1, 40);
  b.boss!.pat.gx = p.x;
  b.boss!.pat.gy = Number.isNaN(f) ? p.y : f;
}

/** Would a shot at angle `a` from the boss cross the gap? Its centre height where it passes the locked spot. */
function inGap(b: Entity, g: Game, a: number): boolean {
  const pat = b.boss!.pat;
  // Where enemyShot starts a shot.
  const sx = b.x + Math.cos(a) * b.w * 0.4;
  const sy = centerY(g, b) + Math.sin(a) * b.h * 0.3;
  const dx = pat.gx - sx;
  if (Math.cos(a) * dx <= 0) return false;
  const y = sy + Math.tan(a) * dx;
  const mid = pat.gy - g.env.jumpHeight - playerH(g) / 2;
  return Math.abs(y - mid) < (playerH(g) + FAIR.sideFanGap) / 2 + SHOT_R;
}

function volley(b: Entity, atk: BossAttack, g: Game): void {
  const p = b.boss!.pat;
  const n = 5 + (atk.power >= 3 ? 2 : 0);
  const dmg = atkDamage(g, b, atk);
  const gap = fanGap(g) && p.gx !== undefined;
  for (let k = 0; k < n; k++) {
    const a = p.aim + SPREAD * (k / (n - 1) - 0.5);
    if (gap && inGap(b, g, a)) continue;
    enemyShot(b, g, a, { dmg, element: atk.element, range: 16, r: SHOT_R });
  }
}

export const fan: BossPatternModule = {
  start(b, atk, g) {
    sense(b, g);
    b.boss!.pat = { vol: atk.power >= 4 ? 2 : 1, n: 0, aim: aimAtPlayer(b), wait: 0 };
    lockSpot(b, g);
    bossTellStart(g, b, atk, "cone", b.x, centerY(g, b), 7, SPREAD / 2, b.boss!.pat.aim);
    halt(b, g);
  },
  update(b, atk, g) {
    const p = b.boss!.pat;
    halt(b, g);
    const tg = b.telegraphs[0];
    if (tg) {
      if (tg.t < 0.6) {
        p.aim = aimAtPlayer(b);
        lockSpot(b, g);
      }
      tg.x = b.x;
      tg.y = centerY(g, b);
      tg.dir = p.aim;
      b.facing = Math.cos(p.aim) >= 0 ? 1 : -1;
      if (!tellReady(tg)) return false;
      endTell(b, tg, 0.2);
      volley(b, atk, g);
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
