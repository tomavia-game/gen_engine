/**
 * Swept AABB-vs-tile movement for both views.
 *
 * Motion is split into sub-steps no longer than STEP tiles per axis, so even
 * a ground pound at 30 tiles/s (0.5 tiles per tick) cannot tunnel through a
 * one-tile floor. X resolves before Y in each sub-step.
 *
 * Side view boxes hang above the feet (y is the bottom); top view boxes are
 * centred on (x, y).
 */
import { Tile } from "@gen/spec";
import type { Entity } from "../entity";
import { M, blocks, type Grid } from "./grid";

export const HIT_L = 1;
export const HIT_R = 2;
export const HIT_U = 4;
export const HIT_D = 8;
const EPS = 1e-4;
const STEP = 0.45;

const top = (g: Grid, e: Entity) => (g.side ? e.y - e.h : e.y - e.h / 2);
const bot = (g: Grid, e: Entity) => (g.side ? e.y : e.y + e.h / 2);

/** Does a one-way surface at row r, column c hold this mover? */
function oneWayAt(g: Grid, e: Entity, c: number, r: number, prevBottom: number): boolean {
  if (!g.side || (e.mask & M.OneWay) === 0 || e.dropT > 0) return false;
  const t = g.at(c, r);
  if (t === Tile.OneWay) return prevBottom <= r + 0.02;
  if (t === Tile.Ladder && g.at(c, r - 1) !== Tile.Ladder) return prevBottom <= r + 0.02;
  return false;
}

function resolveX(g: Grid, e: Entity, dx: number): boolean {
  const hw = e.w / 2;
  const r0 = Math.floor(top(g, e) + EPS);
  const r1 = Math.floor(bot(g, e) - EPS);
  if (dx > 0) {
    const c = Math.floor(e.x + hw - EPS);
    for (let r = r0; r <= r1; r++) {
      if (blocks(g.at(c, r), e.mask)) {
        e.x = c - hw;
        return true;
      }
    }
  } else {
    const c = Math.floor(e.x - hw + EPS);
    for (let r = r0; r <= r1; r++) {
      if (blocks(g.at(c, r), e.mask)) {
        e.x = c + 1 + hw;
        return true;
      }
    }
  }
  return false;
}

function rowBlocked(g: Grid, e: Entity, r: number, x0: number, x1: number): boolean {
  const c0 = Math.floor(x0 + EPS);
  const c1 = Math.floor(x1 - EPS);
  for (let c = c0; c <= c1; c++) if (blocks(g.at(c, r), e.mask)) return true;
  return false;
}

/** Returns HIT_U / HIT_D or 0. */
function resolveY(g: Grid, plats: readonly Entity[] | null, e: Entity, dy: number, prevBottom: number, cc: number): number {
  const hw = e.w / 2;
  const x0 = e.x - hw;
  const x1 = e.x + hw;
  if (dy > 0) {
    const b = bot(g, e);
    const r = Math.floor(b - EPS);
    const c0 = Math.floor(x0 + EPS);
    const c1 = Math.floor(x1 - EPS);
    let hit = false;
    for (let c = c0; c <= c1; c++) {
      if (blocks(g.at(c, r), e.mask) || oneWayAt(g, e, c, r, prevBottom)) {
        hit = true;
        break;
      }
    }
    let surface = hit ? r : Infinity;
    let ref = 0;
    if (plats && g.side && (e.mask & M.OneWay) !== 0 && e.dropT <= 0) {
      for (let i = 0; i < plats.length; i++) {
        const p = plats[i]!;
        if (!p.alive || p === e) continue;
        const pt = p.y - p.h;
        if (pt >= surface || b < pt) continue;
        if (x1 <= p.x - p.w / 2 + EPS || x0 >= p.x + p.w / 2 - EPS) continue;
        const prevTop = pt - (p.ai.dy ?? 0);
        if (prevBottom <= Math.max(pt, prevTop) + 0.05) {
          surface = pt;
          ref = p.id;
        }
      }
    }
    if (surface !== Infinity) {
      e.y = g.side ? surface : surface - e.h / 2;
      e.groundRef = ref;
      return HIT_D;
    }
    return 0;
  }
  const t = top(g, e);
  const r = Math.floor(t + EPS);
  if (!rowBlocked(g, e, r, x0, x1)) return 0;
  // Corner correction: if only a sliver of the head clips a corner, slide around it.
  if (cc > 0) {
    const cl = Math.floor(x0 + EPS);
    const cr = Math.floor(x1 - EPS);
    const overlapL = cl + 1 - x0;
    if (overlapL <= cc && blocks(g.at(cl, r), e.mask) && !rowBlocked(g, e, r, x0 + overlapL + EPS, x1 + overlapL + EPS)) {
      const nx = e.x + overlapL + EPS;
      if (!colBlocked(g, e, nx)) {
        e.x = nx;
        return 0;
      }
    }
    const overlapR = x1 - cr;
    if (overlapR <= cc && blocks(g.at(cr, r), e.mask) && !rowBlocked(g, e, r, x0 - overlapR - EPS, x1 - overlapR - EPS)) {
      const nx = e.x - overlapR - EPS;
      if (!colBlocked(g, e, nx)) {
        e.x = nx;
        return 0;
      }
    }
  }
  e.y = g.side ? r + 1 + e.h : r + 1 + e.h / 2;
  return HIT_U;
}

