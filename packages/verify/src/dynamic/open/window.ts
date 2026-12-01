/**
 * Local navigation in a window of the live collision around the bot.
 *
 * A whole open area is 65,536 tiles or more; planning over all of it every second
 * would cost more than the game it tests. The window is at most `WIN` tiles square,
 * centred on the bot and clamped to the area, and is rebuilt from the static tiles
 * plus `Sim.solidAt` (doors, mined and placed blocks) when the bot drifts from its
 * centre or something changes. Interiors are smaller than a window, so there the
 * window is the whole area.
 */
import { Tile, type Area, type Sim } from "@gen/spec";
import { AStar } from "../grid";

export const WIN = 96;

export class Window {
  readonly ox: number;
  readonly oy: number;
  readonly w: number;
  readonly h: number;
  /** Walk cost per cell; Infinity blocked. */
  readonly cost: Float32Array;
  readonly builtAt: number;

  constructor(readonly area: Area, sim: Sim, cx: number, cy: number, tick: number, opts: { swim: boolean; breakable: boolean }) {
    this.w = Math.min(WIN, area.w);
    this.h = Math.min(WIN, area.h);
    this.ox = Math.max(0, Math.min(area.w - this.w, Math.floor(cx) - (this.w >> 1)));
    this.oy = Math.max(0, Math.min(area.h - this.h, Math.floor(cy) - (this.h >> 1)));
    this.cost = new Float32Array(this.w * this.h);
    this.builtAt = tick;
    for (let y = 0; y < this.h; y++)
      for (let x = 0; x < this.w; x++) {
        const ax = x + this.ox;
        const ay = y + this.oy;
        const t = area.tiles[ay * area.w + ax]!;
        const live = sim.solidAt(ax + 0.5, ay + 0.5);
        let c: number;
        if (live) c = t === Tile.Breakable && opts.breakable ? 6 : Infinity;
        else
          switch (t) {
            case Tile.Water: c = opts.swim ? 2 : Infinity; break;
            case Tile.Hazard: c = 14; break;
            case Tile.Pit: case Tile.Low: c = Infinity; break;
            default: c = 1;
          }
        this.cost[y * this.w + x] = c;
      }
    // Parked and wrecked vehicles are bodies the walker cannot pass (they are not in the tiles): a high cost on
    // every cell they cover, so a path goes round when there is a way round (a cart parked across a lane).
    const me = sim.state?.open?.vehicle?.entity;
    for (const e of sim.state?.entities ?? []) {
      if (e.kind !== "vehicle" || e.id === me || Math.hypot(e.vx, e.vy) > 0.5) continue;
      const hw = Math.max(e.w, e.h) / 2 + 0.3;
      for (let ay = Math.floor(e.y - hw); ay <= Math.floor(e.y + hw); ay++)
        for (let ax = Math.floor(e.x - hw); ax <= Math.floor(e.x + hw); ax++) {
          const i = this.cell(ax + 0.5, ay + 0.5);
          if (i >= 0 && this.cost[i]! < 30) this.cost[i] = 30;
        }
    }
  }

  inside(x: number, y: number, margin = 0): boolean {
    return x >= this.ox + margin && y >= this.oy + margin && x < this.ox + this.w - margin && y < this.oy + this.h - margin;
  }
  /** Cell index of an area point, or -1 outside. */
  cell(x: number, y: number): number {
    const cx = Math.floor(x) - this.ox;
    const cy = Math.floor(y) - this.oy;
    if (cx < 0 || cy < 0 || cx >= this.w || cy >= this.h) return -1;
    return cy * this.w + cx;
  }
  at(i: number): number {
    return this.cost[i] ?? Infinity;
  }
  /** Area point (cell centre) of a cell index. */
  point(i: number): { x: number; y: number } {
    return { x: (i % this.w) + this.ox + 0.5, y: Math.floor(i / this.w) + this.oy + 0.5 };
  }
  /** The walkable cell nearest a point inside the window (BFS by rings), or -1. */
  nearestFree(x: number, y: number, maxR = 6): number {
    const c0 = this.cell(x, y);
    if (c0 >= 0 && this.at(c0) < Infinity) return c0;
    for (let r = 1; r <= maxR; r++)
      for (let dy = -r; dy <= r; dy++)
        for (let dx = -r; dx <= r; dx++) {
          if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
          const c = this.cell(x + dx, y + dy);
          if (c >= 0 && this.at(c) < Infinity) return c;
        }
    return -1;
  }
}

