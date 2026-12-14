/**
 * A small hand-built open world and sim state for developing and testing the 2D
 * open-world renderer before the world generator (W1) and the sim's open core (S1)
 * land. Deterministic (integer hashing only). Not used by the player: the shell
 * always renders the world `buildWorld` makes. Re-check everything drawn here
 * against real worlds once W1 merges.
 *
 * - City (family "city"): four districts in quadrants, a street grid with an avenue
 *   cross, sidewalks, buildings with floors, a plaza with trees, a harbour coast and
 *   a lake, street lights, parked cars.
 * - Survival: meadow, swamp, highlands and a cave district; trees, grass, bushes,
 *   rock and ore clusters, a river with a bridge, cliffs, paths, a home clearing
 *   with a few placed blocks.
 */
import {
  Flag, Tile, type Area, type Building, type BuiltWorld, type Decor, type DistrictInfo, type EntityView, type GameSpec,
  type OpenArea, type OpenView, type Poi, type RoadEdge, type RoadNode, type SimEvent, type SimState, type Spawn,
} from "@gen/spec";
import { hash01 } from "../../assets/hash";

const N = 128;
const CHUNK = 32;
const CELL = 8;

interface Builder {
  w: number;
  h: number;
  tiles: number[];
  floor: number[];
  block: number[];
  elev: number[];
  materials: { key: string }[];
  mat: Map<string, number>;
  decor: Decor[];
  spawns: Spawn[];
  buildings: Building[];
  pois: Poi[];
  nodes: RoadNode[];
  edges: RoadEdge[];
}

function builder(): Builder {
  return {
    w: N, h: N, tiles: new Array(N * N).fill(Tile.Empty), floor: new Array(N * N).fill(0), block: new Array(N * N).fill(0),
    elev: new Array(N * N).fill(0), materials: [{ key: "" }], mat: new Map(), decor: [], spawns: [], buildings: [], pois: [], nodes: [], edges: [],
  };
}

function matId(b: Builder, key: string): number {
  let m = b.mat.get(key);
  if (m === undefined) {
    m = b.materials.length;
    b.materials.push({ key });
    b.mat.set(key, m);
  }
  return m;
}

const inside = (x: number, y: number) => x >= 0 && y >= 0 && x < N && y < N;

function setFloor(b: Builder, x: number, y: number, key: string): void {
  if (!inside(x, y)) return;
  b.floor[y * N + x] = matId(b, key);
}

function rect(x0: number, y0: number, x1: number, y1: number, fn: (x: number, y: number) => void): void {
  for (let y = Math.max(0, y0); y < Math.min(N, y1); y++) for (let x = Math.max(0, x0); x < Math.min(N, x1); x++) fn(x, y);
}

/** Regions of the spec that are districts, at most four, in quadrant order NW, NE, SW, SE. */
function districtsOf(spec: GameSpec): GameSpec["regions"] {
  return spec.regions.filter((r) => r.layout === "top_open").slice(0, 4);
}

function districtInfo(spec: GameSpec): { info: DistrictInfo[]; map: number[] } {
  const regs = districtsOf(spec);
  const info: DistrictInfo[] = regs.map((r, i) => {
    const qx = i % 2, qy = Math.floor(i / 2);
    return {
      regionId: r.id, name: r.name, biome: r.biome, palette: r.palette, style: r.district?.style ?? "wilds",
      center: { x: qx * 64 + 32, y: qy * 64 + 32 }, rect: { x: qx * 64, y: qy * 64, w: 64, h: 64 },
      safe: r.district?.safe ?? false, traffic: r.district?.traffic ?? 0, peds: r.district?.peds ?? 0,
    };
  });
  const cols = N / CELL;
  const map: number[] = [];
  for (let cy = 0; cy < cols; cy++) for (let cx = 0; cx < cols; cx++) {
    // A wobbly border between quadrants so districts do not meet on a ruler line.
    const wob = Math.round((hash01(cx, cy, 7) - 0.5) * 1.2);
    const qx = cx + (cy % 3 === 0 ? wob : 0) >= cols / 2 ? 1 : 0;
    const qy = cy + (cx % 3 === 1 ? wob : 0) >= cols / 2 ? 1 : 0;
    map.push(Math.min(info.length - 1, qy * 2 + qx));
  }
  return { info, map };
}

