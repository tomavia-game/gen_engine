/**
 * Roads: urban street grids, arterials between districts and paths in the wilds.
 *
 * Urban districts are cut by two avenues through their centre and then by a
 * seeded binary space partition of each quarter, clipped to the district's
 * cells; the leaves become city blocks. Arterials join the centres of connected
 * districts (through the crossing when one side is sealed), routed by A* that
 * prefers existing roads, so they follow avenues and only cut new road where
 * the network does not reach. Natural districts get paths: a minimum spanning
 * tree over their sites and crossings plus a few extra loops.
 *
 * Every road is kept as a segment list (`OpenGen.segs`) as well as carved into
 * tiles; the road graph is built from the segments.
 */
import { GEN_PATH_WIDTH, OPEN, Tile, VEHICLE } from "@gen/spec";
import { route, type RouteOpts } from "./astar";
import { S, dist, type District, type OpenGen, type RoadKind, type Seg } from "./gen";
import { styleOf } from "./styles";
import { segDist } from "./terrain";

const PATH_SLACK = 0.3;

/** Road kind and width for a role, given whether the game has vehicles. */
export function roadOf(g: OpenGen, role: "avenue" | "street" | "lane" | "path" | "trail"): { kind: RoadKind; w: number } {
  const R = OPEN.road;
  if (!g.hasVehicles) return role === "path" ? { kind: "path", w: R.path } : { kind: "path", w: 3 };
  if (role === "avenue") return { kind: "avenue", w: R.avenue };
  if (role === "street") return { kind: "street", w: R.street };
  if (role === "lane" || role === "trail") return { kind: "path", w: 3 };
  return { kind: "path", w: R.path };
}

/** Carve a segment into the tiles and remember it. Never cuts the world's edge, barriers, buildings or gates. */
export function carveSeg(g: OpenGen, s: Seg, record = true): void {
  const { N } = g;
  const hw = s.w / 2;
  const paved = s.kind === "street" || s.kind === "avenue";
  const side = paved ? OPEN.road.sidewalk : 0;
  const r = hw + side + 1;
  for (let y = Math.floor(Math.min(s.ay, s.by) - r); y <= Math.max(s.ay, s.by) + r; y++)
    for (let x = Math.floor(Math.min(s.ax, s.bx) - r); x <= Math.max(s.ax, s.bx) + r; x++) {
      if (!g.inner(x, y)) continue;
      const i = y * N + x;
      const su = g.surf[i]!;
      if (su === S.Border || su === S.Building || (su === S.Barrier && !g.corridor[i]) || g.block[i] || gateCell(g, i)) continue;
      const { dd } = segDist(x + 0.5, y + 0.5, s.ax, s.ay, s.bx, s.by);
      if (dd <= hw) {
        if (g.tile[i] === Tile.Water || su === S.Bridge) { g.setGround(i, S.Bridge); g.elev[i] = Math.max(g.elev[i]!, 1); }
        else if (su === S.Road && !paved) continue;
        else g.setGround(i, paved ? S.Road : su === S.Road ? S.Road : S.Path);
        g.keep[i] = 1;
        if (dd <= 1.1) g.net[i] = 1;
      } else if (dd <= hw + side && g.urbanAt(i)) {
        if (g.tile[i] === Tile.Water || su === S.Road || su === S.Bridge || su === S.Path || su === S.Sidewalk) continue;
        g.setGround(i, S.Sidewalk);
        g.keep[i] = 1;
      }
    }
  if (record) g.segs.push(s);
}

export function widenPaths(g: OpenGen): void {
  if (!g.hasVehicles || (g.spec.meta.gen ?? 1) < GEN_PATH_WIDTH) return;
  const { N } = g;
  const kinds = (g.spec.vehicles ?? []).filter((v) => v.kind !== "boat").map((v) => VEHICLE.kind[v.kind as keyof typeof VEHICLE.kind]);
  const half = Math.max(0, ...kinds.map((k) => (k.w + k.h) / 2)) / 2 + PATH_SLACK;
  for (const s of g.segs) {
    if (s.kind === "water") continue;
    const n = Math.max(1, Math.ceil(dist(s.ax, s.ay, s.bx, s.by) / 0.25));
    for (let k = 0; k <= n; k++) {
      const px = s.ax + ((s.bx - s.ax) * k) / n, py = s.ay + ((s.by - s.ay) * k) / n;
      if (!g.inner(Math.floor(px), Math.floor(py))) continue;
      const own = g.owner[Math.floor(py) * N + Math.floor(px)];
      for (let y = Math.floor(py - half); y <= Math.floor(py + half); y++)
        for (let x = Math.floor(px - half); x <= Math.floor(px + half); x++) {
          const i = y * N + x;
          if (!g.inner(x, y) || g.owner[i] !== own || g.corridor[i] || gateCell(g, i) || g.block[i] || g.island?.[i]) continue;
          if (g.tile[i] === Tile.Water && g.surf[i] === S.Water) { g.setGround(i, S.Bridge); g.elev[i] = Math.max(g.elev[i]!, 1); }
          else if (g.tile[i] === Tile.Solid && g.surf[i] === S.Cliff) g.setGround(i, S.Path);
          else if (g.surf[i] !== S.Ground && g.surf[i] !== S.Forest) continue;
          g.keep[i] = 1;
        }
    }
  }
}

