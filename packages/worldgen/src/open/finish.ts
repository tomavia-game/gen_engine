/**
 * Finishing an open area: slope-limited elevation, materials per tile, the
 * per-chunk decor budget, chunk indexes for streaming, and the `OpenArea` block.
 */
import { OPEN, Tile, slot, type Area, type DistrictInfo, type OpenArea, type Poi, type RoadGraph } from "@gen/spec";
import { Heap } from "./astar";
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
  const walk = (i: number) => g.tile[i] !== Tile.Solid && g.tile[i] !== Tile.Water;
  const heap = new Heap();
  for (let i = 0; i < N * N; i++) if (walk(i)) heap.push(i, elev[i]!);
  const done = new Uint8Array(N * N);
  while (heap.size) {
    const i = heap.pop();
    if (done[i]) continue;
    done[i] = 1;
    const e = elev[i]!;
    const x = i % N;
    for (const j of [x > 0 ? i - 1 : -1, x < N - 1 ? i + 1 : -1, i - N, i + N]) {
      if (j < 0 || j >= N * N || done[j] || !walk(j)) continue;
      if (elev[j]! > e + step) { elev[j] = e + step; heap.push(j, elev[j]!); }
    }
  }
}

export function materials(g: OpenGen): void {
  const { N, b } = g;
  const cache = new Map<string, number>();
  const m = (key: string) => { let v = cache.get(key); if (v === undefined) { v = b.material(key); cache.set(key, v); } return v; };
  const park = slot.terrain("meadow", "floor");
  const floor = b.floor!;
  for (let i = 0; i < N * N; i++) {
    const d = g.district(i);
    const biome = d.region.biome;
    const t = g.tile[i]!;
    const s = g.surf[i]!;
    b.tiles[i] = t;
    if (t === Tile.Solid || t === Tile.Low) {
      b.mat[i] = m(slot.terrain(biome, s === S.Building ? "roof" : "wall"));
      floor[i] = 0;
      if (t === Tile.Low) floor[i] = m(slot.terrain(biome, "floor"));
      continue;
    }
    b.mat[i] = 0;
    let part: Parameters<typeof slot.terrain>[1] = "floor";
    let key = "";
    switch (s) {
      case S.Path: part = "path"; break;
      case S.Road: part = g.hasVehicles ? "road" : "path"; break;
      case S.Bridge: part = g.hasVehicles ? "road" : "path"; break;
      case S.Sidewalk: case S.Plaza: part = d.urban ? "sidewalk" : "path"; break;
      case S.Pier: part = "platform"; break;
      case S.Yard: case S.Park: key = d.urban ? park : ""; break;
      default: part = "floor";
    }
    floor[i] = m(key || slot.terrain(biome, part));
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
