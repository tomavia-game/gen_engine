/**
 * The road graph from the road segments: endpoints near another road snap onto
 * it, segments split where they cross or touch, points closer than a tile merge
 * into one node, and straight chains of one kind collapse so nodes sit at
 * junctions, bends and ends. `force` points (doors of points of interest) always
 * become nodes on the nearest road.
 */
import type { RoadEdge, RoadGraph, RoadNode } from "@gen/spec";
import { dist, type RoadKind, type Seg } from "./gen";

/** Ends this close to another road join it (half an avenue plus a little). */
const SNAP = 3.6;
const RANK: Record<RoadKind, number> = { avenue: 3, street: 2, path: 1, water: 0 };

export function buildGraph(segs: Seg[], force: { x: number; y: number }[]): RoadGraph {
  const S = segs.filter((s) => dist(s.ax, s.ay, s.bx, s.by) > 0.3).map((s) => ({ ...s }));
  // Snap dangling ends onto the nearest other segment. Doors never move, and an end never
  // snaps onto a piece of its own polyline (a segment sharing its other end).
  const isDoor = (x: number, y: number) => force.some((f) => dist(f.x, f.y, x, y) < 0.5);
  const same = (a: number, b: number, c: number, d: number) => Math.abs(a - c) < 0.01 && Math.abs(b - d) < 0.01;
  for (let k = 0; k < S.length; k++) {
    const s = S[k]!;
    for (const end of ["a", "b"] as const) {
      const px = end === "a" ? s.ax : s.bx, py = end === "a" ? s.ay : s.by;
      if (isDoor(px, py)) continue;
      let best: { x: number; y: number } | undefined, bd = SNAP;
      let joined = false;
      for (let j = 0; j < S.length && !joined; j++) {
        if (j === k) continue;
        const o = S[j]!;
        const p = closest(px, py, o);
        const d = dist(px, py, p.x, p.y);
        // Only dangling ends snap: an end already on another road stays where it is.
        if (d < 0.5) { joined = true; continue; }
        if (same(o.ax, o.ay, s.ax, s.ay) || same(o.ax, o.ay, s.bx, s.by) || same(o.bx, o.by, s.ax, s.ay) || same(o.bx, o.by, s.bx, s.by)) continue;
        if (d < bd) { bd = d; best = p; }
      }
      if (joined) best = undefined;
      if (best) { if (end === "a") { s.ax = best.x; s.ay = best.y; } else { s.bx = best.x; s.by = best.y; } }
    }
  }
  // Each door gets a short walk to its road, so the door itself is a node.
  const base = S.length;
  for (const f of force) {
    let bd = Infinity, bp: { x: number; y: number } | undefined;
    for (let k = 0; k < base; k++) { const c = closest(f.x, f.y, S[k]!); const d = dist(f.x, f.y, c.x, c.y); if (d < bd) { bd = d; bp = c; } }
    if (bp && bd > 0.75 && bd < 12) S.push({ ax: f.x, ay: f.y, bx: bp.x, by: bp.y, kind: "path", w: 2 });
  }
  // Split points per segment: ends, crossings, touches and forced points.
  const cuts: number[][] = S.map(() => [0, 1]);
  for (let i = 0; i < S.length; i++)
    for (let j = i + 1; j < S.length; j++) {
      const a = S[i]!, b = S[j]!;
      if (Math.max(a.ax, a.bx) + 0.6 < Math.min(b.ax, b.bx) || Math.max(b.ax, b.bx) + 0.6 < Math.min(a.ax, a.bx)) continue;
      if (Math.max(a.ay, a.by) + 0.6 < Math.min(b.ay, b.by) || Math.max(b.ay, b.by) + 0.6 < Math.min(a.ay, a.by)) continue;
      const hit = intersect(a, b);
      if (hit) { cuts[i]!.push(hit.t); cuts[j]!.push(hit.u); continue; }
      // Touches: an end of one lying on the other.
      for (const [p, q, list, other] of [[a.ax, a.ay, cuts[j]!, b], [a.bx, a.by, cuts[j]!, b], [b.ax, b.ay, cuts[i]!, a], [b.bx, b.by, cuts[i]!, a]] as const) {
        const c = closest(p, q, other);
        if (dist(p, q, c.x, c.y) < 0.6) list.push(c.t);
      }
    }
  const forced: { x: number; y: number }[] = [];
  for (const f of force) {
    let bi = -1, bd = Infinity, bt = 0;
    S.forEach((s, k) => { const c = closest(f.x, f.y, s); const d = dist(f.x, f.y, c.x, c.y); if (d < bd) { bd = d; bi = k; bt = c.t; } });
    if (bi >= 0) { cuts[bi]!.push(bt); const s = S[bi]!; forced.push({ x: s.ax + (s.bx - s.ax) * bt, y: s.ay + (s.by - s.ay) * bt }); }
  }

  // Nodes: merge points within a tile.
  const nodes: RoadNode[] = [];
  const grid = new Map<number, number[]>();
  const keyOf = (x: number, y: number) => Math.floor(x) * 4096 + Math.floor(y);
  const nodeAt = (x: number, y: number): number => {
    const gx = Math.floor(x), gy = Math.floor(y);
    for (let dx = -1; dx <= 1; dx++)
      for (let dy = -1; dy <= 1; dy++)
        for (const n of grid.get((gx + dx) * 4096 + gy + dy) ?? []) if (dist(nodes[n]!.x, nodes[n]!.y, x, y) <= 1.25) return n;
    nodes.push({ x: Math.round(x * 100) / 100, y: Math.round(y * 100) / 100 });
    const k = keyOf(x, y);
    const l = grid.get(k) ?? [];
    l.push(nodes.length - 1);
    grid.set(k, l);
    return nodes.length - 1;
  };
  const edgeMap = new Map<string, RoadEdge>();
  S.forEach((s, k) => {
    const ts = [...new Set(cuts[k]!.map((t) => Math.round(t * 10000) / 10000))].sort((p, q) => p - q);
    let prev = nodeAt(s.ax + (s.bx - s.ax) * ts[0]!, s.ay + (s.by - s.ay) * ts[0]!);
    for (let m = 1; m < ts.length; m++) {
      const t = ts[m]!;
      const n = nodeAt(s.ax + (s.bx - s.ax) * t, s.ay + (s.by - s.ay) * t);
      if (n !== prev) {
        const a = Math.min(n, prev), b = Math.max(n, prev);
        const key = `${a}:${b}`;
        const old = edgeMap.get(key);
        if (!old || RANK[s.kind] > RANK[old.kind]) edgeMap.set(key, { a, b, kind: s.kind, w: s.w });
      }
      prev = n;
    }
  });
  let edges = [...edgeMap.values()];
  const keepNode = new Set(forced.map((f) => nodeAt(f.x, f.y)));
  edges = collapse(nodes, edges, keepNode);
  return compact(nodes, edges);
}

