/**
 * Terrain: the impassable ring, elevation, cliffs and water.
 *
 * Elevation is fractal value noise scaled per district style (blended across
 * district borders so relief changes gradually); highlands are terraced into
 * plateaus whose edges become Solid cliffs. Water per district: a coast along
 * the map edges it touches, a lake (or several ponds in a swamp), or a river
 * across it. Everything else starts as walkable ground of its district.
 */
import { Tile } from "@gen/spec";
import { noiseField, valueNoise } from "./noise";
import { BORDER, N4, S, dist, type District, type OpenGen } from "./gen";
import { borderKind, styleOf } from "./styles";

/** Distance in tiles (4-neighbour steps) from each tile to the nearest tile of another district. */
export function borderDistance(g: OpenGen): Int16Array {
  const { N, owner } = g;
  const out = new Int16Array(N * N).fill(-1);
  const q = new Int32Array(N * N);
  let tail = 0;
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const i = y * N + x, o = owner[i];
      if ((x > 0 && owner[i - 1] !== o) || (x < N - 1 && owner[i + 1] !== o) || (y > 0 && owner[i - N] !== o) || (y < N - 1 && owner[i + N] !== o)) { out[i] = 0; q[tail++] = i; }
    }
  for (let h = 0; h < tail; h++) {
    const i = q[h]!;
    const x = i % N, y = (i - x) / N;
    for (const [dx, dy] of N4) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= N || ny >= N) continue;
      const j = ny * N + nx;
      if (out[j]! < 0 && owner[j] === owner[i]) { out[j] = out[i]! + 1; q[tail++] = j; }
    }
  }
  for (let i = 0; i < out.length; i++) if (out[i]! < 0) out[i] = 999;
  return out;
}

/** Per-tile value bilinearly interpolated from a per-district quantity at cell centres. */
function cellBlend(g: OpenGen, per: (d: District) => number): Float32Array {
  const { N, cols, cell } = g;
  const cv = new Float32Array(cols * cols);
  for (let i = 0; i < cv.length; i++) cv[i] = per(g.districts[g.cellOwner[i]!]!);
  const out = new Float32Array(N * N);
  for (let y = 0; y < N; y++) {
    const fy = Math.max(0, Math.min(cols - 1.0001, (y + 0.5) / cell - 0.5));
    const cy = Math.floor(fy), ty = fy - cy;
    for (let x = 0; x < N; x++) {
      const fx = Math.max(0, Math.min(cols - 1.0001, (x + 0.5) / cell - 0.5));
      const cx = Math.floor(fx), tx = fx - cx;
      const a = cv[cy * cols + cx]!, b = cv[cy * cols + cx + 1]!, c = cv[(cy + 1) * cols + cx]!, d = cv[(cy + 1) * cols + cx + 1]!;
      out[y * N + x] = a + (b - a) * tx + (c - a) * ty + (a - b - c + d) * tx * ty;
    }
  }
  return out;
}

export function buildTerrain(g: OpenGen, bdist: Int16Array): void {
  const { N } = g;
  const rng = g.rng.fork("terrain");
  const seed = rng.int(1, 1 << 30);
  const h = noiseField(N, 64, seed);
  const amp = cellBlend(g, (d) => styleOf(d).amp);
  const terr = cellBlend(g, (d) => styleOf(d).terrace);
  const step = 2;
  for (let i = 0; i < N * N; i++) {
    let e = 1 + amp[i]! * h[i]!;
    const tw = terr[i]!;
    if (tw > 0) e += (Math.floor(e / step) * step - e) * tw;
    g.elev[i] = e;
  }
  // Cliffs: tiles standing well above a neighbour.
  for (let y = BORDER; y < N - BORDER; y++)
    for (let x = BORDER; x < N - BORDER; x++) {
      const i = y * N + x, e = g.elev[i]!;
      const lo = Math.min(g.elev[i - 1]!, g.elev[i + 1]!, g.elev[i - N]!, g.elev[i + N]!);
      if (e - lo > 1) g.setSolid(i, S.Cliff);
    }

  // The world's edge.
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      if (g.inner(x, y)) continue;
      const i = y * N + x;
      const kind = borderKind(g.district(i));
      if (kind === "sea") { g.tile[i] = Tile.Water; g.surf[i] = S.Water; g.elev[i] = 0; }
      else { g.tile[i] = Tile.Solid; g.surf[i] = kind === "forest" ? S.Forest : S.Border; }
    }

  for (const d of g.districts) {
    const water = d.region.district?.water ?? "none";
    const wr = rng.fork("water", d.id);
    if (water === "coast" || (water === "none" && d.style === "shore")) {
      if (d.edges.length) coast(g, d, bdist, wr);
      else lake(g, d, bdist, wr, 1);
    } else if (water === "lake") lake(g, d, bdist, wr, d.region.biome === "swamp" ? 3 : 1);
    else if (water === "river") river(g, d, bdist, wr);
  }
  shoreSlope(g);
}

