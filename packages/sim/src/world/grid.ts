/**
 * The collision grid for the loaded area: a mutable copy of `Area.tiles`
 * (breakables break, doors and push blocks write Solid) plus line-of-sight and
 * a budgeted grid A*. Typed arrays are allocated once per area load.
 */
import { Tile, type Area } from "@gen/spec";

/** Mask bits: what a mover may pass through or must avoid. */
export const M = {
  PassWater: 1,
  PassLow: 2,
  PassPit: 4,
  AvoidHazard: 8,
  /** Side view: one-way platforms and ladder tops hold this mover up. */
  OneWay: 16,
} as const;

export const MASK = {
  player: M.PassPit | M.OneWay,
  walker: M.OneWay | M.AvoidHazard,
  flyer: M.PassWater | M.PassLow | M.PassPit,
  projectile: M.PassWater | M.PassLow | M.PassPit,
} as const;

export function blocks(t: number, m: number): boolean {
  switch (t) {
    case Tile.Solid:
    case Tile.Breakable:
      return true;
    case Tile.Water:
      return (m & M.PassWater) === 0;
    case Tile.Low:
      return (m & M.PassLow) === 0;
    case Tile.Pit:
      return (m & M.PassPit) === 0;
    case Tile.Hazard:
      return (m & M.AvoidHazard) !== 0;
    default:
      return false;
  }
}

export class Grid {
  readonly w: number;
  readonly h: number;
  readonly side: boolean;
  readonly tiles: Uint8Array;
  /**
   * Bumped by every write after construction (`set`, or `touch` by code that writes `tiles` directly), so
   * caches over the tiles (world/reach.ts) know when to rebuild. Not saved: a loaded game builds a new Grid.
   */
  ver = 0;
  // A* scratch
  private g: Float32Array;
  private from: Int32Array;
  private seen: Uint32Array;
  private closed: Uint32Array;
  private gen = 1;
  private heap: Int32Array;
  private heapF: Float32Array;

  constructor(area: Area, edits: Record<string, number> | undefined) {
    this.w = area.w;
    this.h = area.h;
    this.side = area.view === "side";
    this.tiles = Uint8Array.from(area.tiles);
    if (edits) for (const k in edits) this.tiles[+k] = edits[k]!;
    const n = this.w * this.h;
    this.g = new Float32Array(n);
    this.from = new Int32Array(n);
    this.seen = new Uint32Array(n);
    this.closed = new Uint32Array(n);
    this.heap = new Int32Array(n + 1);
    this.heapF = new Float32Array(n + 1);
  }

  at(x: number, y: number): number {
    if (x < 0 || x >= this.w || y < 0) return Tile.Solid;
    if (y >= this.h) return this.side ? Tile.Empty : Tile.Solid;
    return this.tiles[y * this.w + x]!;
  }

  atf(x: number, y: number): number {
    return this.at(Math.floor(x), Math.floor(y));
  }

  set(x: number, y: number, t: number): void {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    if (this.tiles[y * this.w + x] !== t) this.ver++;
    this.tiles[y * this.w + x] = t;
  }

  /** Writers of `tiles` that do not go through `set` call this after writing. */
  touch(): void {
    this.ver++;
  }

  blocked(x: number, y: number, m: number): boolean {
    return blocks(this.at(x, y), m);
  }

  /** True when the segment is clear for the mask (sampled every quarter tile). */
  los(x0: number, y0: number, x1: number, y1: number, m: number): boolean {
    const dx = x1 - x0;
    const dy = y1 - y0;
    const d = Math.sqrt(dx * dx + dy * dy);
    const n = Math.ceil(d * 4);
    for (let i = 1; i < n; i++) {
      const f = i / n;
      if (blocks(this.atf(x0 + dx * f, y0 + dy * f), m)) return false;
    }
    return true;
  }

  /** Distance along a ray until blocked, up to max. */
  castDist(x0: number, y0: number, dir: number, max: number, m: number): number {
    const cx = Math.cos(dir);
    const cy = Math.sin(dir);
    for (let d = 0.25; d <= max; d += 0.25) {
      if (blocks(this.atf(x0 + cx * d, y0 + cy * d), m)) return d - 0.25;
    }
    return max;
  }

  /**
   * Grid A* with 8-neighbour moves (no corner cutting). Writes tile indices of
   * the path (excluding the start) into `out` and returns true when the goal
   * was reached within `budget` expansions; on budget exhaustion it writes the
   * path to the closest node found, which is still progress.
   */
  path(sx: number, sy: number, tx: number, ty: number, m: number, out: number[], budget = 1500): boolean {
    out.length = 0;
    const w = this.w;
    if (sx < 0 || sy < 0 || sx >= w || sy >= this.h) return false;
    if (tx < 0 || ty < 0 || tx >= w || ty >= this.h) return false;
    const start = sy * w + sx;
    const goal = ty * w + tx;
    if (start === goal) return true;
    const gen = ++this.gen;
    if (gen > 0xfffffff0) {
      this.seen.fill(0);
      this.closed.fill(0);
      this.gen = 1;
    }
    let hn = 0;
    const heap = this.heap;
    const hf = this.heapF;
    const push = (n: number, f: number) => {
      let i = ++hn;
      while (i > 1) {
        const p = i >> 1;
        if (hf[p]! <= f) break;
        heap[i] = heap[p]!;
        hf[i] = hf[p]!;
        i = p;
      }
      heap[i] = n;
      hf[i] = f;
    };
    const pop = (): number => {
      const top = heap[1]!;
      const ln = heap[hn]!;
      const lf = hf[hn]!;
      hn--;
      let i = 1;
      for (;;) {
        let c = i * 2;
        if (c > hn) break;
        if (c + 1 <= hn && hf[c + 1]! < hf[c]!) c++;
        if (hf[c]! >= lf) break;
        heap[i] = heap[c]!;
        hf[i] = hf[c]!;
        i = c;
      }
      heap[i] = ln;
      hf[i] = lf;
      return top;
    };
    const hcost = (n: number) => {
      const dx = Math.abs((n % w) - tx);
      const dy = Math.abs(((n / w) | 0) - ty);
      return Math.max(dx, dy) + 0.41 * Math.min(dx, dy);
    };
    this.g[start] = 0;
    this.seen[start] = gen;
    this.from[start] = -1;
    push(start, hcost(start));
    let best = start;
    let bestH = hcost(start);
    let found = false;
    let steps = 0;
    while (hn > 0 && steps++ < budget) {
      const n = pop();
      if (this.closed[n] === gen) continue;
      this.closed[n] = gen;
      if (n === goal) {
        found = true;
        best = n;
        break;
      }
      const h = hcost(n);
      if (h < bestH) {
        bestH = h;
        best = n;
      }
      const nx = n % w;
      const ny = (n / w) | 0;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (!dx && !dy) continue;
          const x = nx + dx;
          const y = ny + dy;
          if (this.blocked(x, y, m)) continue;
          if (dx && dy && (this.blocked(nx + dx, ny, m) || this.blocked(nx, ny + dy, m))) continue;
          const k = y * w + x;
          if (this.closed[k] === gen) continue;
          const ng = this.g[n]! + (dx && dy ? 1.414 : 1);
          if (this.seen[k] !== gen || ng < this.g[k]!) {
            this.seen[k] = gen;
            this.g[k] = ng;
            this.from[k] = n;
            push(k, ng + hcost(k));
          }
        }
      }
    }
    let n = best;
    while (n !== start && n >= 0) {
      out.push(n);
      n = this.from[n]!;
    }
    out.reverse();
    return found;
  }
}