function finish(spec: GameSpec, b: Builder, info: DistrictInfo[], dmap: number[], extra: Partial<Area>): BuiltWorld {
  const cols = N / CHUNK;
  const chunkSpawns: number[][] = Array.from({ length: cols * cols }, () => []);
  const chunkDecor: number[][] = Array.from({ length: cols * cols }, () => []);
  const ci = (x: number, y: number) => Math.min(cols - 1, Math.floor(y / CHUNK)) * cols + Math.min(cols - 1, Math.floor(x / CHUNK));
  b.spawns.forEach((s, i) => chunkSpawns[ci(s.x, s.y)]!.push(i));
  b.decor.forEach((d, i) => chunkDecor[ci(d.x, d.y)]!.push(i));
  const open: OpenArea = {
    chunk: CHUNK, districts: info, districtCell: CELL, districtMap: dmap, roads: { nodes: b.nodes, edges: b.edges }, pois: b.pois,
    buildings: b.buildings, block: b.block, elev: b.elev, chunkSpawns, chunkDecor, safe: [],
  };
  const start = info[0]!;
  const area: Area = {
    id: "open", regionId: start.regionId, view: "top", layout: "top_open", w: N, h: N, tiles: b.tiles, mat: new Array(N * N).fill(0),
    materials: b.materials, floor: b.floor, rooms: [], spawns: b.spawns, decor: b.decor, anchors: { start: { x: 40, y: 41 } }, exits: [],
    biome: start.biome, palette: start.palette, lighting: "day", weather: "none", backdrop: [], route: [], open, ...extra,
  };
  return { seed: spec.meta.seed, areas: { open: area }, startArea: "open", startAnchor: "start", blocks: [""].concat((spec.blocks ?? []).map((x) => x.id)) };
}

