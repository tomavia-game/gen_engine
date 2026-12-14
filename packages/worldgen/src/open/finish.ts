/**
 * Finishing an open area: slope-limited elevation, materials per tile, the
 * per-chunk decor budget, chunk indexes for streaming, and the `OpenArea` block.
 */
import { OPEN, Tile, slot, type Area, type DistrictInfo, type OpenArea, type Poi, type RoadGraph } from "@gen/spec";
import { S, type OpenGen } from "./gen";

/** Decor per chunk after thinning (docs/OPENWORLD.md: 60). */
export const DECOR_PER_CHUNK = 60;

/**
 * Walkable neighbours never differ in height by more than OPEN.maxStep: heights
 * are lowered (never raised) by a Dijkstra-like pass from the lowest tiles, so
 * roads cut through hills as ramps and clearings sit level.
 */
export function relaxElevation(g: OpenGen): void {
  const { N, elev } = g;
  const step = OPEN.maxStep;
  const walk = new Uint8Array(N * N);
  for (let i = 0; i < N * N; i++) walk[i] = g.tile[i] !== Tile.Solid && g.tile[i] !== Tile.Water ? 1 : 0;
  // Forward and backward sweeps until nothing changes: the same fixed point as a
  // Dijkstra from the lowest tiles, much cheaper on a grid.
  for (let iter = 0; iter < 256; iter++) {
    let changed = false;
    for (let y = 0; y < N; y++)
      for (let x = 0; x < N; x++) {
        const i = y * N + x;
        if (!walk[i]) continue;
        let e = elev[i]!;
        if (x > 0 && walk[i - 1] && elev[i - 1]! + step < e) e = elev[i - 1]! + step;
        if (y > 0 && walk[i - N] && elev[i - N]! + step < e) e = elev[i - N]! + step;
        e = Math.fround(e);
        if (e < elev[i]!) { elev[i] = e; changed = true; }
      }
    for (let y = N - 1; y >= 0; y--)
      for (let x = N - 1; x >= 0; x--) {
        const i = y * N + x;
        if (!walk[i]) continue;
        let e = elev[i]!;
        if (x < N - 1 && walk[i + 1] && elev[i + 1]! + step < e) e = elev[i + 1]! + step;
        if (y < N - 1 && walk[i + N] && elev[i + N]! + step < e) e = elev[i + N]! + step;
        e = Math.fround(e);
        if (e < elev[i]!) { elev[i] = e; changed = true; }
      }
    if (!changed) break;
  }
}

export function materials(g: OpenGen): void {
  const { N, b } = g;
  const park = slot.terrain("meadow", "floor");
  const floor = b.floor!;
  // Material index per district and tile class, created on first use (so the order
  // of `materials` follows the tiles, deterministically).
  const lut = g.districts.map(() => new Int32Array(40).fill(-1));
  const keyOf = (di: number, code: number): string => {
    const d = g.districts[di]!;
    const biome = d.region.biome;
    if (code === 32) return slot.terrain(biome, "roof");
    if (code === 33) return slot.terrain(biome, "wall");
    if (code === 34) return slot.terrain(biome, "sky");
    switch (code) {
      case S.Path: return slot.terrain(biome, "path");
      case S.Road: case S.Bridge: return slot.terrain(biome, g.hasVehicles ? "road" : "path");
      case S.Sidewalk: case S.Plaza: return slot.terrain(biome, d.urban ? "sidewalk" : "path");
      case S.Pier: return slot.terrain(biome, "platform");
      case S.Yard: case S.Park: return d.urban ? park : slot.terrain(biome, "floor");
      default: return slot.terrain(biome, "floor");
    }
  };
  const mat = (di: number, code: number) => {
    const t = lut[di]!;
    let v = t[code]!;
    if (v < 0) { v = b.material(keyOf(di, code)); t[code] = v; }
    return v;
  };
  for (let i = 0; i < N * N; i++) {
    const di = g.owner[i]!;
    const t = g.tile[i]!;
    const s = g.surf[i]!;
    b.tiles[i] = t;
    if (t === Tile.Solid || t === Tile.Low) {
      b.mat[i] = mat(di, s === S.Building ? 32 : 33);
      floor[i] = t === Tile.Low ? mat(di, S.Ground) : 0;
      continue;
    }
    b.mat[i] = 0;
    // An islands channel under a sky biome: the floor names the void (islands.ts).
    floor[i] = g.skyGap && t === Tile.Water && g.island?.[i] ? mat(di, 34) : mat(di, s);
  }
}

