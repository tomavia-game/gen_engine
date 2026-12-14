/**
 * Map geometry for the open-world HUD, pure so it is tested in Node: which area the
 * map shows, the explored-chunk bitset, the GPS route over the road graph, and the
 * pixels of one map chunk (rasterised from tiles, roads, buildings and blocks).
 * Drawing those pixels onto canvases lives in mapdraw.ts.
 */
import { skyMask } from "../../assets/skyFloor";
import { Tile, type Area, type BuiltWorld, type GameSpec, type MapMarker, type ObjectiveTarget, type RoadGraph, type SimState } from "@gen/spec";

export interface Pt {
  x: number;
  y: number;
}

/* --------------------------------------------------------------- the area */

export interface MapView {
  /** The open area the map draws (the parent when the player is inside an interior). */
  area: Area;
  /** Where the player is on that map: their position, or the door of the building they are in. */
  player: Pt | null;
  /** Heading of the player (or their vehicle) in radians, 0 = east. */
  dir: number;
  /** Name of the building the player is inside, else "". */
  inside: string;
}

/** The open area for the map, or null when the game has none (or the world is missing). */
export function mapArea(world: BuiltWorld | undefined, areaId: string): Area | null {
  if (!world) return null;
  const here = world.areas[areaId];
  if (here?.open) return here;
  if (here?.parent && world.areas[here.parent]?.open) return world.areas[here.parent]!;
  for (const a of Object.values(world.areas)) if (a.open) return a;
  return null;
}

/** Where the player is drawn on the open map. */
export function mapView(world: BuiltWorld | undefined, state: SimState): MapView | null {
  const area = mapArea(world, state.areaId);
  if (!area) return null;
  const v = state.open?.vehicle;
  const body = state.entities.find((e) => e.id === (v ? v.entity : state.player.entity))
    ?? state.entities.find((e) => e.id === state.player.entity);
  if (area.id === state.areaId) {
    return { area, player: body ? { x: body.x, y: body.y } : null, dir: body?.dir ?? -Math.PI / 2, inside: "" };
  }
  const poi = area.open!.pois.find((p) => p.interior === state.areaId);
  const at = poi ? poi.door ?? { x: poi.x, y: poi.y } : null;
  return { area, player: at, dir: -Math.PI / 2, inside: poi?.name ?? "" };
}

/** A marker's position on the open map: its own point, or the door of the interior it is in. */
export function markerPoint(area: Area, m: MapMarker, entities?: SimState["entities"]): Pt | null {
  if (m.area === area.id) {
    const live = m.entity !== undefined ? entities?.find((e) => e.id === m.entity) : undefined;
    return live ? { x: live.x, y: live.y } : { x: m.x, y: m.y };
  }
  const poi = area.open?.pois.find((p) => p.interior === m.area);
  return poi ? poi.door ?? { x: poi.x, y: poi.y } : null;
}

/* ------------------------------------------------------------ exploration */

/** Decodes `OpenView.explored` (base64, bit i = chunk i). Empty or bad input means nothing explored. */
export function decodeExplored(b64: string): Uint8Array<ArrayBuffer> {
  if (!b64) return new Uint8Array(0);
  try {
    const bin = typeof atob === "function" ? atob(b64) : "";
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  } catch {
    return new Uint8Array(0);
  }
}

export function isExplored(bits: Uint8Array, chunk: number): boolean {
  const b = bits[chunk >> 3];
  return b !== undefined && (b & (1 << (chunk & 7))) !== 0;
}

/** Inverse of decodeExplored, for mocks and tests. */
export function encodeExplored(chunks: Iterable<number>, count: number): string {
  const bytes = new Uint8Array(Math.ceil(count / 8));
  for (const c of chunks) if (c >= 0 && c < count) bytes[c >> 3]! |= 1 << (c & 7);
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return typeof btoa === "function" ? btoa(s) : "";
}

export function chunkGrid(area: Area): { size: number; cols: number; rows: number } {
  const size = area.open?.chunk ?? 32;
  return { size, cols: Math.ceil(area.w / size), rows: Math.ceil(area.h / size) };
}

/* ------------------------------------------------------------------ route */

interface Adj {
  nbr: { to: number; len: number }[][];
}
const adjCache = new WeakMap<RoadGraph, { water: Adj; land: Adj }>();