/** A city: street grid, avenue cross, sidewalks, buildings, plaza, coast and lake. */
function cityWorld(spec: GameSpec): BuiltWorld {
  const b = builder();
  const { info, map } = districtInfo(spec);
  const biomeAt = (x: number, y: number) => info[map[Math.floor(y / CELL) * (N / CELL) + Math.floor(x / CELL)]!]!.biome;
  const lines = [14, 38, 64, 90, 114];
  const width = (c: number) => (c === 64 ? 6 : 4);
  // Ground everywhere, by district.
  rect(0, 0, N, N, (x, y) => setFloor(b, x, y, `terrain:${biomeAt(x, y)}:ground`));
  // Coast: the south-east corner is sea.
  const sea = (x: number, y: number) => x + y > 214 || (x > 104 && y > 100);
  // Lake in the south-west block.
  const lake = (x: number, y: number) => (x - 26) ** 2 / 64 + (y - 102) ** 2 / 36 < 1;
  // Roads and sidewalks.
  const road = new Uint8Array(N * N);
  for (const c of lines) {
    const hw = width(c) / 2;
    rect(c - hw - 1, 4, c + hw + 1, N - 4, (x, y) => { if (!road[y * N + x]) road[y * N + x] = 2; });
    rect(4, c - hw - 1, N - 4, c + hw + 1, (x, y) => { if (!road[y * N + x]) road[y * N + x] = 2; });
  }
  for (const c of lines) {
    const hw = width(c) / 2;
    rect(c - hw, 4, c + hw, N - 4, (x, y) => (road[y * N + x] = 1));
    rect(4, c - hw, N - 4, c + hw, (x, y) => (road[y * N + x] = 1));
  }
  rect(0, 0, N, N, (x, y) => {
    const r = road[y * N + x];
    if (r === 1) setFloor(b, x, y, `terrain:${biomeAt(x, y)}:road`);
    else if (r === 2) setFloor(b, x, y, `terrain:${biomeAt(x, y)}:sidewalk`);
  });
  // Graph: nodes at crossings, edges between neighbours.
  const nid = new Map<string, number>();
  for (const y of lines) for (const x of lines) {
    if (sea(x, y)) continue;
    nid.set(`${x},${y}`, b.nodes.length);
    b.nodes.push({ x, y });
  }
  for (let i = 0; i < lines.length; i++) for (let j = 0; j < lines.length; j++) {
    const x = lines[i]!, y = lines[j]!;
    const a = nid.get(`${x},${y}`);
    if (a === undefined) continue;
    const r = lines[i + 1], d = lines[j + 1];
    const right = r !== undefined ? nid.get(`${r},${y}`) : undefined;
    const down = d !== undefined ? nid.get(`${x},${d}`) : undefined;
    if (right !== undefined) b.edges.push({ a, b: right, kind: y === 64 ? "avenue" : "street", w: width(y) });
    if (down !== undefined) b.edges.push({ a, b: down, kind: x === 64 ? "avenue" : "street", w: width(x) });
  }
  // Blocks between roads: buildings, a plaza, yards.
  const cuts = [4, ...lines.flatMap((c) => [c - width(c) / 2 - 1, c + width(c) / 2 + 1]), N - 4];
  const spans: [number, number][] = [];
  for (let i = 0; i + 1 < cuts.length; i += 2) spans.push([cuts[i]!, cuts[i + 1]!]);
  for (const [bx0, bx1] of spans) for (const [by0, by1] of spans) {
    if (bx1 - bx0 < 4 || by1 - by0 < 4) continue;
    const cx = (bx0 + bx1) / 2, cy = (by0 + by1) / 2;
    const biome = biomeAt(cx, cy);
    if (sea(cx, cy)) continue;
    if (lake(cx, cy)) continue;
    // The plaza: paving and a ring of trees around a fountain.
    if (bx0 < 64 && bx0 > 30 && by0 > 10 && by0 < 30) {
      rect(bx0, by0, bx1, by1, (x, y) => setFloor(b, x, y, `terrain:${biome}:plaza`));
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * 6.283;
        b.decor.push({ key: `prop:${biome}:tall`, x: cx + Math.cos(a) * 6, y: cy + Math.sin(a) * 5 + 0.5, layer: "mid", scale: 1, flip: k % 2 === 1, sway: true });
      }
      b.decor.push({ key: `prop:${biome}:structure`, x: cx, y: cy + 1, layer: "mid", scale: 0.6, flip: false });
      continue;
    }
    const style = info[map[Math.floor(cy / CELL) * (N / CELL) + Math.floor(cx / CELL)]!]!.style;
    const lots = style === "residential" ? 3 : 2;
    const yard = style === "residential" ? 2 : style === "downtown" ? 0 : 1;
    const lw = (bx1 - bx0) / lots;
    for (let k = 0; k < lots; k++) {
      const x0 = Math.round(bx0 + k * lw) + yard, x1 = Math.round(bx0 + (k + 1) * lw) - (k + 1 < lots ? 1 : 0) - yard;
      for (const half of style === "downtown" ? [0] : [0, 1]) {
        const hy = (by1 - by0) / (style === "downtown" ? 1 : 2);
        const y0 = Math.round(by0 + half * hy) + yard, y1 = Math.round(by0 + (half + 1) * hy) - yard - (half === 0 && style !== "downtown" ? 1 : 0);
        if (x1 - x0 < 3 || y1 - y0 < 3) continue;
        const floors = style === "downtown" ? 5 + Math.floor(hash01(x0, y0, 3) * 7) : style === "residential" ? 1 + Math.floor(hash01(x0, y0, 3) * 2) : 2 + Math.floor(hash01(x0, y0, 3) * 3);
        rect(x0, y0, x1, y1, (x, y) => (b.tiles[y * N + x] = Tile.Solid));
        b.buildings.push({ rect: { x: x0, y: y0, w: x1 - x0, h: y1 - y0 }, floors, facade: `terrain:${biome}:facade`, roof: `terrain:${biome}:roof` });
      }
    }
  }
  // Water.
  rect(0, 0, N, N, (x, y) => {
    if (sea(x, y) || lake(x, y)) {
      b.tiles[y * N + x] = Tile.Water;
      b.floor[y * N + x] = 0;
    }
  });
  // Border.
  rect(0, 0, N, N, (x, y) => {
    if ((x < 4 || y < 4 || x >= N - 4 || y >= N - 4) && b.tiles[y * N + x] !== Tile.Water) b.tiles[y * N + x] = Tile.Solid;
  });
  // Street lights along sidewalks, every 8 tiles, on alternating sides.
  for (const c of lines) {
    const hw = width(c) / 2 + 0.5;
    for (let t = 8; t < N - 8; t += 8) {
      for (const [x, y] of [[c - hw, t + 0.5], [c + hw, t + 4.5], [t + 0.5, c - hw], [t + 4.5, c + hw]] as const) {
        const tx = Math.floor(x), ty = Math.floor(y);
        if (!inside(tx, ty) || road[ty * N + tx] !== 2 || b.tiles[ty * N + tx] !== Tile.Empty) continue;
        b.decor.push({ key: `prop:${biomeAt(tx, ty)}:light`, x, y, layer: "mid", scale: 0.8, flip: false, light: { r: 4.5, color: "#ffd9a0" } });
      }
    }
  }
  // Points of interest at the buildings nearest each landmark's quadrant centre.
  info.forEach((d, di) => {
    const reg = districtsOf(spec)[di]!;
    reg.landmarks.forEach((lm, k) => {
      const tx = d.rect.x + 18 + (k % 2) * 24, ty = d.rect.y + 18 + Math.floor(k / 2) * 24;
      let best = -1, bd = Infinity;
      b.buildings.forEach((bu, bi) => {
        if (bu.poi) return;
        const dd = Math.hypot(bu.rect.x + bu.rect.w / 2 - tx, bu.rect.y + bu.rect.h / 2 - ty);
        if (dd < bd) { bd = dd; best = bi; }
      });
      if (best < 0 || bd > 30) return;
      const bu = b.buildings[best]!;
      bu.poi = lm.id;
      const door = { x: Math.floor(bu.rect.x + bu.rect.w / 2), y: bu.rect.y + bu.rect.h };
      b.pois.push({ id: lm.id, kind: lm.poi ?? "landmark", name: lm.name, x: door.x + 0.5, y: door.y + 0.5, district: d.regionId, door });
    });
  });
  // Parked cars along the kerbs.
  const parked = (spec.vehicles ?? []).filter((v) => v.traffic > 0);
  let n = 0;
  for (const c of [38, 90]) for (let t = 20; t < N - 20; t += 13) {
    const v = parked[n++ % Math.max(1, parked.length)];
    if (!v) break;
    const x = c + 1.4, y = t + 0.5;
    if (b.tiles[Math.floor(y) * N + Math.floor(x)] !== Tile.Empty) continue;
    b.spawns.push({ uid: `vehicle_${b.spawns.length}`, kind: "vehicle", ref: v.id, x, y, props: { dir: Math.PI / 2 } });
  }
  return finish(spec, b, info, map, {});
}