/** Keep at most DECOR_PER_CHUNK decor entries per chunk, by priority then order. */
export function thinDecor(g: OpenGen): void {
  const { b } = g;
  const c = OPEN.chunk;
  const cols = Math.ceil(g.N / c);
  const byChunk = new Map<number, number[]>();
  b.decor.forEach((d, k) => {
    const ci = Math.min(cols - 1, Math.max(0, Math.floor(d.y / c))) * cols + Math.min(cols - 1, Math.max(0, Math.floor(d.x / c)));
    (byChunk.get(ci) ?? byChunk.set(ci, []).get(ci)!).push(k);
  });
  const keep = new Uint8Array(b.decor.length);
  for (const list of byChunk.values()) {
    const sorted = [...list].sort((p, q) => (g.decoPri[q] ?? 0) - (g.decoPri[p] ?? 0) || p - q);
    for (const k of sorted.slice(0, DECOR_PER_CHUNK)) keep[k] = 1;
  }
  const decor = b.decor.filter((_, k) => keep[k]);
  const pri = g.decoPri.filter((_, k) => keep[k]);
  b.decor.length = 0;
  b.decor.push(...decor);
  g.decoPri.length = 0;
  g.decoPri.push(...pri);
}

export function assemble(g: OpenGen, roads: RoadGraph): Area {
  const { N, b } = g;
  const area = b.finish();
  area.id = "open";
  area.layout = "top_open";
  const c = OPEN.chunk;
  const cols = Math.ceil(N / c);
  const chunkOf = (x: number, y: number) => Math.min(cols - 1, Math.max(0, Math.floor(y / c))) * cols + Math.min(cols - 1, Math.max(0, Math.floor(x / c)));
  const chunkSpawns: number[][] = Array.from({ length: cols * cols }, () => []);
  const chunkDecor: number[][] = Array.from({ length: cols * cols }, () => []);
  area.spawns.forEach((s, k) => chunkSpawns[chunkOf(s.x, s.y)]!.push(k));
  area.decor.forEach((d, k) => chunkDecor[chunkOf(d.x, d.y)]!.push(k));
  const districts: DistrictInfo[] = g.districts.map((d) => ({
    regionId: d.id,
    name: d.region.name,
    biome: d.region.biome,
    palette: d.region.palette,
    style: d.style,
    center: { x: d.cx, y: d.cy },
    rect: { x: d.x0, y: d.y0, w: d.x1 - d.x0, h: d.y1 - d.y0 },
    safe: d.region.district?.safe ?? false,
    traffic: d.region.district?.traffic ?? 0,
    peds: d.region.district?.peds ?? 0,
  }));
  const pois: Poi[] = g.sites.map((s) => {
    const p: Poi = { id: s.id, kind: s.kind, name: s.name, x: r2(s.x), y: r2(s.y), district: g.districts[s.d]!.id, door: { x: r2(s.door.x), y: r2(s.door.y) } };
    if (s.interior) p.interior = s.interior;
    return p;
  });
  const elev = new Array<number>(N * N);
  for (let i = 0; i < N * N; i++) elev[i] = Math.round(g.elev[i]! * 100) / 100;
  const open: OpenArea = {
    chunk: c,
    districts,
    districtCell: g.cell,
    districtMap: Array.from(g.cellOwner),
    roads,
    pois,
    buildings: g.buildings,
    block: Array.from(g.block),
    elev,
    chunkSpawns,
    chunkDecor,
    safe: g.safe.map((s) => ({ x: r2(s.x), y: r2(s.y), r: s.r })),
  };
  area.open = open;
  return area;
}

const r2 = (v: number) => Math.round(v * 100) / 100;