const gateCell = (g: OpenGen, i: number) => g.gate[i] === 1;

/* ------------------------------------------------------------- urban grid */

export function urbanStreets(g: OpenGen, d: District): void {
  const st = styleOf(d).urban;
  if (!st) return;
  const rng = g.rng.fork("streets", d.id);
  const village = d.style === "village";
  // A village is a crossroads with a small built core; fields and woods around it.
  const av = roadOf(g, village ? "street" : "avenue");
  const stw = roadOf(g, "street");
  const lane = roadOf(g, "lane");
  const cx = Math.round(d.cx), cy = Math.round(d.cy);
  const core = village ? 22 + 4 * (d.region.district?.density ?? 3) : Infinity;
  const x0 = Math.max(d.x0, cx - core), y0 = Math.max(d.y0, cy - core), x1 = Math.min(d.x1, cx + core), y1 = Math.min(d.y1, cy + core);
  const half = Math.floor(av.w / 2);
  // The two avenues through the centre (a village's main roads run the whole district).
  addClipped(g, d, cx, d.y0, cx, d.y1, av.kind, av.w);
  addClipped(g, d, d.x0, cy, d.x1, cy, av.kind, av.w);
  const quads = [
    { x: x0, y: y0, w: cx - half - x0, h: cy - half - y0 },
    { x: cx + av.w - half, y: y0, w: x1 - (cx + av.w - half), h: cy - half - y0 },
    { x: x0, y: cy + av.w - half, w: cx - half - x0, h: y1 - (cy + av.w - half) },
    { x: cx + av.w - half, y: cy + av.w - half, w: x1 - (cx + av.w - half), h: y1 - (cy + av.w - half) },
  ];
  const [minB, maxB] = st.block;
  const split = (r: { x: number; y: number; w: number; h: number }, depth: number) => {
    if (r.w < 4 || r.h < 4) return;
    const narrow = st.lanes && depth >= 2;
    const road = narrow ? lane : stw;
    const vertical = r.w >= r.h;
    const len = vertical ? r.w : r.h;
    const mustSplit = Math.max(r.w, r.h) > maxB;
    if (!mustSplit || len < 2 * minB + road.w) {
      g.leaves.push({ d: d.idx, ...r });
      return;
    }
    const pos = rng.int(minB, len - minB - road.w);
    const c = pos + Math.floor(road.w / 2);
    if (vertical) {
      addClipped(g, d, r.x + c, r.y, r.x + c, r.y + r.h, road.kind, road.w);
      split({ x: r.x, y: r.y, w: pos, h: r.h }, depth + 1);
      split({ x: r.x + pos + road.w, y: r.y, w: r.w - pos - road.w, h: r.h }, depth + 1);
    } else {
      addClipped(g, d, r.x, r.y + c, r.x + r.w, r.y + c, road.kind, road.w);
      split({ x: r.x, y: r.y, w: r.w, h: pos }, depth + 1);
      split({ x: r.x, y: r.y + pos + road.w, w: r.w, h: r.h - pos - road.w }, depth + 1);
    }
  };
  for (const q of quads) split(q, 0);
}

/** An axis-aligned street clipped to the district: carved and recorded where it runs on its land. */
function addClipped(g: OpenGen, d: District, ax: number, ay: number, bx: number, by: number, kind: RoadKind, w: number): void {
  const { N } = g;
  const horiz = ay === by;
  const n = horiz ? Math.abs(bx - ax) : Math.abs(by - ay);
  const ok = (k: number): number => {
    const x = horiz ? Math.min(ax, bx) + k : ax, y = horiz ? ay : Math.min(ay, by) + k;
    if (!g.inner(x, y)) return 0;
    const i = y * N + x;
    if (g.owner[i] !== d.idx) return 0;
    const s = g.surf[i]!;
    if (s === S.Border || s === S.Barrier || s === S.Cliff || g.gate[i]) return 0;
    return g.tile[i] === Tile.Water ? 2 : 1;
  };
  let k = 0;
  while (k < n) {
    while (k < n && ok(k) !== 1) k++;
    let e = k;
    // Short water runs are bridged; long ones end the street.
    for (;;) {
      while (e < n && ok(e) === 1) e++;
      let wEnd = e;
      while (wEnd < n && ok(wEnd) === 2) wEnd++;
      if (wEnd > e && wEnd - e <= 6 && wEnd < n && ok(wEnd) === 1) { e = wEnd; continue; }
      break;
    }
    if (e - k >= 6) {
      const s0 = Math.min(horiz ? ax : ay, horiz ? bx : by) + k, s1 = Math.min(horiz ? ax : ay, horiz ? bx : by) + e;
      const seg: Seg = horiz ? { ax: s0, ay: ay + 0.5, bx: s1, by: ay + 0.5, kind, w } : { ax: ax + 0.5, ay: s0, bx: ax + 0.5, by: s1, kind, w };
      if (w % 2 === 0) { if (horiz) { seg.ay -= 0.5; seg.by -= 0.5; } else { seg.ax -= 0.5; seg.bx -= 0.5; } }
      carveSeg(g, seg);
    }
    k = e + 1;
  }
}