function adjacency(g: RoadGraph, water: boolean): Adj {
  let c = adjCache.get(g);
  if (!c) {
    const build = (w: boolean): Adj => {
      const nbr: Adj["nbr"] = g.nodes.map(() => []);
      for (const e of g.edges) {
        if (e.kind === "water" && !w) continue;
        const a = g.nodes[e.a], b = g.nodes[e.b];
        if (!a || !b) continue;
        const len = Math.hypot(a.x - b.x, a.y - b.y);
        nbr[e.a]!.push({ to: e.b, len });
        nbr[e.b]!.push({ to: e.a, len });
      }
      return { nbr };
    };
    c = { water: build(true), land: build(false) };
    adjCache.set(g, c);
  }
  return water ? c.water : c.land;
}

/** Index of the road node nearest a point that has at least one usable edge, or -1. */
export function nearestNode(g: RoadGraph, p: Pt, water = false): number {
  const adj = adjacency(g, water);
  let best = -1, bd = Infinity;
  for (let i = 0; i < g.nodes.length; i++) {
    if (!adj.nbr[i]!.length) continue;
    const n = g.nodes[i]!;
    const d = (n.x - p.x) ** 2 + (n.y - p.y) ** 2;
    if (d < bd) {
      bd = d;
      best = i;
    }
  }
  return best;
}

/** Shortest road path between two nodes (A*), as node indexes, or null when they are not connected. */
export function roadPath(g: RoadGraph, from: number, to: number, water = false): number[] | null {
  if (from < 0 || to < 0) return null;
  if (from === to) return [from];
  const { nbr } = adjacency(g, water);
  const n = g.nodes.length;
  const gs = new Float64Array(n).fill(Infinity);
  const prev = new Int32Array(n).fill(-1);
  const closed = new Uint8Array(n);
  const goal = g.nodes[to]!;
  const h = (i: number) => Math.hypot(g.nodes[i]!.x - goal.x, g.nodes[i]!.y - goal.y);
  // A binary heap of [f, node]; graphs are a few hundred nodes, so this stays tiny.
  const heap: [number, number][] = [];
  const push = (f: number, i: number) => {
    heap.push([f, i]);
    let k = heap.length - 1;
    while (k > 0) {
      const p = (k - 1) >> 1;
      if (heap[p]![0] <= heap[k]![0]) break;
      [heap[p], heap[k]] = [heap[k]!, heap[p]!];
      k = p;
    }
  };
  const pop = (): [number, number] => {
    const top = heap[0]!;
    const last = heap.pop()!;
    if (heap.length) {
      heap[0] = last;
      let k = 0;
      for (;;) {
        const l = 2 * k + 1, r = l + 1;
        let m = k;
        if (l < heap.length && heap[l]![0] < heap[m]![0]) m = l;
        if (r < heap.length && heap[r]![0] < heap[m]![0]) m = r;
        if (m === k) break;
        [heap[m], heap[k]] = [heap[k]!, heap[m]!];
        k = m;
      }
    }
    return top;
  };
  gs[from] = 0;
  push(h(from), from);
  while (heap.length) {
    const [, i] = pop();
    if (closed[i]) continue;
    if (i === to) break;
    closed[i] = 1;
    for (const { to: j, len } of nbr[i]!) {
      const ng = gs[i]! + len;
      if (ng < gs[j]!) {
        gs[j] = ng;
        prev[j] = i;
        push(ng + h(j), j);
      }
    }
  }
  if (prev[to] === -1) return null;
  const path: number[] = [];
  for (let i = to; i !== -1; i = prev[i]!) path.push(i);
  return path.reverse();
}

/**
 * The GPS route from the player to a target: straight to the nearest road, along the
 * roads, and off the road to the target. Falls back to a straight line when the roads
 * do not connect the two (or when walking straight is shorter than reaching a road).
 */
export function routeTo(g: RoadGraph | undefined, from: Pt, to: Pt, water = false): Pt[] {
  const direct = [from, to];
  if (!g || g.nodes.length < 2) return direct;
  const a = nearestNode(g, from, water), b = nearestNode(g, to, water);
  if (a < 0 || b < 0 || a === b) return direct;
  const path = roadPath(g, a, b, water);
  if (!path) return direct;
  const pts = [from, ...path.map((i) => ({ x: g.nodes[i]!.x, y: g.nodes[i]!.y })), to];
  const straight = Math.hypot(to.x - from.x, to.y - from.y);
  return straight < 12 ? direct : pts;
}