/** Remove degree-2 nodes where both edges have the same kind and continue in a straight line. */
function collapse(nodes: RoadNode[], edges: RoadEdge[], keep: Set<number>): RoadEdge[] {
  let changed = true;
  let list = edges;
  while (changed) {
    changed = false;
    const adj = new Map<number, number[]>();
    list.forEach((e, k) => { (adj.get(e.a) ?? adj.set(e.a, []).get(e.a)!).push(k); (adj.get(e.b) ?? adj.set(e.b, []).get(e.b)!).push(k); });
    const dead = new Set<number>();
    const added: RoadEdge[] = [];
    for (const [n, ks] of adj) {
      if (ks.length !== 2 || keep.has(n)) continue;
      const [e1, e2] = [list[ks[0]!]!, list[ks[1]!]!];
      if (dead.has(ks[0]!) || dead.has(ks[1]!) || e1.kind !== e2.kind || e1.w !== e2.w) continue;
      const o1 = e1.a === n ? e1.b : e1.a, o2 = e2.a === n ? e2.b : e2.a;
      if (o1 === o2) continue;
      const A = nodes[o1]!, B = nodes[n]!, C = nodes[o2]!;
      // Straight within a small tolerance (cross product relative to the lengths).
      const cross = (B.x - A.x) * (C.y - B.y) - (B.y - A.y) * (C.x - B.x);
      const l = dist(A.x, A.y, B.x, B.y) * dist(B.x, B.y, C.x, C.y);
      if (Math.abs(cross) > l * 0.03) continue;
      dead.add(ks[0]!); dead.add(ks[1]!);
      added.push({ a: Math.min(o1, o2), b: Math.max(o1, o2), kind: e1.kind, w: e1.w });
      changed = true;
    }
    if (changed) list = [...list.filter((_, k) => !dead.has(k)), ...added];
  }
  return list;
}

