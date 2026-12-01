/**
 * Hand-built open worlds for the HUD dev page, standing in for the world generator
 * (W1) until it lands: a city of five districts on a street grid with a coast, a river
 * and one bridge, and a survival vale with a lake, hills, forest and paths. Only what
 * the minimap and the map read is filled in (tiles, districts, roads, buildings,
 * points of interest, blocks); the sim never sees these.
 */
import { Tile, type Area, type Building, type BuiltWorld, type DistrictInfo, type GameSpec, type Poi, type RoadEdge, type RoadNode } from "@gen/spec";

const N = 192;
const CHUNK = 32;
const CELL = 8;

const hash = (x: number, y: number, s = 0) => {
  let h = Math.imul(x + s * 7919, 374761393) + Math.imul(y, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

interface Site {
  id: string;
  name: string;
  style: string;
  biome: string;
  center: { x: number; y: number };
}

function blankArea(id: string, region: string, biome: string): Area {
  return {
    id, regionId: region, view: "top", layout: "top_open", w: N, h: N, tiles: new Array(N * N).fill(Tile.Empty), mat: new Array(N * N).fill(0),
    materials: [{ key: "" }], rooms: [], spawns: [], decor: [], anchors: {}, exits: [], biome, palette: "", lighting: "day", weather: "none", backdrop: [], route: [],
  };
}

function districts(sites: Site[]): { infos: DistrictInfo[]; map: number[] } {
  const cols = N / CELL;
  const map: number[] = [];
  for (let cy = 0; cy < cols; cy++) {
    for (let cx = 0; cx < cols; cx++) {
      const x = cx * CELL + CELL / 2, y = cy * CELL + CELL / 2;
      let best = 0, bd = Infinity;
      sites.forEach((s, i) => {
        const d = (s.center.x - x) ** 2 + (s.center.y - y) ** 2 + hash(cx, cy) * 300;
        if (d < bd) {
          bd = d;
          best = i;
        }
      });
      map.push(best);
    }
  }
  const infos = sites.map((s, i) => {
    let x0 = N, y0 = N, x1 = 0, y1 = 0;
    map.forEach((d, k) => {
      if (d !== i) return;
      const x = (k % cols) * CELL, y = Math.floor(k / cols) * CELL;
      x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x + CELL); y1 = Math.max(y1, y + CELL);
    });
    return {
      regionId: s.id, name: s.name, biome: s.biome, palette: "", style: s.style, center: s.center,
      rect: { x: x0, y: y0, w: x1 - x0, h: y1 - y0 }, safe: false, traffic: 3, peds: 3,
    };
  });
  return { infos, map };
}

function chunkIndexes(): number[][] {
  return Array.from({ length: (N / CHUNK) ** 2 }, () => []);
}

const regionName = (spec: GameSpec, id: string) => spec.regions.find((r) => r.id === id)?.name ?? id;

/* -------------------------------------------------------------------- city */

export function cityWorld(spec: GameSpec): BuiltWorld {
  const area = blankArea("open", "old_quarter", "city");
  const sites: Site[] = [
    { id: "old_quarter", name: regionName(spec, "old_quarter"), style: "oldtown", biome: "city", center: { x: 92, y: 96 } },
    { id: "harbor_row", name: regionName(spec, "harbor_row"), style: "harbor", biome: "city", center: { x: 150, y: 92 } },
    { id: "glass_mile", name: regionName(spec, "glass_mile"), style: "downtown", biome: "city", center: { x: 96, y: 36 } },
    { id: "palm_heights", name: regionName(spec, "palm_heights"), style: "residential", biome: "city", center: { x: 32, y: 90 } },
    { id: "cinder_yards", name: regionName(spec, "cinder_yards"), style: "industrial", biome: "city", center: { x: 96, y: 160 } },
  ];
  const { infos, map } = districts(sites);
  const t = area.tiles;
  const set = (x: number, y: number, v: number) => { if (x >= 0 && y >= 0 && x < N && y < N) t[y * N + x] = v; };
  // Coast to the east, a river across the south with one bridge, a border all round.
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const coast = 172 + Math.round(Math.sin(y / 9) * 3);
    if (x >= coast) set(x, y, Tile.Water);
    if (y >= 128 && y <= 132 + Math.round(Math.sin(x / 7) * 1.5) && x < coast) set(x, y, Tile.Water);
    if (x < 3 || y < 3 || y >= N - 3) set(x, y, Tile.Solid);
  }
  // Street grid: avenues on 96, streets every 24 tiles.
  const lines = [12, 36, 60, 84, 108, 132, 156];
  const avenueAt = 96;
  const xs = [...lines.filter((v) => v < 168), avenueAt].sort((a, b) => a - b);
  const ys = [...lines.filter((v) => v !== 132), avenueAt, 180].filter((v) => v < N - 4).sort((a, b) => a - b);
  const nodes: RoadNode[] = [];
  const id = new Map<string, number>();
  for (const y of ys) for (const x of xs) {
    id.set(`${x},${y}`, nodes.length);
    nodes.push({ x, y });
  }
  const edges: RoadEdge[] = [];
  const water = (x: number, y: number) => t[y * N + x] === Tile.Water;
  for (const y of ys) for (let i = 0; i + 1 < xs.length; i++) {
    const a = id.get(`${xs[i]},${y}`)!, b = id.get(`${xs[i + 1]},${y}`)!;
    edges.push({ a, b, kind: y === avenueAt ? "avenue" : "street", w: y === avenueAt ? 6 : 4 });
  }
  for (const x of xs) for (let i = 0; i + 1 < ys.length; i++) {
    const y0 = ys[i]!, y1 = ys[i + 1]!;
    // Only the avenue bridges the river.
    if (y0 < 130 && y1 > 130 && x !== avenueAt) continue;
    edges.push({ a: id.get(`${x},${y0}`)!, b: id.get(`${x},${y1}`)!, kind: x === avenueAt ? "avenue" : "street", w: x === avenueAt ? 6 : 4 });
  }
  // A pier road out to the water.
  nodes.push({ x: 176, y: 84 });
  edges.push({ a: id.get(`156,84`)!, b: nodes.length - 1, kind: "street", w: 4 });
  // Buildings fill the blocks between streets, two or three per block, inset from the kerb.
  const buildings: Building[] = [];
  for (let j = 0; j + 1 < ys.length; j++) for (let i = 0; i + 1 < xs.length; i++) {
    const x0 = xs[i]! + 4, x1 = xs[i + 1]! - 4, y0 = ys[j]! + 4, y1 = ys[j + 1]! - 4;
    if (x1 - x0 < 5 || y1 - y0 < 5) continue;
    const parts = hash(i, j) < 0.5 ? 2 : 3;
    const pw = Math.floor((x1 - x0) / parts);
    for (let p = 0; p < parts; p++) {
      const bx = x0 + p * pw, bw = pw - 2;
      const h0 = hash(i * 3 + p, j, 1);
      const bh = Math.max(4, Math.round((y1 - y0) * (0.55 + h0 * 0.45)));
      let wet = false;
      for (let y = y0; y < y0 + bh; y++) for (let x = bx; x < bx + bw; x++) if (water(x, y)) wet = true;
      if (wet || (hash(i, j, 3) < 0.12 && j > 1)) continue; // a few blocks are parks
      for (let y = y0; y < y0 + bh; y++) for (let x = bx; x < bx + bw; x++) set(x, y, Tile.Solid);
      buildings.push({ rect: { x: bx, y: y0, w: bw, h: bh }, floors: 2 + Math.floor(h0 * 6), facade: "terrain:city:facade", roof: "terrain:city:roof" });
    }
  }
  // Points of interest at the fixture's landmarks.
  const at: Record<string, [number, number]> = {
    safehouse_loft: [86, 101], rooks_garage: [104, 89], dix_armory: [74, 89], courier_depot: [114, 105],
    pier_four: [168, 82], gull_hall: [150, 62], race_line: [140, 110], lighthouse_point: [178, 150],
    glass_plaza: [100, 30], watch_station: [70, 40], mile_clinic: [128, 44],
    larkspur_house: [26, 70], palm_gazebo: [40, 112],
    cinder_gate: [99, 140], relay_yard: [120, 166],
  };
  const pois: Poi[] = [];
  for (const r of spec.regions) for (const l of r.landmarks) {
    const p = at[l.id];
    if (!p) continue;
    pois.push({ id: l.id, kind: l.poi ?? "landmark", name: l.name, x: p[0], y: p[1], district: r.id, door: { x: p[0], y: p[1] + 1 }, interior: l.interior ? `int_${l.id}` : undefined });
  }
  area.open = {
    chunk: CHUNK, districts: infos, districtCell: CELL, districtMap: map, roads: { nodes, edges }, pois, buildings,
    block: new Array(N * N).fill(0), chunkSpawns: chunkIndexes(), chunkDecor: chunkIndexes(), safe: [{ x: 86, y: 101, r: 10 }],
  };
  area.anchors = { start: { x: 86, y: 103 } };
  const interior: Area = { ...blankArea("int_safehouse_loft", "old_quarter", "city"), w: 20, h: 14, tiles: new Array(280).fill(0), mat: new Array(280).fill(0), parent: "open", layout: "top_interior" };
  return { seed: 1, areas: { open: area, [interior.id]: interior }, startArea: "open", startAnchor: "start", blocks: [""] };
}