/** Survival wilds: trees, plants, rock and ore, a river, cliffs, paths, a home clearing. */
function wildsWorld(spec: GameSpec): BuiltWorld {
  const b = builder();
  const { info, map } = districtInfo(spec);
  const ids = [""].concat((spec.blocks ?? []).map((x) => x.id));
  const bidx = (id: string) => Math.max(0, ids.indexOf(id));
  const blockSpec = (id: string) => spec.blocks?.find((x) => x.id === id);
  const distAt = (x: number, y: number) => info[map[Math.floor(y / CELL) * (N / CELL) + Math.floor(x / CELL)]!]!;
  rect(0, 0, N, N, (x, y) => setFloor(b, x, y, `terrain:${distAt(x, y).biome}:ground`));
  // Gentle hills: smooth integer-hash noise.
  const smooth = (x: number, y: number, s: number, salt: number) => {
    const gx = Math.floor(x / s), gy = Math.floor(y / s);
    const fx = x / s - gx, fy = y / s - gy;
    const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
    const v = (i: number, j: number) => hash01(gx + i, gy + j, salt);
    return (v(0, 0) * (1 - sx) + v(1, 0) * sx) * (1 - sy) + (v(0, 1) * (1 - sx) + v(1, 1) * sx) * sy;
  };
  rect(0, 0, N, N, (x, y) => (b.elev[y * N + x] = smooth(x, y, 16, 1) * 3 + (distAt(x, y).style === "highlands" ? smooth(x, y, 9, 2) * 4 : 0)));
  // River down the middle with a bridge path.
  const riverX = (y: number) => 62 + Math.round((smooth(0, y, 14, 5) - 0.5) * 10);
  for (let y = 4; y < N - 4; y++) for (let x = riverX(y) - 2; x < riverX(y) + 2; x++) b.tiles[y * N + x] = Tile.Water;
  // Paths: a ring and a cross.
  const pathAt = (x: number, y: number) => {
    const ring = Math.abs(Math.hypot(x - 64, y - 64) - 34) < 1;
    const cross = Math.abs(y - 40 - Math.round((smooth(x, 0, 12, 9) - 0.5) * 6)) < 1;
    return ring || cross;
  };
  rect(4, 4, N - 4, N - 4, (x, y) => {
    if (!pathAt(x, y)) return;
    if (b.tiles[y * N + x] === Tile.Water) b.tiles[y * N + x] = Tile.Empty; // the bridge
    setFloor(b, x, y, `terrain:${distAt(x, y).biome}:path`);
  });
  // Cliffs in the highlands: steep noise.
  rect(4, 4, N - 4, N - 4, (x, y) => {
    if (distAt(x, y).style === "highlands" && smooth(x, y, 7, 11) > 0.72 && !pathAt(x, y) && b.tiles[y * N + x] === Tile.Empty) b.tiles[y * N + x] = Tile.Solid;
  });
  // Home clearing.
  const home = { x: 30, y: 30 };
  const clear = (x: number, y: number) => Math.hypot(x - home.x, y - home.y) < 7;
  // Blocks by district.
  rect(5, 5, N - 5, N - 5, (x, y) => {
    const i = y * N + x;
    if (b.tiles[i] !== Tile.Empty || pathAt(x, y) || clear(x, y)) return;
    if (Math.abs(x - riverX(y)) < 4) return;
    const d = distAt(x, y);
    const r = hash01(x, y, 21);
    const forest = smooth(x, y, 10, 31);
    const pick = (list: [string, number][]) => {
      let acc = 0;
      for (const [id, p] of list) {
        acc += p;
        if (r < acc && blockSpec(id) && (x % 2 === 0 || !/tree/.test(id)) && (y % 2 === 0 || !/tree/.test(id))) return id;
      }
      return "";
    };
    let id = "";
    if (d.style === "wilds") id = pick(forest > 0.55 ? [["oak_tree", 0.3], ["berry_bush", 0.03], ["fiber_grass", 0.05]] : [["fiber_grass", 0.04], ["berry_bush", 0.015], ["stone_rock", 0.01], ["oak_tree", 0.015]]);
    else if (d.style === "highlands") id = pick(smooth(x, y, 6, 41) > 0.62 ? [["stone_rock", 0.35], ["coal_rock", 0.15], ["iron_rock", 0.1]] : [["pine_tree", 0.06], ["stone_rock", 0.02]]);
    else id = pick([["sunstone_rock", 0.02], ["stone_rock", 0.02]]);
    if (!id) return;
    b.block[i] = bidx(id);
    if (blockSpec(id)?.solid !== false) b.tiles[i] = Tile.Solid;
  });
  // Placed blocks at home: a workbench, a furnace, a torch and a short wall.
  const place = (id: string, x: number, y: number) => {
    if (!blockSpec(id)) return;
    b.block[y * N + x] = bidx(id);
    if (blockSpec(id)!.solid) b.tiles[y * N + x] = Tile.Solid;
  };
  place("workbench", 27, 28);
  place("furnace", 33, 28);
  place("torch", 30, 33);
  for (let x = 26; x < 31; x++) place("plank_wall", x, 25);
  for (let x = 31; x < 34; x++) place("cobble_wall", x, 25);
  b.pois.push({ id: spec.open?.home || "home", kind: "home", name: "Home", x: home.x, y: home.y, district: info[0]!.regionId });
  // Scattered decor.
  for (let k = 0; k < 80; k++) {
    const x = 6 + hash01(k, 1, 51) * (N - 12), y = 6 + hash01(k, 2, 51) * (N - 12);
    const t = b.tiles[Math.floor(y) * N + Math.floor(x)];
    if (t !== Tile.Empty || b.block[Math.floor(y) * N + Math.floor(x)]) continue;
    const biome = distAt(x, y).biome;
    b.decor.push({ key: `prop:${biome}:${k % 3 === 0 ? "rock" : "small"}`, x, y, layer: "mid", scale: 0.7, flip: k % 2 === 0 });
  }
  rect(0, 0, N, N, (x, y) => {
    if (x < 4 || y < 4 || x >= N - 4 || y >= N - 4) b.tiles[y * N + x] = Tile.Solid;
  });
  return finish(spec, b, info, map, { anchors: { start: { x: 30, y: 31 } } });
}

