/**
 * wall: a wall of pellets enters from the arena edge farthest from the
 * player and crosses the whole arena, with one gap. Line telegraphs along the
 * starting edge show the solid parts, so the gap is visible before it moves.
 *
 * Top view: the gap is at least FAIR.minGapBodies player-widths (plus the
 * pellet radii) wide; each further wall moves it at least three tiles.
 * Side view: the gap is a band at least FAIR.minGapBodies player-widths and
 * a standing player's height plus margin tall, either on the floor (stay on
 * the ground) or above a low row of pellets (jump the row); further walls
 * alternate. One wall, two at power 3+, three at power 5.
 */
import { FAIR, type BossAttack } from "@gen/spec";
import type { BossPatternModule } from "../registry";
import { halt, tellReady } from "../../ai/helpers";
import { mainTell } from "../../ai/kit";
import { arenaFloor, arenaOf, atkShotSpeed, bossShot, endAll, playerH, playerW, tellMany } from "../kit";
import type { Entity } from "../../entity";
import type { Game } from "../../game";

export const WALL_R = 0.25;
const SPACING = 0.55;

/** Width of the gap in tiles (clear space between pellet edges). */
export const wallGap = (g: Game) => Math.max(FAIR.minGapBodies * playerW(g), g.side ? playerH(g) + 0.7 : 0);

interface WallPlan {
  /** Axis of travel: "x" or "y". */
  axis: string;
  /** Start coordinate on the travel axis and travel direction. */
  at: number;
  dir: number;
  /** Extent across the wall. */
  from: number;
  to: number;
  /** Gap (clear) interval across the wall. */
  g0: number;
  g1: number;
  /** Side view: the low row under a raised gap. */
  low: boolean;
}

function plan(b: Entity, g: Game, prev: WallPlan | null): WallPlan {
  const a = arenaOf(b, g);
  const p = g.player;
  const gw = wallGap(g) + 2 * WALL_R;
  if (g.side) {
    const dir = p.x < a.x + a.w / 2 ? -1 : 1;
    const at = dir < 0 ? a.x + a.w - 0.4 : a.x + 0.4;
    const floor = arenaFloor(b, g, p.x);
    const low = prev ? !prev.low : g.rand() < 0.5;
    // A raised gap sits on a low row of pellets that tops out below knee height,
    // and is tall enough for a whole jump arc, so any jump over the row clears it.
    if (low) return { axis: "x", at, dir, from: a.y + 0.3, to: floor - WALL_R, g0: floor - Math.max(gw, g.env.jumpHeight + playerH(g) + 0.8), g1: floor - 0.6, low };
    return { axis: "x", at, dir, from: a.y + 0.3, to: floor - WALL_R, g0: floor - gw, g1: floor + 1, low };
  }
  const horizontal = prev ? prev.axis === "x" : a.w >= a.h;
  if (horizontal) {
    const dir = p.x < a.x + a.w / 2 ? -1 : 1;
    const at = dir < 0 ? a.x + a.w - 0.4 : a.x + 0.4;
    const c = pickGap(g, a.y + 0.3, a.y + a.h - 0.3, gw, prev && prev.axis === "x" ? (prev.g0 + prev.g1) / 2 : NaN);
    return { axis: "x", at, dir, from: a.y + 0.3, to: a.y + a.h - 0.3, g0: c - gw / 2, g1: c + gw / 2, low: false };
  }
  const dir = p.y < a.y + a.h / 2 ? -1 : 1;
  const at = dir < 0 ? a.y + a.h - 0.4 : a.y + 0.4;
  const c = pickGap(g, a.x + 0.3, a.x + a.w - 0.3, gw, prev && prev.axis === "y" ? (prev.g0 + prev.g1) / 2 : NaN);
  return { axis: "y", at, dir, from: a.x + 0.3, to: a.x + a.w - 0.3, g0: c - gw / 2, g1: c + gw / 2, low: false };
}

function pickGap(g: Game, lo: number, hi: number, gw: number, prevC: number): number {
  const min = lo + gw / 2 + 0.5;
  const max = hi - gw / 2 - 0.5;
  if (max <= min) return (lo + hi) / 2;
  for (let i = 0; i < 12; i++) {
    const c = min + g.rand() * (max - min);
    if (Number.isNaN(prevC) || Math.abs(c - prevC) >= 3) return c;
  }
  return Math.abs(min - prevC) > Math.abs(max - prevC) ? min : max;
}

/** Positions across the wall that get a pellet. */
function pellets(w: WallPlan): number[] {
  const out: number[] = [];
  for (let s = w.to; s >= w.from - 1e-6; s -= SPACING) if (s + WALL_R <= w.g0 || s - WALL_R >= w.g1) out.push(s);
  return out;
}

function tell(b: Entity, g: Game, atk: BossAttack, mul: number): void {
  const p = b.boss!.pat;
  const w = plan(b, g, p.plan ?? null);
  p.plan = w;
  const segs: Array<[number, number]> = [];
  if (w.g0 > w.from) segs.push([w.from, Math.min(w.g0, w.to)]);
  if (w.g1 < w.to) segs.push([Math.max(w.g1, w.from), w.to]);
  tellMany(g, b, atk, segs.map(([s0, s1]) => {
    const len = Math.max(0.3, s1 - s0);
    return w.axis === "x"
      ? ["line", w.at, s0, len, 0.6, Math.PI / 2] as ["line", number, number, number, number, number]
      : ["line", s0, w.at, len, 0.6, 0] as ["line", number, number, number, number, number];
  }), mul);
}

export const wall: BossPatternModule = {
  start(b, atk, g) {
    halt(b, g);
    b.boss!.pat = { n: 0, vol: 1 + (atk.power >= 3 ? 1 : 0) + (atk.power >= 5 ? 1 : 0), wait: 0, plan: null };
    tell(b, g, atk, 1);
    b.anim = "cast";
  },
  update(b, atk, g) {
    const p = b.boss!.pat;
    halt(b, g);
    const tg = mainTell(b);
    if (tg) {
      if (!tellReady(tg)) return false;
      endAll(b, 0.2);
      const w = p.plan as WallPlan;
      const a = arenaOf(b, g);
      const speed = atkShotSpeed(g, atk, 4, 0.5);
      const range = (w.axis === "x" ? a.w : a.h) + 0.5;
      const dir = w.axis === "x" ? (w.dir > 0 ? 0 : Math.PI) : w.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
      for (const s of pellets(w)) {
        const x = w.axis === "x" ? w.at : s;
        const y = w.axis === "x" ? s : w.at;
        bossShot(b, g, atk, dir, { x, y, speed, range, r: WALL_R, variant: "wall" });
      }
      b.anim = "attack";
      p.n++;
      p.wait = 0.9;
      return p.n >= p.vol;
    }
    p.wait -= g.dt;
    if (p.wait <= 0) tell(b, g, atk, 0.75);
    return false;
  },
};