/* ---------------------------------------------------------------- survival */

export function valeWorld(spec: GameSpec): BuiltWorld {
  const area = blankArea("open", "greenhollow", "forest");
  const sites: Site[] = [
    { id: "greenhollow", name: regionName(spec, "greenhollow"), style: "wilds", biome: "forest", center: { x: 92, y: 104 } },
    { id: "mirefen", name: regionName(spec, "mirefen"), style: "shore", biome: "swamp", center: { x: 30, y: 120 } },
    { id: "stonebarrow", name: regionName(spec, "stonebarrow"), style: "highlands", biome: "mountain", center: { x: 92, y: 36 } },
    { id: "deepdelve", name: regionName(spec, "deepdelve"), style: "wasteland", biome: "cave", center: { x: 162, y: 34 } },
    { id: "ashfields", name: regionName(spec, "ashfields"), style: "wasteland", biome: "volcano", center: { x: 160, y: 140 } },
  ];
  const { infos, map } = districts(sites);
  const blocks = ["", "oak_tree", "pine_tree", "stone_rock", "berry_bush", "fiber_grass", "plank_wall", "workbench", "torch", "delve_seal", "iron_rock"];
  const B = Object.fromEntries(blocks.map((b, i) => [b, i]));
  const t = area.tiles;
  const block = new Array(N * N).fill(0);
  const cols = N / CELL;
  const distOf = (x: number, y: number) => sites[map[Math.floor(y / CELL) * cols + Math.floor(x / CELL)]!]!.id;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = y * N + x;
    if (x < 3 || y < 3 || x >= N - 3 || y >= N - 3) { t[i] = Tile.Solid; continue; }
    const d = distOf(x, y);
    const lake = (x - 34) ** 2 / 500 + (y - 128) ** 2 / 260 < 1;
    if (lake) { t[i] = Tile.Water; continue; }
    const r = hash(x, y, 5);
    const near = Math.hypot(x - 92, y - 104) < 11;
    if (near) continue;
    if (d === "greenhollow" || d === "mirefen") {
      const forest = hash(Math.floor(x / 6), Math.floor(y / 6), 9) > 0.45;
      if (forest && r < 0.16) { block[i] = B.oak_tree; t[i] = Tile.Solid; }
      else if (r > 0.985) block[i] = B.berry_bush;
      else if (r > 0.965) block[i] = B.fiber_grass;
    } else if (d === "stonebarrow") {
      if (r < 0.06) { block[i] = B.pine_tree; t[i] = Tile.Solid; }
      else if (r > 0.95) { block[i] = B.stone_rock; t[i] = Tile.Solid; }
    } else if (d === "deepdelve") {
      if (r > 0.93) { block[i] = B.iron_rock; t[i] = Tile.Solid; }
    }
  }
  // The Ironroot Seal: a wall between Stonebarrow and the Deepdelve.
  for (let y = 10; y < 70; y++) for (const x of [128, 129, 130]) {
    const i = y * N + x;
    block[i] = B.delve_seal;
    t[i] = Tile.Solid;
  }
  // Walls and a workbench at the clearing (placed by the player).
  for (const [x, y, b] of [[95, 100, "plank_wall"], [96, 100, "plank_wall"], [97, 100, "plank_wall"], [97, 101, "plank_wall"], [89, 103, "workbench"], [90, 107, "torch"]] as const) {
    block[y * N + x] = B[b];
    if (b !== "torch") t[y * N + x] = Tile.Solid;
  }
  const nodes: RoadNode[] = [
    { x: 92, y: 104 }, { x: 60, y: 112 }, { x: 34, y: 108 }, { x: 92, y: 70 }, { x: 92, y: 36 }, { x: 122, y: 40 }, { x: 140, y: 40 },
    { x: 126, y: 120 }, { x: 160, y: 140 }, { x: 70, y: 150 },
  ];
  const edges: RoadEdge[] = [[0, 1], [1, 2], [0, 3], [3, 4], [4, 5], [5, 6], [0, 7], [7, 8], [1, 9]].map(([a, b]) => ({ a: a!, b: b!, kind: "path" as const, w: 2 }));
  const at: Record<string, [number, number]> = {
    fennicks_clearing: [92, 104], old_well: [70, 92], drowned_shrine: [26, 104], barrow_cairn: [80, 26], delve_mouth: [124, 44],
    miners_camp: [160, 30], spire_gate: [168, 150],
  };
  const pois: Poi[] = [];
  for (const r of spec.regions) for (const l of r.landmarks) {
    const p = at[l.id];
    if (p) pois.push({ id: l.id, kind: l.poi ?? "landmark", name: l.name, x: p[0], y: p[1], district: r.id });
  }
  area.open = {
    chunk: CHUNK, districts: infos, districtCell: CELL, districtMap: map, roads: { nodes, edges }, pois, buildings: [],
    block, chunkSpawns: chunkIndexes(), chunkDecor: chunkIndexes(), safe: [{ x: 92, y: 104, r: 12 }],
  };
  area.anchors = { start: { x: 92, y: 106 } };
  return { seed: 1, areas: { open: area }, startArea: "open", startAnchor: "start", blocks };
}