/** A hand-built open world for a spec with `open` (development stand-in until W1). */
export function mockOpenWorld(spec: GameSpec): BuiltWorld {
  return spec.open?.family === "survival" ? wildsWorld(spec) : cityWorld(spec);
}

export function mockOpenView(over: Partial<OpenView> = {}): OpenView {
  return {
    region: "", clock: { hour: 12, day: 1, phase: "day", sun: 1 }, wanted: null, vehicle: null, arsenal: null, build: null,
    recipes: [], menu: null, markers: [], waypoint: null, explored: "", edits: { rev: 0, cells: [] }, offer: null, failed: null,
    money: 0, rep: {}, ...over,
  };
}

/** The clock for an hour, as S1 is expected to report it (sun: 0 at midnight, 1 at noon). */
export function mockClock(hour: number): OpenView["clock"] {
  const phase = hour >= 20 || hour < 5 ? "night" : hour < 7 ? "dawn" : hour < 18 ? "day" : "dusk";
  // The sim core's curve (sunAt in packages/sim/src/open/core/clock.ts).
  const x = 1 - Math.abs((hour % 24) - 12) / 12;
  const sun = Math.round(x * x * (3 - 2 * x) * 1000) / 1000;
  return { hour, day: 1, phase, sun };
}

const ent = (over: Partial<EntityView>): EntityView => ({
  id: 1, kind: "player", ref: "player", x: 0, y: 0, z: 0, vx: 0, vy: 0, w: 0.8, h: 0.8, facing: 1, dir: 0, anim: "idle", animT: 0,
  hp: 10, maxHp: 10, flags: 0, hurtT: 0, scale: 1, telegraphs: [], variant: "", light: 0, ...over,
});