export function pathLength(pts: readonly Pt[]): number {
  let d = 0;
  for (let i = 1; i < pts.length; i++) d += Math.hypot(pts[i]!.x - pts[i - 1]!.x, pts[i]!.y - pts[i - 1]!.y);
  return d;
}

/**
 * Where the route goes: the player's own waypoint while one is set, else the guide's
 * target (the next step), else the main quest's, as long as it is on this map.
 */
export function routeGoal(state: SimState, area: Area): { at: Pt; label: string; own: boolean } | null {
  const wp = state.open?.waypoint;
  if (wp) return { at: wp, label: "Your waypoint", own: true };
  const t: ObjectiveTarget | null = state.guide?.target ?? state.quests.find((q) => q.state === "active" && q.main)?.target ?? null;
  if (!t || !Number.isFinite(t.x) || !Number.isFinite(t.y)) return null;
  if (t.area === area.id) {
    const live = t.entity !== undefined ? state.entities.find((e) => e.id === t.entity) : undefined;
    return { at: live ? { x: live.x, y: live.y } : { x: t.x, y: t.y }, label: t.label, own: false };
  }
  // Inside a building the target is its door out; on the world map, route from that door instead.
  return null;
}

/* ---------------------------------------------------------------- pixels */

export type Rgb = readonly [number, number, number];

export interface MapPalette {
  dark: boolean;
  ground: Record<string, Rgb>;
  groundDefault: Rgb;
  water: Rgb;
  deep: Rgb;
  /** Open sky between floating islands (assets/skyFloor.ts): water for the sim, not drawn as water. */
  sky: Rgb;
  street: Rgb;
  avenue: Rgb;
  path: Rgb;
  roof: Rgb;
  roofEdge: Rgb;
  cliff: Rgb;
  low: Rgb;
  pit: Rgb;
  block: Record<string, Rgb>;
}

const LIGHT_GROUND: Record<string, Rgb> = {
  downtown: [150, 152, 160], residential: [170, 184, 150], industrial: [150, 144, 132], harbor: [146, 158, 166],
  oldtown: [178, 160, 134], park: [128, 176, 104], village: [168, 182, 122], farmland: [190, 182, 122],
  wilds: [112, 160, 90], highlands: [156, 140, 106], wasteland: [186, 164, 126], shore: [216, 200, 146],
};

const LIGHT: MapPalette = {
  dark: false,
  ground: LIGHT_GROUND,
  groundDefault: [150, 168, 126],
  water: [96, 156, 206],
  deep: [70, 126, 184],
  sky: [212, 228, 242],
  street: [236, 232, 220],
  avenue: [255, 248, 228],
  path: [214, 192, 146],
  roof: [206, 196, 180],
  roofEdge: [120, 110, 98],
  cliff: [92, 86, 78],
  low: [104, 136, 84],
  pit: [40, 36, 34],
  block: {
    tree: [58, 112, 60], plant: [96, 150, 74], rock: [138, 138, 138], ore: [150, 112, 92], soil: [150, 120, 88],
    built: [176, 140, 96], station: [140, 96, 60], light: [255, 210, 110], seal: [92, 74, 96],
  },
};

const scale = (c: Rgb, k: number, add: Rgb = [0, 0, 0]): Rgb => [
  Math.min(255, Math.round(c[0] * k + add[0])), Math.min(255, Math.round(c[1] * k + add[1])), Math.min(255, Math.round(c[2] * k + add[2])),
];

const DARK: MapPalette = {
  dark: true,
  ground: Object.fromEntries(Object.entries(LIGHT_GROUND).map(([k, v]) => [k, scale(v, 0.44, [10, 12, 24])])),
  groundDefault: scale(LIGHT.groundDefault, 0.44, [10, 12, 24]),
  water: [22, 52, 92],
  deep: [14, 38, 72],
  sky: [58, 66, 96],
  street: [92, 98, 118],
  avenue: [126, 132, 150],
  path: [96, 86, 70],
  roof: [66, 70, 92],
  roofEdge: [30, 30, 44],
  cliff: [18, 18, 24],
  low: [30, 48, 34],
  pit: [6, 6, 8],
  block: Object.fromEntries(Object.entries(LIGHT.block).map(([k, v]) => [k, k === "light" ? v : scale(v, 0.5, [6, 6, 10])])),
};