/* -------------------------------------------------------------- arterials */

const urbanGround = 7, wildGround = 3;

/** Route and carve a road between two points: only the parts off the existing network become new segments. */
export function connect(g: OpenGen, ax: number, ay: number, bx: number, by: number, o: RouteOpts, kind: RoadKind, w: number, smooth: boolean, fresh = false): boolean {
  const path = route(g, ax, ay, bx, by, o);
  if (!path) return false;
  // Exact end points so the road meets the place it was asked to reach.
  path[0] = { x: ax, y: ay, road: path[0]!.road };
  path[path.length - 1] = { x: bx, y: by, road: path[path.length - 1]!.road };
  const L = path.length;
  const isNew = (i: number) => fresh || !path[i]!.road || i === 0 || i === L - 1;
  let k = 0;
  while (k < L) {
    if (!isNew(k)) { k++; continue; }
    let e = k;
    while (e < L && isNew(e)) e++;
    // Include one network cell on each side so the new piece joins it.
    const lo = Math.max(0, k - 1), hi = Math.min(L - 1, e);
    let pts = path.slice(lo, hi + 1).map((p) => ({ x: p.x, y: p.y }));
    // Where the piece meets the network, end exactly on an existing road's centreline.
    if (lo < k) pts[0] = onNetwork(g, pts[0]!);
    if (hi >= e && hi < L) pts[pts.length - 1] = onNetwork(g, pts[pts.length - 1]!);
    if (pts.length >= 2) {
      pts = simplify(pts, 1.1);
      if (smooth) pts = chaikin(pts, 2);
      for (let i = 1; i < pts.length; i++) {
        const a = pts[i - 1]!, b = pts[i]!;
        if (dist(a.x, a.y, b.x, b.y) < 0.5) continue;
        carveSeg(g, { ax: a.x, ay: a.y, bx: b.x, by: b.y, kind, w });
      }
    }
    k = e;
  }
  return true;
}

/** The nearest point on an existing road's centreline within a few tiles, or the point itself. */
export function onNetwork(g: OpenGen, p: { x: number; y: number }): { x: number; y: number } {
  let best = p, bd = 5;
  for (const s of g.segs) {
    if (Math.min(s.ax, s.bx) - 5 > p.x || Math.max(s.ax, s.bx) + 5 < p.x || Math.min(s.ay, s.by) - 5 > p.y || Math.max(s.ay, s.by) + 5 < p.y) continue;
    const vx = s.bx - s.ax, vy = s.by - s.ay, l2 = vx * vx + vy * vy;
    const t = l2 > 0 ? Math.max(0, Math.min(1, ((p.x - s.ax) * vx + (p.y - s.ay) * vy) / l2)) : 0;
    const q = { x: s.ax + vx * t, y: s.ay + vy * t };
    const d = dist(p.x, p.y, q.x, q.y);
    if (d < bd) { bd = d; best = q; }
  }
  return best;
}

export function arterials(g: OpenGen, conns: { a: number; b: number }[]): void {
  for (const c of conns) {
    const A = g.districts[c.a]!, B = g.districts[c.b]!;
    const kind = A.urban || B.urban ? roadOf(g, "avenue") : roadOf(g, "trail");
    const ground = A.urban && B.urban ? urbanGround : wildGround;
    const cr = g.crossings.find((x) => (x.d === c.a && x.q === c.b) || (x.d === c.b && x.q === c.a));
    const smooth = !A.urban && !B.urban;
    if (cr) {
      const D = g.districts[cr.d]!, Q = g.districts[cr.q]!;
      // The road through the crossing first (it never cuts the gate cells), then both sides join it.
      if (cr.kind === "channel") g.segs.push({ ax: cr.outer.x, ay: cr.outer.y, bx: cr.inner.x, by: cr.inner.y, kind: "water", w: OPEN.road.water });
      else carveSeg(g, { ax: cr.outer.x, ay: cr.outer.y, bx: cr.inner.x, by: cr.inner.y, kind: kind.kind, w: Math.min(kind.w, cr.width) });
      connect(g, Q.cx, Q.cy, cr.outer.x, cr.outer.y, { allowed: new Set([Q.idx]), ground: Q.urban ? urbanGround : wildGround }, kind.kind, kind.w, !Q.urban);
      connect(g, cr.inner.x, cr.inner.y, D.cx, D.cy, { allowed: new Set([D.idx]), ground: D.urban ? urbanGround : wildGround }, kind.kind, kind.w, !D.urban);
    } else {
      connect(g, A.cx, A.cy, B.cx, B.cy, { allowed: new Set([A.idx, B.idx]), ground }, kind.kind, kind.w, smooth);
    }
  }
}

