/**
 * A hand-built open world for tests, until the real generator (W1,
 * packages/worldgen/src/open) lands. It has the shape the sim relies on and nothing
 * more: one "open" area of OPEN.size tiles with a 4-tile solid border, districts laid
 * out on a grid (districtMap), a road every 32 tiles, small solid buildings between
 * roads, a POI and anchors (`<id>`, `door:<id>`) per landmark, NPCs and spec objects at
 * their landmarks, enemy camps per district, optional filler spawns, street lights,
 * chunk indexes, a safe circle at home, and one small area per other region and per
 * interior landmark, joined by exits.
 *
 * Not a generator: no seals, no terrain, no road graph beyond nodes at crossings. Other
 * open-world packages may use it for their own tests.
 */
import { OPEN, Tile, isOpenWorld, type Area, type Building, type BuiltWorld, type Decor, type DistrictInfo, type GameSpec, type Poi, type Spawn } from "@gen/spec";

export interface TestWorldOptions {
  /** Enemy camps per district (3 to 5 enemies each). Default 4. */
  camps?: number;
  /** Extra harmless spawns (breakable crates and pickups) per chunk, for load tests. Default 0. */
  filler?: number;
  /** Item id the filler pickups use; default the first item of the spec. */
  fillerItem?: string;
}

