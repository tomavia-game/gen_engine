/**
 * A* over a 2 x 2 macro grid of the open area (128 x 128 cells on an M world),
 * used to route arterials and paths. Cell costs come from the tiles: existing
 * roads are cheapest, so new routes join and follow the network; water costs a
 * bridge, cliffs a ramp; barriers, the world's edge and buildings are blocked.
 */
import { Tile } from "@gen/spec";
import { S, type OpenGen } from "./gen";

export const MACRO = 2;

export interface RouteOpts {
  /** Districts the route may cross (corridors through barriers are always allowed). */
  allowed: Set<number>;
  /** Cost of open ground; urban routes pay more so they keep to the street grid. */
  ground: number;
}

/** Macro cell cost, Infinity when blocked. 1 means the cell already carries a road or path. */
export function cellCost(g: OpenGen, mx: number, my: number, o: RouteOpts): number {
  const { N } = g;
  let roads = 0, worst = 0, emin = Infinity, emax = -Infinity;
  for (let dy = 0; dy < MACRO; dy++)
    for (let dx = 0; dx < MACRO; dx++) {
      const x = mx * MACRO + dx, y = my * MACRO + dy;
      if (!g.inner(x, y)) return Infinity;
      const i = y * N + x;
      const s = g.surf[i]!;
      const cor = g.corridor[i] === 1;
      if (!cor && !o.allowed.has(g.owner[i]!)) return Infinity;
      if (s === S.Border || s === S.Building || (s === S.Barrier && !cor)) return Infinity;
      if (g.net[i]) { roads++; continue; }
      let c: number;
      if (g.tile[i] === Tile.Water) c = 14;
      else if (s === S.Cliff) c = 18;
      else if (s === S.Sidewalk || s === S.Plaza || s === S.Road || s === S.Path || s === S.Bridge || cor) c = 2;
      else c = o.ground;
      if (c > worst) worst = c;
      const e = g.elev[i]!;
      if (e < emin) emin = e;
      if (e > emax) emax = e;
    }
  if (roads >= 2) return 1;
  return worst + (emax > emin ? (emax - emin) * 3 : 0);
}

/** Cheapest macro-cell route between two tile points, or undefined. */
export function route(g: OpenGen, ax: number, ay: number, bx: number, by: number, o: RouteOpts): { x: number; y: number; road: boolean }[] | undefined {
  const M = Math.floor(g.N / MACRO);
  const sx = Math.min(M - 1, Math.max(0, Math.floor(ax / MACRO))), sy = Math.min(M - 1, Math.max(0, Math.floor(ay / MACRO)));
  const tx = Math.min(M - 1, Math.max(0, Math.floor(bx / MACRO))), ty = Math.min(M - 1, Math.max(0, Math.floor(by / MACRO)));
  const cost = new Float32Array(M * M).fill(-1);
  const getCost = (x: number, y: number) => {
    const i = y * M + x;
    let c = cost[i]!;
    if (c < 0) { c = cellCost(g, x, y, o); cost[i] = c; }
    return c;
  };
  const gScore = new Float64Array(M * M).fill(Infinity);
  const from = new Int32Array(M * M).fill(-1);
  const closed = new Uint8Array(M * M);
  const heap = new Heap();
  const start = sy * M + sx, goal = ty * M + tx;
  gScore[start] = 0;
  const h = (x: number, y: number) => { const dx = Math.abs(x - tx), dy = Math.abs(y - ty); return Math.max(dx, dy) + 0.41421356 * Math.min(dx, dy); };
  heap.push(start, h(sx, sy));
  while (heap.size) {
    const cur = heap.pop();
    if (cur === goal) break;
    if (closed[cur]) continue;
    closed[cur] = 1;
    const x = cur % M, y = (cur - x) / M;
    for (let dy = -1; dy <= 1; dy++)
      for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue;
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= M || ny >= M) continue;
        const j = ny * M + nx;
        if (closed[j]) continue;
        // The goal and start cells are always enterable (centres may sit on blocked edges of a cell).
        let c = j === goal ? Math.min(getCost(nx, ny), 4) : getCost(nx, ny);
        if (c === Infinity) continue;
        if (dx && dy) {
          if (getCost(x + dx, y) === Infinity || getCost(x, y + dy) === Infinity) continue;
          c *= 1.41421356;
        }
        const ng = gScore[cur]! + c;
        if (ng < gScore[j]!) { gScore[j] = ng; from[j] = cur; heap.push(j, ng + h(nx, ny)); }
      }
  }
  if (from[goal]! < 0 && goal !== start) return undefined;
  const out: { x: number; y: number; road: boolean }[] = [];
  for (let c = goal; c >= 0; c = from[c]!) {
    const x = c % M, y = (c - x) / M;
    out.push({ x: x * MACRO + MACRO / 2, y: y * MACRO + MACRO / 2, road: getCost(x, y) === 1 });
    if (c === start) break;
  }
  return out.reverse();
}

/** Binary min-heap of (id, priority). */
export class Heap {
  private ids: number[] = [];
  private pr: number[] = [];
  get size(): number {
    return this.ids.length;
  }
  push(id: number, p: number): void {
    const ids = this.ids, pr = this.pr;
    let i = ids.length;
    ids.push(id);
    pr.push(p);
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if (pr[parent]! <= p) break;
      ids[i] = ids[parent]!;
      pr[i] = pr[parent]!;
      i = parent;
    }
    ids[i] = id;
    pr[i] = p;
  }
  pop(): number {
    const ids = this.ids, pr = this.pr;
    const top = ids[0]!;
    const lastId = ids.pop()!, lastP = pr.pop()!;
    const n = ids.length;
    if (n) {
      let i = 0;
      for (;;) {
        let c = 2 * i + 1;
        if (c >= n) break;
        if (c + 1 < n && pr[c + 1]! < pr[c]!) c++;
        if (pr[c]! >= lastP) break;
        ids[i] = ids[c]!;
        pr[i] = pr[c]!;
        i = c;
      }
      ids[i] = lastId;
      pr[i] = lastP;
    }
    return top;
  }
}