/** Would the body overlap a blocking tile at x? */
function colBlocked(g: Grid, e: Entity, x: number): boolean {
  const r0 = Math.floor(top(g, e) + EPS);
  const r1 = Math.floor(bot(g, e) - EPS);
  for (let r = r0; r <= r1; r++) if (rowBlocked(g, e, r, x - e.w / 2, x + e.w / 2)) return true;
  return false;
}

/**
 * Top view (#28): a body pushing straight along one axis into a tile corner it only clips by
 * up to `cc` steps aside, at most `step` this tick, so it slides past instead of snagging (a
 * tree line, a crate, a fence end). Only when the side step leaves the body clear and the way
 * ahead open. `axis` is the blocked axis, `dir` its sign. Returns true when it stepped.
 */
export function slideCorner(g: Grid, e: Entity, axis: "x" | "y", dir: number, cc: number, step: number): boolean {
  if (g.side || cc <= 0 || step <= 0 || dir === 0) return false;
  const PROBE = 0.05;
  const hw = e.w / 2, hh = e.h / 2;
  // Cells just ahead, across the body's width on the other axis: which of them block.
  const ahead = axis === "x" ? Math.floor(dir > 0 ? e.x + hw + PROBE : e.x - hw - PROBE) : Math.floor(dir > 0 ? e.y + hh + PROBE : e.y - hh - PROBE);
  const lo = axis === "x" ? e.y - hh : e.x - hw;
  const hi = axis === "x" ? e.y + hh : e.x + hw;
  let first = Infinity, last = -Infinity;
  for (let k = Math.floor(lo + EPS); k <= Math.floor(hi - EPS); k++) {
    if (blocks(axis === "x" ? g.at(ahead, k) : g.at(k, ahead), e.mask)) {
      first = Math.min(first, k);
      last = Math.max(last, k);
    }
  }
  if (first === Infinity) return false;
  // Shift so the body passes beside the blocking cells: before the first or after the last.
  const shifts = [first - hi - EPS, last + 1 - lo + EPS].filter((d) => Math.abs(d) <= cc).sort((a, b) => Math.abs(a) - Math.abs(b));
  for (const d of shifts) {
    const ox = e.x, oy = e.y;
    if (axis === "x") e.y += d;
    else e.x += d;
    const clear = !overlapsSolid(g, e);
    if (axis === "x") e.x += dir * PROBE;
    else e.y += dir * PROBE;
    const open = clear && !overlapsSolid(g, e);
    e.x = ox;
    e.y = oy;
    if (!open) continue;
    const m = Math.sign(d) * Math.min(Math.abs(d), step);
    if (axis === "x") e.y += m;
    else e.x += m;
    return true;
  }
  return false;
}

/**
 * Side view: a body pressed into a wall (direction `dir`) whose feet are at most `up` tiles below
 * the top of that wall steps up onto it, so a jump that lands a few pixels short of a ledge, or a
 * dash that clips its lip, still makes it. Only when the body fits above the ledge. Returns true
 * when it stepped (the feet are then on the ledge top, just past its edge).
 */