const astars = new Map<number, AStar>();
function astarFor(n: number): AStar {
  let a = astars.get(n);
  if (!a) {
    a = new AStar(n);
    astars.set(n, a);
  }
  return a;
}

export interface WindowPath {
  /** Cell centres from start to the end cell. */
  points: { x: number; y: number }[];
  /** The path ends at the goal (false: at the reachable cell nearest it). */
  complete: boolean;
}

/**
 * Grid A* inside the window from (sx, sy) toward (gx, gy) within r. When the goal
 * cannot be reached (or lies outside the window) the path ends at the reachable cell
 * nearest the goal, if that is closer than the start; null when nothing helps.
 * `extra(i)` adds a cost per cell (cells the bot got stuck on).
 */
export function windowPath(win: Window, sx: number, sy: number, gx: number, gy: number, r: number, extra?: (i: number) => number): WindowPath | null {
  const w = win.w;
  const h = win.h;
  let start = win.cell(sx, sy);
  if (start < 0) return null;
  if (win.at(start) === Infinity) {
    // Standing on a cell the window calls blocked (a door frame, a vehicle's edge): start from the nearest free one.
    const f = win.nearestFree(sx, sy, 2);
    if (f < 0) return null;
    start = f;
  }
  const gcx = Math.floor(gx) - win.ox;
  const gcy = Math.floor(gy) - win.oy;
  const rr = Math.max(0.5, r);
  const goalIn = win.inside(gx, gy);
  let bestI = start;
  let bestD = Math.hypot((start % w) + win.ox + 0.5 - gx, Math.floor(start / w) + win.oy + 0.5 - gy);
  const startD = bestD;
  const isGoal = (i: number) => {
    const x = (i % w) + win.ox + 0.5;
    const y = Math.floor(i / w) + win.oy + 0.5;
    const d = Math.hypot(x - gx, y - gy);
    if (d < bestD) {
      bestD = d;
      bestI = i;
    }
    return goalIn && (d <= rr + 0.2 || ((i % w) === gcx && Math.floor(i / w) === gcy));
  };
  const astar = astarFor(w * h);
  const path = astar.search(start, isGoal, (i, push) => {
    const x = i % w;
    const y = (i - x) / w;
    for (let dy = -1; dy <= 1; dy++)
      for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue;
        const nx = x + dx;
        const ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
        const j = ny * w + nx;
        let c = win.at(j);
        if (c === Infinity) continue;
        if (dx && dy) {
          if (win.at(y * w + nx) === Infinity || win.at(ny * w + x) === Infinity) continue;
          c *= 1.414;
        }
        if (extra) c += extra(j);
        push(j, c);
      }
  }, (i) => Math.max(0, Math.hypot((i % w) - gcx, Math.floor(i / w) - gcy) - rr) * 0.99, w * h);
  if (path) return { points: path.map((i) => win.point(i)), complete: true };
  // Unreachable (or outside the window): head for the reachable cell nearest the goal.
  if (bestI === start || bestD > startD - 1) return null;
  const partial = astar.search(start, (i) => i === bestI, (i, push) => {
    const x = i % w;
    const y = (i - x) / w;
    for (let dy = -1; dy <= 1; dy++)
      for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue;
        const nx = x + dx;
        const ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
        const j = ny * w + nx;
        let c = win.at(j);
        if (c === Infinity) continue;
        if (dx && dy) {
          if (win.at(y * w + nx) === Infinity || win.at(ny * w + x) === Infinity) continue;
          c *= 1.414;
        }
        if (extra) c += extra(j);
        push(j, c);
      }
  }, (i) => Math.hypot((i % w) - (bestI % w), Math.floor(i / w) - Math.floor(bestI / w)) * 0.99, w * h);
  return partial ? { points: partial.map((i) => win.point(i)), complete: false } : null;
}