/** Light parchment-like maps for the warm themes, dark night maps for the rest. */
export function paletteFor(theme: string): MapPalette {
  return theme === "parchment" || theme === "cozy" ? LIGHT : DARK;
}

const roadCache = new WeakMap<Area, Uint8Array>();
const buildingCache = new WeakMap<Area, Uint8Array>();

/** Per tile: 0 nothing, 1 path, 2 street, 3 avenue; roads stamped from the graph at their width. */
export function roadMask(area: Area): Uint8Array {
  const hit = roadCache.get(area);
  if (hit) return hit;
  const m = new Uint8Array(area.w * area.h);
  const g = area.open?.roads;
  if (g) {
    for (const e of g.edges) {
      if (e.kind === "water") continue;
      const a = g.nodes[e.a], b = g.nodes[e.b];
      if (!a || !b) continue;
      const v = e.kind === "avenue" ? 3 : e.kind === "street" ? 2 : 1;
      const r = Math.max(0.5, e.w / 2);
      const len = Math.hypot(b.x - a.x, b.y - a.y);
      const steps = Math.max(1, Math.ceil(len * 2));
      for (let s = 0; s <= steps; s++) {
        const cx = a.x + ((b.x - a.x) * s) / steps, cy = a.y + ((b.y - a.y) * s) / steps;
        for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++) {
          if (y < 0 || y >= area.h) continue;
          for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
            if (x < 0 || x >= area.w) continue;
            if ((x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2 > r * r) continue;
            const i = y * area.w + x;
            if (m[i]! < v) m[i] = v;
          }
        }
      }
    }
  }
  roadCache.set(area, m);
  return m;
}

/** Per tile: 1 when a building's footprint covers it. */
export function buildingMask(area: Area): Uint8Array {
  const hit = buildingCache.get(area);
  if (hit) return hit;
  const m = new Uint8Array(area.w * area.h);
  for (const b of area.open?.buildings ?? []) {
    for (let y = Math.max(0, b.rect.y); y < Math.min(area.h, b.rect.y + b.rect.h); y++) {
      for (let x = Math.max(0, b.rect.x); x < Math.min(area.w, b.rect.x + b.rect.w); x++) m[y * area.w + x] = 1;
    }
  }
  buildingCache.set(area, m);
  return m;
}

/** Edits as a lookup: cell index to [tile, block index]. */
export function editMap(cells: readonly number[] | undefined): Map<number, [number, number]> {
  const out = new Map<number, [number, number]>();
  if (!cells) return out;
  for (let i = 0; i + 2 < cells.length; i += 3) out.set(cells[i]!, [cells[i + 1]!, cells[i + 2]!]);
  return out;
}

/** Block kind for each block index of the world (index 0 is none). */
export function blockKinds(world: BuiltWorld, spec: GameSpec): string[] {
  const byId = new Map((spec.blocks ?? []).map((b) => [b.id, b.kind]));
  return (world.blocks ?? [""]).map((id) => (id ? byId.get(id) ?? "rock" : ""));
}