/** Drop unused nodes and renumber. */
function compact(nodes: RoadNode[], edges: RoadEdge[]): RoadGraph {
  const used = new Set<number>();
  for (const e of edges) { used.add(e.a); used.add(e.b); }
  const map = new Map<number, number>();
  const out: RoadNode[] = [];
  nodes.forEach((n, i) => { if (used.has(i)) { map.set(i, out.length); out.push(n); } });
  const seen = new Set<string>();
  const es: RoadEdge[] = [];
  for (const e of edges) {
    const a = map.get(e.a)!, b = map.get(e.b)!;
    if (a === b) continue;
    const k = `${Math.min(a, b)}:${Math.max(a, b)}`;
    if (seen.has(k)) continue;
    seen.add(k);
    es.push({ a: Math.min(a, b), b: Math.max(a, b), kind: e.kind, w: e.w });
  }
  es.sort((p, q) => p.a - q.a || p.b - q.b);
  return { nodes: out, edges: es };
}

function closest(x: number, y: number, s: { ax: number; ay: number; bx: number; by: number }): { x: number; y: number; t: number } {
  const vx = s.bx - s.ax, vy = s.by - s.ay, l2 = vx * vx + vy * vy;
  const t = l2 > 0 ? Math.max(0, Math.min(1, ((x - s.ax) * vx + (y - s.ay) * vy) / l2)) : 0;
  return { x: s.ax + vx * t, y: s.ay + vy * t, t };
}

function intersect(a: Seg, b: Seg): { t: number; u: number } | undefined {
  const rx = a.bx - a.ax, ry = a.by - a.ay, sx = b.bx - b.ax, sy = b.by - b.ay;
  const den = rx * sy - ry * sx;
  if (Math.abs(den) < 1e-9) return undefined;
  const qx = b.ax - a.ax, qy = b.ay - a.ay;
  const t = (qx * sy - qy * sx) / den, u = (qx * ry - qy * rx) / den;
  if (t < -1e-6 || t > 1 + 1e-6 || u < -1e-6 || u > 1 + 1e-6) return undefined;
  return { t: Math.max(0, Math.min(1, t)), u: Math.max(0, Math.min(1, u)) };
}

/** Connected components of a road graph, largest first. */
export function components(gr: RoadGraph): number[][] {
  const adj: number[][] = gr.nodes.map(() => []);
  for (const e of gr.edges) { adj[e.a]!.push(e.b); adj[e.b]!.push(e.a); }
  const seen = new Uint8Array(gr.nodes.length);
  const out: number[][] = [];
  for (let i = 0; i < gr.nodes.length; i++) {
    if (seen[i]) continue;
    const comp: number[] = [];
    const q = [i];
    seen[i] = 1;
    while (q.length) { const n = q.pop()!; comp.push(n); for (const m of adj[n]!) if (!seen[m]) { seen[m] = 1; q.push(m); } }
    out.push(comp);
  }
  return out.sort((a, z) => z.length - a.length);
}

/**
 * Keep only the largest connected component: pieces the repair could not join
 * (a street stub walled in by a seal) stay carved in the tiles but are not roads
 * that traffic, the GPS or bots follow.
 */
export function mainComponent(gr: RoadGraph): RoadGraph {
  const comps = components(gr);
  if (comps.length <= 1) return gr;
  const keep = new Set(comps[0]);
  const map = new Map<number, number>();
  const nodes: RoadNode[] = [];
  gr.nodes.forEach((n, i) => { if (keep.has(i)) { map.set(i, nodes.length); nodes.push(n); } });
  const edges = gr.edges.filter((e) => keep.has(e.a)).map((e) => ({ ...e, a: map.get(e.a)!, b: map.get(e.b)! }));
  return { nodes, edges };
}