/**
 * A sim state at an hour for the mock world: the player on foot near the start (or
 * driving with `drive`), parked and moving vehicles, a siren car, pedestrians.
 */
export function mockOpenState(spec: GameSpec, world: BuiltWorld, hour: number, opts: { drive?: boolean } = {}): SimState {
  const area = world.areas[world.startArea]!;
  const start = area.anchors.start!;
  const entities: EntityView[] = [];
  let id = 2;
  for (const s of area.spawns) if (s.kind === "vehicle") entities.push(ent({ id: id++, kind: "vehicle", ref: s.ref, x: s.x, y: s.y, dir: s.props?.dir ?? 0, w: 1.9, h: 1 }));
  const vehicles = spec.vehicles ?? [];
  const city = spec.open?.family !== "survival";
  const player = ent({ id: 1, x: start.x, y: start.y, anim: "idle", flags: opts.drive ? Flag.Driving : 0 });
  entities.unshift(player);
  let vehicle: OpenView["vehicle"] = null;
  if (city && vehicles.length) {
    const car = vehicles.find((v) => v.kind === "fast_car") ?? vehicles[0]!;
    const cop = vehicles.find((v) => v.siren);
    // Traffic on the avenue, one car heading each way.
    entities.push(ent({ id: id++, kind: "vehicle", ref: vehicles[1]?.id ?? car.id, x: 52, y: 62.5, dir: Math.PI, vx: -6, flags: Flag.Driving }));
    entities.push(ent({ id: id++, kind: "vehicle", ref: vehicles[2]?.id ?? car.id, x: 30, y: 65.5, dir: 0, vx: 6, flags: Flag.Driving }));
    if (cop) entities.push(ent({ id: id++, kind: "vehicle", ref: cop.id, x: 64.8, y: 50, dir: -Math.PI / 2, vy: -8, flags: Flag.Driving | Flag.Siren | Flag.Pursuing }));
    if (opts.drive) {
      const vid = id++;
      entities.push(ent({ id: vid, kind: "vehicle", ref: car.id, x: start.x, y: start.y, dir: -0.25, vx: 9, flags: Flag.Driving | Flag.Owned }));
      vehicle = { entity: vid, ref: car.id, name: car.name, kind: car.kind, hp: 300, maxHp: 300, speed: 9, maxSpeed: 20, owned: true, weapon: "" };
    }
    // A wreck burning by the kerb.
    entities.push(ent({ id: id++, kind: "vehicle", ref: vehicles[0]!.id, x: 15.5, y: 30, dir: 2.2, flags: Flag.Wrecking, hp: 0 }));
    for (const p of (spec.peds ?? []).slice(0, 4)) entities.push(ent({ id: id++, kind: "ped", ref: p.id, x: 36.8 + (id % 3), y: 30 + (id % 5) * 3, anim: "move" }));
  }
  return {
    tick: 600, mode: "playing", areaId: area.id, roomId: "", entities,
    player: {
      entity: 1, hp: 100, maxHp: 100, abilities: [], inventory: {}, weapons: { primary: "", secondary: "", special: "" },
      cooldowns: { attack: 1, secondary: 1, special: 1, dash: 1 }, level: 1, xp: 0, xpNext: 10, upgrades: {}, quickItem: "",
    },
    quests: [], dialogue: null, draft: [], shop: null, boss: null,
    camera: { x: start.x, y: start.y, bounds: { x: 0, y: 0, w: area.w, h: area.h } },
    flags: {}, vars: {}, wave: null, lighting: "day", weather: "none", music: "", timeScale: 1,
    stats: { ticks: 600, deaths: 0, kills: 0, damageDealt: 0, damageTaken: 0, itemsCollected: 0, secretsFound: 0 },
    timeLeft: -1, guide: null,
    open: mockOpenView({ region: area.regionId, clock: mockClock(hour), vehicle }),
  };
}

