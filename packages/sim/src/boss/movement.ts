/** Boss movement between attacks, keyed by BOSS_MOVEMENT id. Each sets vx / vy. */
import type { Entity } from "../entity";
import { setAnim } from "../entity";
import type { Game } from "../game";
import { centerY, halt, steer, walkSide } from "../ai/helpers";
import { FAIR } from "@gen/spec";
import { bossDef, bossSpeed, harmBand } from "./helpers";
import { sweepR } from "./patterns/sweep_melee";
import { burstR } from "./patterns/shield_phase";
import { HIT_L, HIT_R } from "../world/collide";

export type BossMove = (b: Entity, g: Game) => void;

/** Move toward a point: walking for grounded side-view bosses, steering otherwise. */
function goTo(b: Entity, g: Game, x: number, y: number, speed: number, stopAt = 0.3): void {
  const dx = x - b.x;
  const dy = y - centerY(g, b);
  if (Math.hypot(dx, g.side && b.gravity ? 0 : dy) < stopAt) {
    halt(b, g);
    setAnim(b, "idle");
    return;
  }
  if (g.side && b.gravity) walkSide(b, g, Math.sign(dx), speed);
  else steer(b, g, x, y, speed);
  setAnim(b, "move");
}

function arena(b: Entity, g: Game) {
  return b.boss!.arena ?? { x: 0, y: 0, w: g.area.w, h: g.area.h };
}

/**
 * Side view, a tall grounded boss (the `harmBand` floor applies) with a body-centred strike (sweep_melee,
 * shield_phase) in any phase: how far across the floor from the player it stops when the player is cornered
 * (see `cornered`), so a standing player is out of that strike's reach by FAIR.sideStalkClear. 0 for every
 * other boss (it keeps its usual distance).
 */
export function stalkClear(b: Entity, g: Game): number {
  if (harmBand(g, b) === Infinity) return 0;
  let r = 0;
  for (const ph of bossDef(g, b).phases) {
    for (const a of ph.attacks) {
      if (a.pattern === "sweep_melee") r = Math.max(r, sweepR(b));
      else if (a.pattern === "shield_phase") r = Math.max(r, burstR(b));
    }
  }
  if (r === 0) return 0;
  const p = g.player;
  // strike() reaches a player whose centre is within r plus this of the boss's centre.
  const reach = r + Math.max(p.w, p.h) * 0.4 + FAIR.sideStalkClear;
  const dy = b.h / 2 - p.h / 2;
  return Math.sqrt(Math.max(0, reach * reach - dy * dy));
}

/**
 * `clear` when the player has less room behind them (away from the boss, to the arena's wall) than that: a
 * cornered player could not step out of the strike's reach in its warning. 0 otherwise, so a player in the
 * open is walked up to as before and must step back, and the boss is never harmless to one who stands still.
 */
function cornered(b: Entity, g: Game, clear: number): number {
  if (clear <= 0) return 0;
  const a = arena(b, g);
  const p = g.player;
  const room = b.ai.pdx >= 0 ? a.x + a.w - p.x : p.x - a.x;
  return room < clear ? clear : 0;
}

export const BOSS_MOVES: Record<string, BossMove> = {
  stalk(b, g) {
    const p = g.player;
    const d = Math.hypot(b.ai.pdx, b.ai.pdy);
    const clear = cornered(b, g, stalkClear(b, g));
    if (clear > 0 ? Math.abs(b.ai.pdx) < Math.max(clear, 2.5 + b.w * 0.5) : d < 2.5 + b.w * 0.5) {
      halt(b, g);
      b.facing = b.ai.pdx >= 0 ? 1 : -1;
      setAnim(b, "idle");
      return;
    }
    goTo(b, g, p.x, g.side ? p.y - p.h / 2 : p.y, bossSpeed(b) * 0.6);
  },
  hover(b, g) {
    const p = g.player;
    const side = b.x < p.x ? -1 : 1;
    const bob = Math.sin(b.t * 1.7) * 0.5;
    if (g.side) goTo(b, g, p.x + side * 5, p.y - 3.5 + bob, bossSpeed(b) * 0.7, 0.4);
    else {
      const a = Math.atan2(b.y - p.y, b.x - p.x);
      goTo(b, g, p.x + Math.cos(a) * 5, p.y + Math.sin(a) * 5 + bob, bossSpeed(b) * 0.7, 0.4);
    }
    b.facing = b.ai.pdx >= 0 ? 1 : -1;
  },
  stationary(b, g) {
    halt(b, g);
    b.facing = b.ai.pdx >= 0 ? 1 : -1;
    setAnim(b, "idle");
  },
  orbit(b, g) {
    const a = arena(b, g);
    const cx = a.x + a.w / 2;
    const cy = a.y + a.h / 2;
    const r = Math.max(2, Math.min(a.w, a.h) * 0.3);
    b.ai.orbA = (b.ai.orbA ?? Math.atan2(centerY(g, b) - cy, b.x - cx)) + (bossSpeed(b) * 0.6 * g.dt) / r;
    goTo(b, g, cx + Math.cos(b.ai.orbA) * r, cy + Math.sin(b.ai.orbA) * r * (g.side ? 0.5 : 1), bossSpeed(b) * 0.8, 0.1);
  },
  flee(b, g) {
    const d = Math.hypot(b.ai.pdx, b.ai.pdy);
    if (d > 7) {
      halt(b, g);
      setAnim(b, "idle");
    } else {
      const m = d || 1;
      goTo(b, g, b.x - (b.ai.pdx / m) * 3, centerY(g, b) - (g.side ? 0 : (b.ai.pdy / m) * 3), bossSpeed(b) * 0.8);
    }
    b.facing = b.ai.pdx >= 0 ? 1 : -1;
  },
  patrol(b, g) {
    const a = arena(b, g);
    const pts = g.side
      ? [[a.x + a.w * 0.25, centerY(g, b)], [a.x + a.w * 0.75, centerY(g, b)]]
      : [[a.x + a.w * 0.25, a.y + a.h * 0.3], [a.x + a.w * 0.75, a.y + a.h * 0.3], [a.x + a.w * 0.75, a.y + a.h * 0.7], [a.x + a.w * 0.25, a.y + a.h * 0.7]];
    const i = (b.ai.patI ?? 0) % pts.length;
    const [tx, ty] = pts[i]!;
    if (Math.hypot(tx! - b.x, g.side ? 0 : ty! - centerY(g, b)) < 0.5 || (g.side && b.hits & (HIT_L | HIT_R))) b.ai.patI = i + 1;
    goTo(b, g, tx!, ty!, bossSpeed(b) * 0.7, 0.2);
  },
};