function rng(seed: number): () => number {
  let s = seed | 0 || 1;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const ROAD_EVERY = 32;
const ROAD_W = 4;

export function openTestWorld(spec: GameSpec, seed = 1, opts: TestWorldOptions = {}): BuiltWorld {
  if (!isOpenWorld(spec)) throw new Error("openTestWorld: spec has no open block");
  const rand = rng(seed * 7919 + 17);
  const N = OPEN.size[spec.open!.size];
  const tiles = new Array<number>(N * N).fill(Tile.Empty);
  const solid = (x: number, y: number) => (tiles[y * N + x] = Tile.Solid);
  const isRoad = (v: number) => v % ROAD_EVERY < ROAD_W;

  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (x < 4 || y < 4 || x >= N - 4 || y >= N - 4) solid(x, y);
  // Buildings between roads: two or three blocks per 32 x 32 lot.
  const buildings: Building[] = [];
  for (let by = 0; by < N; by += ROAD_EVERY) {
    for (let bx = 0; bx < N; bx += ROAD_EVERY) {
      const n = 2 + Math.floor(rand() * 2);
      for (let i = 0; i < n; i++) {
        const w = 4 + Math.floor(rand() * 6);
        const h = 3 + Math.floor(rand() * 5);
        const x0 = bx + ROAD_W + 2 + Math.floor(rand() * (ROAD_EVERY - ROAD_W - 4 - w));
        const y0 = by + ROAD_W + 2 + Math.floor(rand() * (ROAD_EVERY - ROAD_W - 4 - h));
        if (x0 + w >= N - 5 || y0 + h >= N - 5 || x0 < 5 || y0 < 5) continue;
        for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) solid(x, y);
        buildings.push({ rect: { x: x0, y: y0, w, h }, floors: 1 + Math.floor(rand() * 4), facade: "terrain:city:facade", roof: "terrain:city:roof" });
      }
    }
  }
  // Roads stay open.
  for (let y = 4; y < N - 4; y++) for (let x = 4; x < N - 4; x++) if (isRoad(x) || isRoad(y)) tiles[y * N + x] = Tile.Empty;

  // Districts on a grid.
  const regions = spec.regions.filter((r) => r.layout === "top_open");
  const k = regions.length;
  const cols = Math.ceil(Math.sqrt(k));
  const rows = Math.ceil(k / cols);
  const inner = N - 8;
  const dw = inner / cols;
  const dh = inner / rows;
  const districts: DistrictInfo[] = regions.map((r, i) => {
    const cx = i % cols;
    const cy = Math.floor(i / cols);
    const rect = { x: 4 + Math.round(cx * dw), y: 4 + Math.round(cy * dh), w: Math.round(dw), h: Math.round(dh) };
    return {
      regionId: r.id, name: r.name, biome: r.biome, palette: r.palette, style: r.district?.style ?? "wilds",
      center: { x: rect.x + rect.w / 2, y: rect.y + rect.h / 2 }, rect, safe: r.district?.safe ?? false,
      traffic: r.district?.traffic ?? 0, peds: r.district?.peds ?? 0,
    };
  });
  const cell = OPEN.districtCell;
  const mcols = Math.ceil(N / cell);
  const districtMap: number[] = [];
  for (let y = 0; y < mcols; y++) {
    for (let x = 0; x < mcols; x++) {
      const px = x * cell + cell / 2;
      const py = y * cell + cell / 2;
      const cx = Math.max(0, Math.min(cols - 1, Math.floor((px - 4) / dw)));
      const cy = Math.max(0, Math.min(rows - 1, Math.floor((py - 4) / dh)));
      districtMap.push(Math.min(k - 1, cy * cols + cx));
    }
  }
  const districtOf = (x: number, y: number) => {
    const i = districtMap[Math.floor(y / cell) * mcols + Math.floor(x / cell)] ?? 0;
    return districts[i]!;
  };

  const clear = (cx: number, cy: number, r: number) => {
    for (let y = Math.floor(cy - r); y <= cy + r; y++) for (let x = Math.floor(cx - r); x <= cx + r; x++) {
      if (x >= 4 && y >= 4 && x < N - 4 && y < N - 4) tiles[y * N + x] = Tile.Empty;
    }
  };
  const freeSpot = (rect: { x: number; y: number; w: number; h: number }): { x: number; y: number } => {
    for (let t = 0; t < 200; t++) {
      const x = Math.floor(rect.x + 2 + rand() * (rect.w - 4));
      const y = Math.floor(rect.y + 2 + rand() * (rect.h - 4));
      if (x >= 5 && y >= 5 && x < N - 5 && y < N - 5 && tiles[y * N + x] === Tile.Empty) return { x: x + 0.5, y: y + 0.5 };
    }
    return { x: rect.x + rect.w / 2, y: rect.y + rect.h / 2 };
  };

  const anchors: Record<string, { x: number; y: number }> = {};
  const pois: Poi[] = [];
  const spawns: Spawn[] = [];
  const exits: Area["exits"] = [];
  const extra: Area[] = [];
  let uid = 0;
  const push = (sp: Omit<Spawn, "uid">) => spawns.push({ ...sp, uid: `${sp.kind[0]}${uid++}` } as Spawn);

  // POIs on the roads of their district.
  regions.forEach((r, i) => {
    const d = districts[i]!;
    r.landmarks.forEach((l, j) => {
      // A road crossing inside the district, offset so landmarks do not overlap.
      const gx = Math.floor((d.rect.x + ROAD_EVERY) / ROAD_EVERY) * ROAD_EVERY + 2;
      const gy = Math.floor((d.rect.y + ROAD_EVERY) / ROAD_EVERY) * ROAD_EVERY + 2;
      const x = Math.min(d.rect.x + d.rect.w - 4, gx + (j % 2) * ROAD_EVERY + (j >> 1) * 10) + 0.5;
      const y = Math.min(d.rect.y + d.rect.h - 4, gy + (j >> 2) * ROAD_EVERY) + 0.5;
      clear(x, y, 3);
      anchors[l.id] = { x, y };
      anchors[`door:${l.id}`] = { x, y };
      const poi: Poi = { id: l.id, kind: l.poi ?? "landmark", name: l.name, x, y, district: r.id, door: { x, y } };
      if (l.interior) {
        const id = `int_${l.id}`;
        poi.interior = id;
        extra.push(room(id, r.id, "top_interior", "open", `door:${l.id}`));
        exits.push({ id: `to_${id}`, rect: { x: x + 1, y: y - 0.5, w: 1, h: 1 }, toArea: id, toAnchor: "from:open" });
      }
      pois.push(poi);
    });
  });

  const home = spec.open!.home;
  const homeAt = anchors[home] ?? { x: districts[0]!.center.x, y: districts[0]!.center.y };
  anchors.start = { x: homeAt.x - 2, y: homeAt.y };
  clear(anchors.start.x, anchors.start.y, 1);

  // Other regions: a small area each, its door in the district it connects from.
  for (const r of spec.regions) {
    if (r.layout === "top_open") continue;
    const from = regions.find((d) => d.connections.some((c) => c.to === r.id)) ?? regions.find((d) => r.connections.some((c) => c.to === d.id));
    const d = districts.find((x) => x.regionId === from?.id) ?? districts[0]!;
    const at = freeSpot(d.rect);
    clear(at.x, at.y, 2);
    anchors[`door:${r.id}`] = { x: at.x, y: at.y };
    exits.push({ id: `to_${r.id}`, rect: { x: at.x + 1, y: at.y - 0.5, w: 1, h: 1 }, toArea: r.id, toAnchor: "from:open" });
    const a = room(r.id, r.id, r.layout, r.layout === "top_interior" ? "open" : undefined, `door:${r.id}`);
    if (r.boss) a.spawns.push({ uid: "b0", kind: "boss", ref: r.boss, x: a.w / 2, y: 5 });
    extra.push(a);
  }

  // NPCs and spec objects at their landmarks (or in their own area).
  const near = (x: number, y: number, i: number) => ({ x: x + ((i % 3) - 1) * 1.5, y: y + 1.5 + Math.floor(i / 3) });
  let ni = 0;
  for (const n of spec.npcs) {
    const a = anchors[n.at] ?? (regions.some((r) => r.id === n.region) ? districts.find((d) => d.regionId === n.region)?.center : undefined);
    if (a) push({ kind: "npc", ref: n.id, ...near(a.x, a.y, ni++) });
    else extra.find((x) => x.regionId === n.region)?.spawns.push({ uid: `n_${n.id}`, kind: "npc", ref: n.id, x: 6, y: 6 });
  }
  for (const o of spec.objects) {
    const a = anchors[o.at];
    if (a) push({ kind: "object", ref: o.id, ...near(a.x, a.y, ni++) });
  }

  // Enemy camps away from home.
  const camps = opts.camps ?? 4;
  regions.forEach((r, i) => {
    const d = districts[i]!;
    const mix = r.enemies.filter((m) => m.when !== "night");
    if (!mix.length || d.safe) return;
    for (let c = 0; c < camps; c++) {
      const at = freeSpot(d.rect);
      if ((at.x - homeAt.x) ** 2 + (at.y - homeAt.y) ** 2 < 30 * 30) continue;
      const n = 3 + Math.floor(rand() * 3);
      for (let e = 0; e < n; e++) {
        const m = mix[Math.floor(rand() * mix.length)]!;
        const x = Math.floor(at.x + (rand() * 6 - 3)) + 0.5;
        const y = Math.floor(at.y + (rand() * 6 - 3)) + 0.5;
        if (tiles[Math.floor(y) * N + Math.floor(x)] !== Tile.Empty) continue;
        push({ kind: "enemy", ref: m.enemy, x, y });
      }
    }
  });

  // Filler for load tests: harmless objects and pickups in every chunk.
  const filler = opts.filler ?? 0;
  const item = opts.fillerItem ?? spec.items[0]?.id ?? "";
  if (filler > 0) {
    for (let cy = 0; cy < N; cy += OPEN.chunk) {
      for (let cx = 0; cx < N; cx += OPEN.chunk) {
        for (let i = 0; i < filler; i++) {
          const at = freeSpot({ x: cx, y: cy, w: OPEN.chunk, h: OPEN.chunk });
          if (i % 2 === 0 || !item) push({ kind: "object", ref: "crate", objectType: "breakable", x: at.x, y: at.y });
          else push({ kind: "pickup", ref: item, x: at.x, y: at.y });
        }
      }
    }
  }

  // Street lights along the roads.
  const decor: Decor[] = [];
  for (let y = ROAD_EVERY; y < N - 4; y += ROAD_EVERY) for (let x = 8; x < N - 8; x += 8) decor.push({ key: "prop:city:lamp", x: x + 0.5, y: y - 0.5, layer: "mid", scale: 1, flip: false, light: { r: 4, color: "#ffd890" } });

  // Chunk indexes.
  const ch = OPEN.chunk;
  const ccols = Math.ceil(N / ch);
  const chunkSpawns: number[][] = Array.from({ length: ccols * ccols }, () => []);
  const chunkDecor: number[][] = Array.from({ length: ccols * ccols }, () => []);
  spawns.forEach((s, i) => chunkSpawns[Math.floor(s.y / ch) * ccols + Math.floor(s.x / ch)]!.push(i));
  decor.forEach((s, i) => chunkDecor[Math.floor(s.y / ch) * ccols + Math.floor(s.x / ch)]!.push(i));

  // Road graph: nodes at crossings, edges between neighbours.
  const nodes: { x: number; y: number }[] = [];
  const edges: { a: number; b: number; kind: "street"; w: number }[] = [];
  const nIdx = (x: number, y: number) => y * ccols + x;
  for (let y = 0; y < ccols; y++) for (let x = 0; x < ccols; x++) nodes.push({ x: x * ROAD_EVERY + 2, y: y * ROAD_EVERY + 2 });
  for (let y = 0; y < ccols; y++) {
    for (let x = 0; x < ccols; x++) {
      if (x + 1 < ccols) edges.push({ a: nIdx(x, y), b: nIdx(x + 1, y), kind: "street", w: ROAD_W });
      if (y + 1 < ccols) edges.push({ a: nIdx(x, y), b: nIdx(x, y + 1), kind: "street", w: ROAD_W });
    }
  }

  const startDistrict = districtOf(anchors.start.x, anchors.start.y);
  const open: Area = {
    id: "open", regionId: startDistrict.regionId, view: "top", layout: "top_open", w: N, h: N, tiles, mat: new Array(N * N).fill(0),
    materials: [{ key: "" }], rooms: [], spawns, decor, anchors, exits, biome: startDistrict.biome, palette: startDistrict.palette,
    lighting: "day", weather: "none", backdrop: [], route: [],
    open: {
      chunk: ch, districts, districtCell: cell, districtMap, roads: { nodes, edges }, pois, buildings, block: new Array(N * N).fill(0),
      chunkSpawns, chunkDecor, safe: [{ x: homeAt.x, y: homeAt.y, r: 10 }],
    },
  };
  const areas: Record<string, Area> = { open };
  for (const a of extra) areas[a.id] = a;
  return { seed, areas, startArea: "open", startAnchor: "start", blocks: [""] };
}

/** A walled 20 x 14 room with an exit back to the open area. */
function room(id: string, region: string, layout: string, parent: string | undefined, backAnchor: string): Area {
  const w = 20;
  const h = 14;
  const tiles: number[] = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) tiles.push(x === 0 || y === 0 || x === w - 1 || y === h - 1 ? Tile.Solid : Tile.Empty);
  const a: Area = {
    id, regionId: region, view: "top", layout, w, h, tiles, mat: new Array(w * h).fill(0), materials: [{ key: "" }], rooms: [], spawns: [],
    decor: [], anchors: { "from:open": { x: w / 2, y: h - 3 }, start: { x: w / 2, y: h - 3 } },
    exits: [{ id: "out", rect: { x: w / 2 - 1, y: h - 2, w: 2, h: 1 }, toArea: "open", toAnchor: backAnchor }],
    biome: "city", palette: "", lighting: "interior", weather: "none", backdrop: [], route: [],
  };
  if (parent) a.parent = parent;
  return a;
}