/* ------------------------------------------------------------------ paths */

/** Paths joining the given points of one district: a minimum spanning tree plus about 20% extra edges. */
export function pathNetwork(g: OpenGen, d: District, pts: { x: number; y: number }[], role: "path" | "trail" = "path"): void {
  if (pts.length < 2) return;
  const n = pts.length;
  const inTree = new Uint8Array(n);
  const best = new Float64Array(n).fill(Infinity);
  const par = new Int32Array(n).fill(-1);
  best[0] = 0;
  const edges: [number, number][] = [];
  for (let k = 0; k < n; k++) {
    let u = -1;
    for (let i = 0; i < n; i++) if (!inTree[i] && (u < 0 || best[i]! < best[u]!)) u = i;
    inTree[u] = 1;
    if (par[u]! >= 0) edges.push([par[u]!, u]);
    for (let v = 0; v < n; v++) {
      if (inTree[v]) continue;
      const dd = dist(pts[u]!.x, pts[u]!.y, pts[v]!.x, pts[v]!.y);
      if (dd < best[v]!) { best[v] = dd; par[v] = u; }
    }
  }
  const mean = edges.reduce((s, [a, b]) => s + dist(pts[a]!.x, pts[a]!.y, pts[b]!.x, pts[b]!.y), 0) / Math.max(1, edges.length);
  const extra: [number, number, number][] = [];
  for (let a = 0; a < n; a++)
    for (let b = a + 1; b < n; b++) {
      if (edges.some(([p, q]) => (p === a && q === b) || (p === b && q === a))) continue;
      const dd = dist(pts[a]!.x, pts[a]!.y, pts[b]!.x, pts[b]!.y);
      if (dd < mean * 1.6) extra.push([a, b, dd]);
    }
  extra.sort((p, q) => p[2] - q[2] || p[0] - q[0] || p[1] - q[1]);
  const want = Math.max(edges.length >= 3 ? 1 : 0, Math.round(edges.length * 0.2));
  for (const [a, b] of extra.slice(0, want)) edges.push([a, b]);
  const r = roadOf(g, role);
  for (const [a, b] of edges) connect(g, pts[a]!.x, pts[a]!.y, pts[b]!.x, pts[b]!.y, { allowed: new Set([d.idx]), ground: wildGround }, r.kind, r.w, true);
}

/* -------------------------------------------------------------- polylines */

/** Ramer-Douglas-Peucker simplification. */
export function simplify(pts: { x: number; y: number }[], eps: number): { x: number; y: number }[] {
  if (pts.length < 3) return pts;
  const keep = new Uint8Array(pts.length);
  keep[0] = 1;
  keep[pts.length - 1] = 1;
  const stack: [number, number][] = [[0, pts.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop()!;
    let bi = -1, bd = eps;
    for (let i = a + 1; i < b; i++) {
      const { dd } = segDist(pts[i]!.x, pts[i]!.y, pts[a]!.x, pts[a]!.y, pts[b]!.x, pts[b]!.y);
      if (dd > bd) { bd = dd; bi = i; }
    }
    if (bi > 0) { keep[bi] = 1; stack.push([a, bi], [bi, b]); }
  }
  return pts.filter((_, i) => keep[i]);
}

/** Corner cutting: curves out of a polyline, ends fixed. */
export function chaikin(pts: { x: number; y: number }[], iters: number): { x: number; y: number }[] {
  let p = pts;
  for (let k = 0; k < iters && p.length >= 3; k++) {
    const out = [p[0]!];
    for (let i = 0; i < p.length - 1; i++) {
      const a = p[i]!, b = p[i + 1]!;
      if (i > 0) out.push({ x: a.x * 0.75 + b.x * 0.25, y: a.y * 0.75 + b.y * 0.25 });
      if (i < p.length - 2) out.push({ x: a.x * 0.25 + b.x * 0.75, y: a.y * 0.25 + b.y * 0.75 });
    }
    out.push(p[p.length - 1]!);
    p = out;
  }
  return p;
}
