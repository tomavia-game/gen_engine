/**
 * The road graph as agents use it: traffic, AI drivers, pedestrians and bots.
 *
 * Built once per open area from `OpenArea.roads` (a cache, never saved). Edges whose
 * centreline crosses a tile their users could not drive on are dropped (a generator
 * edge through a wall, a test world's border), so everything that follows the graph
 * stays on drivable ground. Lanes: traffic keeps to the right of its direction of
 * travel, `laneOffset(edge)` tiles from the centreline (y grows down, so the right of
 * a direction (dx, dy) is (-dy, dx)). Sidewalks are just outside the carriageway.
 */
import { Tile, type Area, type RoadEdge } from "@gen/spec";
import type { Game } from "../../game";

export type EdgeKind = RoadEdge["kind"];

export interface NetEdge {
  i: number;
  a: number;
  b: number;
  kind: EdgeKind;
  w: number;
  len: number;
  /** Unit direction from a to b. */
  dx: number;
  dy: number;
}

export interface RoadNet {
  area: Area;
  nodes: { x: number; y: number }[];
  edges: NetEdge[];
  /** Edge indexes per node. */
  adj: number[][];
  /** Edge indexes per bucket (BUCKET-tile cells), for nearest-edge queries. */
  buckets: number[][];
  bcols: number;
  brows: number;
}

const BUCKET = 16;
const nets = new WeakMap<Area, RoadNet>();

/** Right-hand lane centre, tiles from the centreline: a quarter of the width (1 on a 4-wide street). */
export const laneOffset = (e: NetEdge) => Math.max(0.5, e.w / 4);
/** Sidewalk line, tiles from the centreline. */
export const sidewalkOffset = (e: NetEdge) => e.w / 2 + 0.9;

function drivable(kind: EdgeKind, t: number): boolean {
  if (kind === "water") return t === Tile.Water;
  return t !== Tile.Solid && t !== Tile.Breakable && t !== Tile.Water && t !== Tile.Pit && t !== Tile.Hazard;
}

/** The road net of the current area (built on first use), or null outside open areas. */
export function roadNet(g: Game): RoadNet | null {
  return g.area.open ? netOf(g.area) : null;
}

/** The road net of an open area (built on first use; an area without roads has an empty net). */
export function netOf(a: Area): RoadNet {
  let n = nets.get(a);
  if (!n) nets.set(a, (n = buildNet(a)));
  return n;
}

function buildNet(a: Area): RoadNet {
  const src = a.open?.roads ?? { nodes: [], edges: [] };
  const nodes = src.nodes.map((p) => ({ x: p.x, y: p.y }));
  const edges: NetEdge[] = [];
  const at = (x: number, y: number) => {
    const tx = Math.floor(x);
    const ty = Math.floor(y);
    if (tx < 0 || ty < 0 || tx >= a.w || ty >= a.h) return Tile.Solid;
    // The pristine area tiles: doors and edits do not change which roads exist.
    return a.tiles[ty * a.w + tx]!;
  };
  for (const e of src.edges) {
    const p = nodes[e.a];
    const q = nodes[e.b];
    if (!p || !q || e.a === e.b) continue;
    const dx = q.x - p.x;
    const dy = q.y - p.y;
    const len = Math.sqrt(dx * dx + dy * dy);
    if (len < 0.5) continue;
    let ok = true;
    const steps = Math.ceil(len);
    for (let s = 0; s <= steps && ok; s++) ok = drivable(e.kind, at(p.x + (dx * s) / steps, p.y + (dy * s) / steps));
    if (!ok) continue;
    edges.push({ i: edges.length, a: e.a, b: e.b, kind: e.kind, w: e.w, len, dx: dx / len, dy: dy / len });
  }
  const adj: number[][] = nodes.map(() => []);
  for (const e of edges) {
    adj[e.a]!.push(e.i);
    adj[e.b]!.push(e.i);
  }
  const bcols = Math.ceil(a.w / BUCKET);
  const brows = Math.ceil(a.h / BUCKET);
  const buckets: number[][] = Array.from({ length: bcols * brows }, () => []);
  for (const e of edges) {
    const p = nodes[e.a]!;
    const steps = Math.ceil(e.len / (BUCKET / 2));
    let last = -1;
    for (let s = 0; s <= steps; s++) {
      const x = p.x + e.dx * ((e.len * s) / steps);
      const y = p.y + e.dy * ((e.len * s) / steps);
      const bi = Math.min(brows - 1, Math.max(0, Math.floor(y / BUCKET))) * bcols + Math.min(bcols - 1, Math.max(0, Math.floor(x / BUCKET)));
      if (bi !== last && !buckets[bi]!.includes(e.i)) buckets[bi]!.push(e.i);
      last = bi;
    }
  }
  return { area: a, nodes, edges, adj, buckets, bcols, brows };
}