function coast(g: OpenGen, d: District, bdist: Int16Array, rng: ReturnType<OpenGen["rng"]["fork"]>): void {
  const { N } = g;
  const seed = rng.int(1, 1 << 30);
  for (let y = BORDER; y < N - BORDER; y++)
    for (let x = BORDER; x < N - BORDER; x++) {
      const i = y * N + x;
      if (g.owner[i] !== d.idx) continue;
      let de = Infinity;
      for (const k of d.edges) de = Math.min(de, k === 0 ? y : k === 1 ? N - 1 - x : k === 2 ? N - 1 - y : x);
      const depth = (16 + 12 * valueNoise(x, y, 24, seed)) * Math.min(1, bdist[i]! / 16);
      if (de < depth) { g.tile[i] = Tile.Water; g.surf[i] = S.Water; g.elev[i] = 0; }
    }
}

function lake(g: OpenGen, d: District, bdist: Int16Array, rng: ReturnType<OpenGen["rng"]["fork"]>, count: number): void {
  const { N } = g;
  const seed = rng.int(1, 1 << 30);
  const centres: { x: number; y: number }[] = [];
  const area = d.cells * g.cell * g.cell;
  const R = Math.max(6, Math.min(20, Math.sqrt(area) * (count > 1 ? 0.09 : 0.16)));
  for (let k = 0; k < count; k++) {
    let best: { x: number; y: number } | undefined, bs = -Infinity;
    for (let t = 0; t < 60; t++) {
      const x = rng.int(d.x0, d.x1 - 1), y = rng.int(d.y0, d.y1 - 1);
      const i = y * N + x;
      if (g.owner[i] !== d.idx || bdist[i]! < R + 8) continue;
      const dc = dist(x, y, d.cx, d.cy);
      if (dc < R + 10) continue;
      let s = Math.min(dc, 40) + rng.range(0, 10);
      for (const c of centres) s += Math.min(dist(x, y, c.x, c.y), 2.5 * R) * 0.6;
      if (s > bs) { bs = s; best = { x, y }; }
    }
    if (best) centres.push(best);
  }
  for (const c of centres)
    for (let y = Math.floor(c.y - R * 1.6); y <= c.y + R * 1.6; y++)
      for (let x = Math.floor(c.x - R * 1.6); x <= c.x + R * 1.6; x++) {
        if (!g.inner(x, y)) continue;
        const i = y * N + x;
        if (g.owner[i] !== d.idx || bdist[i]! < 4) continue;
        const r = dist(x, y, c.x, c.y) / R + (valueNoise(x, y, 9, seed) - 0.5) * 0.7;
        if (r < 1) { g.tile[i] = Tile.Water; g.surf[i] = S.Water; g.elev[i] = 0; }
      }
}

/** Unit directions without trigonometry: the eight compass directions. */
const DIRS: [number, number][] = [[1, 0], [0.7071067811865476, 0.7071067811865476], [0, 1], [-0.7071067811865476, 0.7071067811865476]];