/** The damage stages the 2D fallback draws (destruction.ts), for mockVehicleStages. */
export const MOCK_STAGES = ["intact", "dented", "smoking", "burning", "wreck"] as const;
export type MockStage = (typeof MOCK_STAGES)[number];

/** Hit points, flags and anim of a vehicle in a damage stage (maxHp 100). */
export function stageEntity(stage: MockStage): Pick<EntityView, "hp" | "maxHp" | "flags" | "anim"> {
  switch (stage) {
    case "intact": return { hp: 100, maxHp: 100, flags: 0, anim: "idle" };
    case "dented": return { hp: 45, maxHp: 100, flags: 0, anim: "idle" };
    case "smoking": return { hp: 15, maxHp: 100, flags: 0, anim: "idle" };
    case "burning": return { hp: 0, maxHp: 100, flags: Flag.Wrecking, anim: "idle" };
    case "wreck": return { hp: 0, maxHp: 100, flags: Flag.Wrecked, anim: "dead" };
  }
}

/**
 * Three vehicles of the game's own in one damage stage beside the start (`stage`), at three
 * headings, so a screenshot shows the stage's look and that a wreck keeps its heading. Returns
 * their ids. `"all"` lays one of each stage in a row instead.
 */
export function mockVehicleStages(spec: GameSpec, state: SimState, stage: MockStage | "all"): number[] {
  const vehicles = spec.vehicles ?? [];
  if (!vehicles.length) return [];
  const me = state.entities.find((e) => e.id === state.player.entity)!;
  const ids: number[] = [];
  let id = 9000;
  const list = stage === "all" ? MOCK_STAGES.map((s, i) => [s, i] as const) : ([0, 1, 2] as const).map((i) => [stage, i] as const);
  for (const [s, i] of list) {
    const n = list.length;
    const v = vehicles.find((x) => x.kind === "car" || x.kind === "fast_car") ?? vehicles[0]!;
    const ref = stage === "all" ? v.id : (vehicles.filter((x) => x.kind !== "boat")[i] ?? v).id;
    const dir = stage === "all" ? 0.5 : [-0.5, 0.9, 2.6][i]!;
    ids.push(id);
    (state.entities as EntityView[]).push(ent({ id: id++, kind: "vehicle", ref, x: me.x + (i - (n - 1) / 2) * (stage === "all" ? 3 : 3.6), y: me.y - 2.6, dir, w: 1.9, h: 1, ...stageEntity(s) }));
  }
  return ids;
}