export interface EdgePoint {
  edge: NetEdge;
  /** Distance along the edge from node a. */
  t: number;
  x: number;
  y: number;
  /** Distance from the query point. */
  d: number;
}

/** Nearest point on an edge of the allowed kinds within `maxD` tiles, or null. */
export function nearestEdge(net: RoadNet, x: number, y: number, maxD: number, kinds?: readonly EdgeKind[]): EdgePoint | null {
  let best: EdgePoint | null = null;
  const r = Math.ceil(maxD / BUCKET);
  const bx = Math.floor(x / BUCKET);
  const by = Math.floor(y / BUCKET);
  const seen = new Set<number>();
  for (let yy = Math.max(0, by - r); yy <= Math.min(net.brows - 1, by + r); yy++) {
    for (let xx = Math.max(0, bx - r); xx <= Math.min(net.bcols - 1, bx + r); xx++) {
      for (const i of net.buckets[yy * net.bcols + xx]!) {
        if (seen.has(i)) continue;
        seen.add(i);
        const e = net.edges[i]!;
        if (kinds && !kinds.includes(e.kind)) continue;
        const p = net.nodes[e.a]!;
        const t = Math.max(0, Math.min(e.len, (x - p.x) * e.dx + (y - p.y) * e.dy));
        const px = p.x + e.dx * t;
        const py = p.y + e.dy * t;
        const d = Math.sqrt((px - x) ** 2 + (py - y) ** 2);
        if (d <= maxD && (!best || d < best.d - 1e-9 || (Math.abs(d - best.d) <= 1e-9 && e.i < best.edge.i))) best = { edge: e, t, x: px, y: py, d };
      }
    }
  }
  return best;
}

/** Nearest node that has an edge of the allowed kinds, or -1. */
export function nearestNode(net: RoadNet, x: number, y: number, kinds?: readonly EdgeKind[]): number {
  let best = -1;
  let bd = Infinity;
  for (let i = 0; i < net.nodes.length; i++) {
    if (!net.adj[i]!.some((ei) => !kinds || kinds.includes(net.edges[ei]!.kind))) continue;
    const n = net.nodes[i]!;
    const d = (n.x - x) ** 2 + (n.y - y) ** 2;
    if (d < bd) (bd = d), (best = i);
  }
  return best;
}

export const otherEnd = (e: NetEdge, node: number) => (e.a === node ? e.b : e.a);

/** Direction of travel along an edge leaving `from`. */
export function edgeDir(e: NetEdge, from: number): { x: number; y: number } {
  return from === e.a ? { x: e.dx, y: e.dy } : { x: -e.dx, y: -e.dy };
}

/** A point `t` tiles along an edge from node `from`, offset `side` tiles to the right of the travel direction. */
export function lanePoint(net: RoadNet, e: NetEdge, from: number, t: number, side: number): { x: number; y: number } {
  const p = net.nodes[from]!;
  const d = edgeDir(e, from);
  return { x: p.x + d.x * t - d.y * side, y: p.y + d.y * t + d.x * side };
}

/**
 * Shortest node path from node `s` to node `t` over edges of the allowed kinds (A*),
 * or null when they are not connected. The result starts with s and ends with t.
 */
