/**
 * Routes over an open area's road graph: the length a stage timer is measured on, and
 * the line race checkpoints are spaced along. Plain Dijkstra over a few hundred nodes;
 * deterministic (ties broken by node index).
 */
import type { Area } from "@gen/spec";

export interface Pt {
  x: number;
  y: number;
}

/** Which road nodes a search may use (all when absent): a race keeps to districts the player can reach. */
export type NodeOk = (x: number, y: number) => boolean;

/** Per filter, which nodes of an area it accepts: asked once per node, not once per edge per search. */
const allowed = new WeakMap<NodeOk, { a: Area; ok: Uint8Array }>();
function allowOf(a: Area, ok: NodeOk): Uint8Array {
  const hit = allowed.get(ok);
  if (hit && hit.a === a) return hit.ok;
  const nodes = a.open?.roads.nodes ?? [];
  const out = new Uint8Array(nodes.length);
  for (let i = 0; i < nodes.length; i++) out[i] = ok(nodes[i]!.x, nodes[i]!.y) ? 1 : 0;
  allowed.set(ok, { a, ok: out });
  return out;
}

function nearestNode(a: Area, p: Pt, ok?: NodeOk): number {
  const nodes = a.open?.roads.nodes ?? [];
  const allow = ok ? allowOf(a, ok) : null;
  let best = -1;
  let bd = Infinity;
  for (let i = 0; i < nodes.length; i++) {
    const n = nodes[i]!;
    if (allow && !allow[i]) continue;
    const d = (n.x - p.x) ** 2 + (n.y - p.y) ** 2;
    if (d < bd) (bd = d), (best = i);
  }
  return best;
}

let searches = 0;
/** Road searches run so far (a cost probe for tests). */
export const roadSearches = (): number => searches;

/** Shortest distances and predecessors from node s, stopping once node t (if any, >= 0) is settled. */
function dijkstra(a: Area, s: number, t: number, ok?: NodeOk): { dist: number[]; prev: number[] } {
  searches++;
  const roads = a.open!.roads;
  const n = roads.nodes.length;
  const allow = ok ? allowOf(a, ok) : null;
  const adj: { to: number; w: number }[][] = Array.from({ length: n }, () => []);
  for (const e of roads.edges) {
    const A = roads.nodes[e.a];
    const B = roads.nodes[e.b];
    if (!A || !B) continue;
    if (allow && (!allow[e.a] || !allow[e.b])) continue;
    const w = Math.hypot(A.x - B.x, A.y - B.y);
    adj[e.a]!.push({ to: e.b, w });
    adj[e.b]!.push({ to: e.a, w });
  }
  const dist = new Array<number>(n).fill(Infinity);
  const prev = new Array<number>(n).fill(-1);
  const done = new Array<boolean>(n).fill(false);
  dist[s] = 0;
  for (;;) {
    let u = -1;
    for (let i = 0; i < n; i++) if (!done[i] && dist[i]! < Infinity && (u < 0 || dist[i]! < dist[u]!)) u = i;
    if (u < 0 || u === t) break;
    done[u] = true;
    for (const e of adj[u]!) {
      const nd = dist[u]! + e.w;
      if (nd < dist[e.to]!) (dist[e.to] = nd), (prev[e.to] = u);
    }
  }
  return { dist, prev };
}

/** The road route from one point to another as a polyline (both end points included). */
export function roadPath(a: Area, from: Pt, to: Pt, ok?: NodeOk): Pt[] {
  const roads = a.open?.roads;
  const s = roads ? nearestNode(a, from, ok) : -1;
  const t = roads ? nearestNode(a, to, ok) : -1;
  if (!roads || s < 0 || t < 0) return [from, to];
  const { dist, prev } = dijkstra(a, s, t, ok);
  if (dist[t] === Infinity) return [from, to];
  const path: Pt[] = [];
  for (let v = t; v >= 0; v = prev[v]!) {
    path.unshift({ x: roads.nodes[v]!.x, y: roads.nodes[v]!.y });
    if (v === s) break;
  }
  return [from, ...path, to];
}

/**
 * Road lengths from one point to many, from a single search: `len(to)` is what `pathLength(roadPath(a, from, to,
 * ok))` gives, up to rounding. Choosing among many places (a race's waypoints) costs one search, not one each.
 */
export function roadLengths(a: Area, from: Pt, ok?: NodeOk): (to: Pt) => number {
  const roads = a.open?.roads;
  const s = roads ? nearestNode(a, from, ok) : -1;
  const straight = (to: Pt) => Math.hypot(to.x - from.x, to.y - from.y);
  if (!roads || s < 0) return straight;
  const { dist } = dijkstra(a, s, -1, ok);
  const S = roads.nodes[s]!;
  return (to) => {
    const t = nearestNode(a, to, ok);
    if (t < 0 || dist[t] === Infinity) return straight(to);
    const T = roads.nodes[t]!;
    if (t === s) return Math.hypot(S.x - from.x, S.y - from.y) + Math.hypot(to.x - S.x, to.y - S.y);
    return Math.hypot(S.x - from.x, S.y - from.y) + dist[t]! + Math.hypot(to.x - T.x, to.y - T.y);
  };
}

export function pathLength(path: readonly Pt[]): number {
  let len = 0;
  for (let i = 1; i < path.length; i++) len += Math.hypot(path[i]!.x - path[i - 1]!.x, path[i]!.y - path[i - 1]!.y);
  return len;
}

/** Road distance between two points of an open area (straight distance elsewhere). */
export function roadDistance(a: Area | undefined, from: Pt, to: Pt): number {
  if (!a?.open) return Math.hypot(to.x - from.x, to.y - from.y);
  return pathLength(roadPath(a, from, to));
}

/** n points spaced evenly along a polyline, the last at its end. */
export function alongPath(path: readonly Pt[], n: number): Pt[] {
  const total = pathLength(path);
  const out: Pt[] = [];
  if (n <= 0 || path.length < 2 || total <= 0) return path.length ? [path[path.length - 1]!] : out;
  for (let k = 1; k <= n; k++) {
    let want = (total * k) / n;
    for (let i = 1; i < path.length; i++) {
      const A = path[i - 1]!;
      const B = path[i]!;
      const seg = Math.hypot(B.x - A.x, B.y - A.y);
      if (want <= seg || i === path.length - 1) {
        const f = seg > 0 ? Math.min(1, want / seg) : 1;
        out.push({ x: Math.round((A.x + (B.x - A.x) * f) * 100) / 100, y: Math.round((A.y + (B.y - A.y) * f) * 100) / 100 });
        break;
      }
      want -= seg;
    }
  }
  return out;
}