/**
 * The blast of a burning vehicle as the sim sends it (destruction.ts): `destruct` to "wreck" and
 * the `explosion` with its `source` in the same tick, in that order. The entity becomes the husk
 * in place, same heading. Also a crash and a skid, for the impact and tyre marks.
 */
export function mockBlastEvents(state: SimState, id: number): SimEvent[] {
  const e = state.entities.find((x) => x.id === id);
  if (!e) return [];
  Object.assign(e, stageEntity("wreck"));
  const ev: SimEvent[] = [
    { t: "destruct", id, kind: "vehicle", ref: e.ref, stage: "wreck", from: "burning", x: e.x, y: e.y, dir: e.dir, cause: "fire" },
    { t: "explosion", x: e.x, y: e.y, r: 2.5, element: "fire", source: id },
  ];
  return ev;
}

/** A hard crash and a skid of a moving car (crash.nx, ny: the surface hit). */
export function mockCrashEvents(state: SimState): SimEvent[] {
  const own = state.open?.vehicle?.entity;
  const car = state.entities.find((e) => e.id === own) ?? state.entities.find((e) => e.kind === "vehicle" && (e.vx || e.vy));
  if (!car) return [];
  return [
    { t: "crash", id: car.id, x: car.x + Math.cos(car.dir), y: car.y + Math.sin(car.dir), speed: 16, nx: -Math.cos(car.dir), ny: -Math.sin(car.dir) },
    { t: "vehicle", id: car.id, ref: car.ref, state: "skid", x: car.x, y: car.y },
  ];
}