export function nodePath(net: RoadNet, s: number, t: number, kinds?: readonly EdgeKind[]): number[] | null {
  if (s < 0 || t < 0) return null;
  if (s === t) return [s];
  const n = net.nodes.length;
  const gs = new Float64Array(n).fill(Infinity);
  const from = new Int32Array(n).fill(-1);
  const closed = new Uint8Array(n);
  const goal = net.nodes[t]!;
  const h = (i: number) => Math.sqrt((net.nodes[i]!.x - goal.x) ** 2 + (net.nodes[i]!.y - goal.y) ** 2);
  // Binary heap of [f, node].
  const heap: number[] = [];
  const push = (f: number, i: number) => {
    heap.push(f, i);
    let k = heap.length / 2 - 1;
    while (k > 0) {
      const p = (k - 1) >> 1;
      if (heap[p * 2]! < f || (heap[p * 2] === f && heap[p * 2 + 1]! <= i)) break;
      heap[k * 2] = heap[p * 2]!;
      heap[k * 2 + 1] = heap[p * 2 + 1]!;
      k = p;
    }
    heap[k * 2] = f;
    heap[k * 2 + 1] = i;
  };
  const pop = (): number => {
    const top = heap[1]!;
    const lf = heap[heap.length - 2]!;
    const li = heap[heap.length - 1]!;
    heap.length -= 2;
    const m = heap.length / 2;
    if (m > 0) {
      let k = 0;
      for (;;) {
        let c = k * 2 + 1;
        if (c >= m) break;
        if (c + 1 < m && (heap[(c + 1) * 2]! < heap[c * 2]! || (heap[(c + 1) * 2] === heap[c * 2] && heap[(c + 1) * 2 + 1]! < heap[c * 2 + 1]!))) c++;
        if (heap[c * 2]! > lf || (heap[c * 2] === lf && heap[c * 2 + 1]! >= li)) break;
        heap[k * 2] = heap[c * 2]!;
        heap[k * 2 + 1] = heap[c * 2 + 1]!;
        k = c;
      }
      heap[k * 2] = lf;
      heap[k * 2 + 1] = li;
    }
    return top;
  };
  gs[s] = 0;
  push(h(s), s);
  while (heap.length) {
    const u = pop();
    if (closed[u]) continue;
    if (u === t) break;
    closed[u] = 1;
    for (const ei of net.adj[u]!) {
      const e = net.edges[ei]!;
      if (kinds && !kinds.includes(e.kind)) continue;
      const w = otherEnd(e, u);
      const ng = gs[u]! + e.len;
      if (ng < gs[w]!) {
        gs[w] = ng;
        from[w] = u;
        push(ng + h(w), w);
      }
    }
  }
  if (gs[t] === Infinity) return null;
  const out: number[] = [];
  for (let k = t; k !== -1; k = from[k]!) out.push(k);
  return out.reverse();
}

/** The edge joining two nodes (of the allowed kinds), if any. */
export function edgeBetween(net: RoadNet, a: number, b: number, kinds?: readonly EdgeKind[]): NetEdge | undefined {
  for (const ei of net.adj[a]!) {
    const e = net.edges[ei]!;
    if (otherEnd(e, a) === b && (!kinds || kinds.includes(e.kind))) return e;
  }
  return undefined;
}

/**
 * A drivable route from (x, y) to (tx, ty) as points: the nearest road point, the
 * road nodes between, then the road point nearest the target and the target itself.
 * Falls back to the straight line when no road is near either end.
 */
export function routePoints(net: RoadNet, x: number, y: number, tx: number, ty: number, kinds?: readonly EdgeKind[]): { x: number; y: number }[] {
  const a = nearestEdge(net, x, y, 24, kinds);
  const b = nearestEdge(net, tx, ty, 24, kinds);
  if (!a || !b) return [{ x: tx, y: ty }];
  if (a.edge.i === b.edge.i) return [{ x: a.x, y: a.y }, { x: b.x, y: b.y }, { x: tx, y: ty }];
  // Try the four end combinations and keep the shortest.
  let best: number[] | null = null;
  let bestLen = Infinity;
  for (const sa of [a.edge.a, a.edge.b]) {
    for (const sb of [b.edge.a, b.edge.b]) {
      const p = nodePath(net, sa, sb, kinds);
      if (!p) continue;
      const na = net.nodes[sa]!;
      const nb = net.nodes[sb]!;
      let len = Math.sqrt((na.x - a.x) ** 2 + (na.y - a.y) ** 2) + Math.sqrt((nb.x - b.x) ** 2 + (nb.y - b.y) ** 2);
      for (let i = 1; i < p.length; i++) len += Math.sqrt((net.nodes[p[i]!]!.x - net.nodes[p[i - 1]!]!.x) ** 2 + (net.nodes[p[i]!]!.y - net.nodes[p[i - 1]!]!.y) ** 2);
      if (len < bestLen) (bestLen = len), (best = p);
    }
  }
  if (!best) return [{ x: tx, y: ty }];
  const out = [{ x: a.x, y: a.y }];
  for (const i of best) out.push({ x: net.nodes[i]!.x, y: net.nodes[i]!.y });
  out.push({ x: b.x, y: b.y }, { x: tx, y: ty });
  return out;
}

/** Length of a polyline. */
export function polyLength(pts: readonly { x: number; y: number }[], x0?: number, y0?: number): number {
  let len = 0;
  let px = x0 ?? pts[0]?.x ?? 0;
  let py = y0 ?? pts[0]?.y ?? 0;
  for (const p of pts) {
    len += Math.sqrt((p.x - px) ** 2 + (p.y - py) ** 2);
    px = p.x;
    py = p.y;
  }
  return len;
}