function river(g: OpenGen, d: District, bdist: Int16Array, rng: ReturnType<OpenGen["rng"]["fork"]>): void {
  const { N } = g;
  const seed = rng.int(1, 1 << 30);
  const [dx, dy] = rng.pick(DIRS);
  const px = -dy, py = dx;
  const off = rng.sign() * rng.range(12, 18);
  const ox = d.cx + px * off, oy = d.cy + py * off;
  const inD = (x: number, y: number) => g.inner(Math.floor(x), Math.floor(y)) && g.owner[Math.floor(y) * N + Math.floor(x)] === d.idx;
  if (!inD(ox, oy)) return;
  let t0 = 0, t1 = 0;
  while (t0 > -400 && inD(ox + dx * (t0 - 1), oy + dy * (t0 - 1))) t0--;
  while (t1 < 400 && inD(ox + dx * (t1 + 1), oy + dy * (t1 + 1))) t1++;
  if (t1 - t0 < 24) return;
  // Polyline with a meander from noise, perpendicular to the flow.
  const pts: { x: number; y: number; w: number }[] = [];
  const n = Math.max(8, Math.floor((t1 - t0) / 6));
  for (let k = 0; k <= n; k++) {
    const t = t0 + ((t1 - t0) * k) / n;
    const m = (valueNoise(t, 0, 28, seed) - 0.5) * 22 * Math.min(1, k / 2, (n - k) / 2);
    pts.push({ x: ox + dx * t + px * m, y: oy + dy * t + py * m, w: 3 + 2 * valueNoise(t, 7, 20, seed + 1) });
  }
  for (let k = 1; k < pts.length; k++) {
    const a = pts[k - 1]!, b = pts[k]!;
    const r = Math.max(a.w, b.w) / 2 + 1;
    for (let y = Math.floor(Math.min(a.y, b.y) - r); y <= Math.max(a.y, b.y) + r; y++)
      for (let x = Math.floor(Math.min(a.x, b.x) - r); x <= Math.max(a.x, b.x) + r; x++) {
        if (!g.inner(x, y)) continue;
        const i = y * N + x;
        if (g.owner[i] !== d.idx) continue;
        const { dd, t } = segDist(x + 0.5, y + 0.5, a.x, a.y, b.x, b.y);
        if (dd <= (a.w + (b.w - a.w) * t) / 2) { g.tile[i] = Tile.Water; g.surf[i] = S.Water; g.elev[i] = 0; }
      }
  }
  // A pond where the river ends inside the world, so it never just stops.
  for (const p of [pts[0]!, pts[pts.length - 1]!]) {
    if (!g.inner(Math.floor(p.x) - 6, Math.floor(p.y) - 6) || !g.inner(Math.floor(p.x) + 6, Math.floor(p.y) + 6)) continue;
    for (let y = Math.floor(p.y - 5); y <= p.y + 5; y++)
      for (let x = Math.floor(p.x - 5); x <= p.x + 5; x++) {
        if (!g.inner(x, y) || g.owner[y * N + x] !== d.idx || bdist[y * N + x]! < 3) continue;
        if (dist(x + 0.5, y + 0.5, p.x, p.y) < 4.5) { const i = y * N + x; g.tile[i] = Tile.Water; g.surf[i] = S.Water; g.elev[i] = 0; }
      }
  }
}

/** Distance from a point to a segment and the projection parameter (0..1). */
export function segDist(x: number, y: number, ax: number, ay: number, bx: number, by: number): { dd: number; t: number } {
  const vx = bx - ax, vy = by - ay;
  const l2 = vx * vx + vy * vy;
  let t = l2 > 0 ? ((x - ax) * vx + (y - ay) * vy) / l2 : 0;
  t = Math.max(0, Math.min(1, t));
  const qx = ax + vx * t - x, qy = ay + vy * t - y;
  return { dd: Math.sqrt(qx * qx + qy * qy), t };
}

/** Land falls gently to the water's edge. */
export function shoreSlope(g: OpenGen): void {
  const { N } = g;
  const dw = new Int16Array(N * N).fill(-1);
  const q = new Int32Array(N * N);
  let tail = 0;
  for (let i = 0; i < N * N; i++) if (g.tile[i] === Tile.Water) { dw[i] = 0; q[tail++] = i; }
  for (let h = 0; h < tail; h++) {
    const i = q[h]!;
    if (dw[i]! >= 10) continue;
    const x = i % N, y = (i - x) / N;
    for (const [ax, ay] of N4) {
      const nx = x + ax, ny = y + ay;
      if (nx < 0 || ny < 0 || nx >= N || ny >= N) continue;
      const j = ny * N + nx;
      if (dw[j]! < 0) { dw[j] = dw[i]! + 1; q[tail++] = j; }
    }
  }
  for (let i = 0; i < N * N; i++) if (dw[i]! > 0) g.elev[i] = Math.min(g.elev[i]!, 0.4 + dw[i]! * 0.4);
}