const hash = (x: number, y: number) => {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

/**
 * RGBA pixels of one chunk at `ppt` pixels per tile. District ground, water, cliffs,
 * roads, building roofs with an outline, and blocks (trees, rock, placed walls), with
 * the player's edits applied. Out-of-area tiles are transparent.
 */
export function chunkPixels(
  area: Area, kinds: readonly string[], pal: MapPalette, chunk: number, ppt: number, edits?: Map<number, [number, number]>,
): { w: number; h: number; data: Uint8ClampedArray<ArrayBuffer> } {
  const o = area.open!;
  const { size, cols } = chunkGrid(area);
  const x0 = (chunk % cols) * size, y0 = Math.floor(chunk / cols) * size;
  const w = size * ppt, h = size * ppt;
  const data = new Uint8ClampedArray(w * h * 4);
  const roads = roadMask(area), bld = buildingMask(area);
  const sky = skyMask(area);
  const land = (x: number, y: number) => x >= 0 && y >= 0 && x < area.w && y < area.h && !sky?.[y * area.w + x];
  const dcols = Math.ceil(area.w / o.districtCell);
  const styleOf = (x: number, y: number) => {
    const di = o.districtMap[Math.floor(y / o.districtCell) * dcols + Math.floor(x / o.districtCell)];
    return di === undefined ? "" : o.districts[di]?.style ?? "";
  };
  const put = (tx: number, ty: number, c: Rgb, edge?: Rgb) => {
    for (let py = 0; py < ppt; py++) {
      for (let px = 0; px < ppt; px++) {
        const onEdge = edge && (px === 0 || py === 0 || px === ppt - 1 || py === ppt - 1);
        const col = onEdge ? edge! : c;
        const k = (((ty - y0) * ppt + py) * w + (tx - x0) * ppt + px) * 4;
        data[k] = col[0];
        data[k + 1] = col[1];
        data[k + 2] = col[2];
        data[k + 3] = 255;
      }
    }
  };
  for (let ty = y0; ty < Math.min(area.h, y0 + size); ty++) {
    for (let tx = x0; tx < Math.min(area.w, x0 + size); tx++) {
      const i = ty * area.w + tx;
      const e = edits?.get(i);
      const tile = e ? e[0] : area.tiles[i]!;
      const blk = e ? e[1] : o.block[i] ?? 0;
      const ground = pal.ground[styleOf(tx, ty)] ?? pal.groundDefault;
      const n = hash(tx, ty);
      const g = scale(ground, 0.96 + n * 0.08);
      if (blk > 0) {
        const kind = kinds[blk] ?? "rock";
        put(tx, ty, g);
        const c = pal.block[kind] ?? pal.cliff;
        // Trees and plants are round blobs on the ground; walls and rock fill the tile.
        if (kind === "tree" || kind === "plant" || kind === "light") {
          const r = kind === "tree" ? ppt * 0.55 : ppt * 0.38;
          for (let py = 0; py < ppt; py++) for (let px = 0; px < ppt; px++) {
            if ((px + 0.5 - ppt / 2) ** 2 + (py + 0.5 - ppt / 2) ** 2 > r * r) continue;
            const k = (((ty - y0) * ppt + py) * w + (tx - x0) * ppt + px) * 4;
            data[k] = c[0];
            data[k + 1] = c[1];
            data[k + 2] = c[2];
          }
        } else {
          put(tx, ty, c);
        }
        continue;
      }
      if (bld[i]) {
        const nb = (dx: number, dy: number) => {
          const x = tx + dx, y = ty + dy;
          return x >= 0 && y >= 0 && x < area.w && y < area.h && bld[y * area.w + x] === 1;
        };
        const edge = !nb(1, 0) || !nb(-1, 0) || !nb(0, 1) || !nb(0, -1);
        put(tx, ty, edge ? pal.roofEdge : pal.roof);
        continue;
      }
      const r = roads[i]!;
      if (r) {
        put(tx, ty, r === 3 ? pal.avenue : r === 2 ? pal.street : pal.path);
        continue;
      }
      if (sky?.[i]) {
        // The void: pale sky, darker in a band along the islands' edges so each island stands out.
        const rim = land(tx - 1, ty) || land(tx + 1, ty) || land(tx, ty - 1) || land(tx, ty + 1);
        put(tx, ty, rim ? scale(pal.sky, 0.78) : n < 0.5 ? pal.sky : scale(pal.sky, 0.96));
      } else if (tile === Tile.Water) put(tx, ty, n < 0.5 ? pal.water : scale(pal.water, 0.97));
      else if (tile === Tile.Solid || tile === Tile.Breakable) put(tx, ty, pal.cliff);
      else if (tile === Tile.Low) put(tx, ty, pal.low);
      else if (tile === Tile.Pit) put(tx, ty, pal.pit);
      else put(tx, ty, g);
    }
  }
  return { w, h, data };
}

/** Chunks touched by a list of edited cells, so only those are redrawn. */
export function chunksOfCells(area: Area, cells: readonly number[]): Set<number> {
  const { size, cols } = chunkGrid(area);
  const out = new Set<number>();
  for (let i = 0; i + 2 < cells.length; i += 3) {
    const c = cells[i]!;
    out.add(Math.floor(Math.floor(c / area.w) / size) * cols + Math.floor((c % area.w) / size));
  }
  return out;
}