export function snapOntoLedge(g: Grid, e: Entity, dir: number, up: number): boolean {
  if (!g.side || up <= 0 || dir === 0) return false;
  const row = Math.floor(e.y - EPS);
  const below = e.y - row;
  if (below <= EPS || below > up) return false;
  const PROBE = 0.05;
  const c = Math.floor(dir > 0 ? e.x + e.w / 2 + PROBE : e.x - e.w / 2 - PROBE);
  if (!blocks(g.at(c, row), e.mask)) return false;
  const ox = e.x, oy = e.y;
  e.y = row;
  e.x += dir * PROBE;
  if (overlapsSolid(g, e)) {
    e.x = ox;
    e.y = oy;
    return false;
  }
  return true;
}

/** True when the entity's box overlaps any blocking tile. */
export function overlapsSolid(g: Grid, e: Entity): boolean {
  return colBlocked(g, e, e.x);
}

/**
 * Move by (dx, dy) with collision. Returns HIT_* bits. Clears velocity on the
 * blocked axis. `cc` is the corner-correction allowance (player only).
 */
export function moveBody(g: Grid, plats: readonly Entity[] | null, e: Entity, dx: number, dy: number, cc = 0): number {
  let hits = 0;
  const n = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / STEP));
  let sx = dx / n;
  let sy = dy / n;
  if (dy > 0 || dy < 0) e.groundRef = 0;
  for (let i = 0; i < n; i++) {
    if (sx !== 0) {
      e.x += sx;
      if (resolveX(g, e, sx)) {
        hits |= sx > 0 ? HIT_R : HIT_L;
        sx = 0;
      }
    }
    if (sy !== 0) {
      const pb = bot(g, e);
      e.y += sy;
      const h = resolveY(g, plats, e, sy, pb, cc);
      if (h) {
        hits |= h;
        sy = 0;
      }
    }
  }
  if (hits & (HIT_L | HIT_R)) e.vx = 0;
  if (hits & HIT_U && e.vy < 0) e.vy = 0;
  if (hits & HIT_D && e.vy > 0) e.vy = 0;
  return hits;
}

/** Side view: is there support right under the feet (tile, one-way or platform)? */
export function supported(g: Grid, plats: readonly Entity[] | null, e: Entity): boolean {
  const r = Math.floor(e.y + 0.02);
  if (Math.abs(e.y - Math.round(e.y)) < 0.02) {
    const c0 = Math.floor(e.x - e.w / 2 + EPS);
    const c1 = Math.floor(e.x + e.w / 2 - EPS);
    for (let c = c0; c <= c1; c++) {
      if (blocks(g.at(c, r), e.mask) || oneWayAt(g, e, c, r, e.y)) return true;
    }
  }
  if (plats) {
    for (const p of plats) {
      if (!p.alive) continue;
      const pt = p.y - p.h;
      if (Math.abs(e.y - pt) < 0.03 && e.x + e.w / 2 > p.x - p.w / 2 && e.x - e.w / 2 < p.x + p.w / 2) return true;
    }
  }
  return false;
}

/** Side view: wall contact on the given side (-1 or 1) along the middle of the body. */
export function touchingWall(g: Grid, e: Entity, side: number, reach = 0.06): boolean {
  const x = side > 0 ? e.x + e.w / 2 + reach : e.x - e.w / 2 - reach;
  const c = Math.floor(x);
  const r0 = Math.floor(e.y - e.h * 0.85);
  const r1 = Math.floor(e.y - e.h * 0.2);
  for (let r = r0; r <= r1; r++) if (blocks(g.at(c, r), e.mask)) return true;
  return false;
}

/** Any tile of kind `t` under the (shrunken) body? */
export function overlapsTile(g: Grid, e: Entity, t: number, shrink: number): boolean {
  const x0 = e.x - e.w / 2 + shrink;
  const x1 = e.x + e.w / 2 - shrink;
  const y0 = (g.side ? e.y - e.h : e.y - e.h / 2) + shrink;
  const y1 = (g.side ? e.y : e.y + e.h / 2) - shrink;
  for (let r = Math.floor(y0); r <= Math.floor(y1 - EPS); r++)
    for (let c = Math.floor(x0); c <= Math.floor(x1 - EPS); c++) if (g.at(c, r) === t) return true;
  return false;
}
