/**
 * Shared state of one open-world generation: the tile layers every step reads
 * and writes, the districts, and the lists the later steps fill (roads,
 * crossings, sites, buildings). Steps live in their own modules and take an
 * `OpenGen`; each draws from its own forked RNG so adding draws in one step
 * never reshuffles another.
 */
import { OPEN, Tile, slot, type Building, type GameSpec, type Region } from "@gen/spec";
import { AreaBuilder } from "../canvas";
import type { WorldPlan } from "../plan";
import type { Rng } from "../rng";

/** Surface class of a tile: decides its material, what may be placed on it and its decor. */
export const S = {
  Ground: 0,
  Path: 1,
  Road: 2,
  Sidewalk: 3,
  Plaza: 4,
  Building: 5,
  Water: 6,
  Cliff: 7,
  Barrier: 8,
  Border: 9,
  Bridge: 10,
  Yard: 11,
  Park: 12,
  Pier: 13,
  Forest: 14,
  Field: 15,
} as const;

export const URBAN = new Set(["downtown", "residential", "industrial", "harbor", "oldtown", "village"]);

export interface District {
  idx: number;
  region: Region;
  id: string;
  style: string;
  urban: boolean;
  /** Size weight (S 1, M 1.6, L 2.4). */
  weight: number;
  /** Centre in tiles (the most inland cell of the district). */
  cx: number;
  cy: number;
  cells: number;
  /** Bounding box in tiles. */
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  /** Behind a gate: sealed along its whole border with one crossing per connection. */
  locked: boolean;
  /** The district touches these map edges (0 north, 1 east, 2 south, 3 west). */
  edges: number[];
}

export type RoadKind = "street" | "avenue" | "path" | "water";

export interface Seg {
  ax: number;
  ay: number;
  bx: number;
  by: number;
  kind: RoadKind;
  w: number;
}

export interface Gate {
  kind: string;
  ref: string;
  n: number;
}

export interface Crossing {
  /** District behind the barrier and the neighbour outside it. */
  d: number;
  q: number;
  gate?: Gate;
  /** "door" (key, flag, quest...), "bridge" (a door over water), "seal" (tool), "channel" (vehicle), "open". */
  kind: "door" | "bridge" | "seal" | "channel" | "open";
  /** Points on the road just outside and just inside the barrier. */
  outer: { x: number; y: number };
  inner: { x: number; y: number };
  /** Normal from q into d (axis aligned), and the corridor's centre on the border line. */
  nx: number;
  ny: number;
  mx: number;
  my: number;
  width: number;
  /** Tiles of the gate itself (door cells, seal blocks or channel water). */
  cells: number[];
  /** Door spawn uid, when the gate is a door. */
  door?: string;
  /** Landmark standing at this crossing (a cave mouth, a gate). */
  host?: string;
}

/** A point of interest site before it becomes a Poi. */
export interface Site {
  id: string;
  kind: string;
  name: string;
  d: number;
  x: number;
  y: number;
  /** Where the player stands to use it (tile centre). */
  door: { x: number; y: number };
  /** Door cell inside a building footprint, when it is a building with an entrance. */
  entrance?: { x: number; y: number };
  building?: number;
  interior?: string;
  /** Landmark from the spec, or a generated site. */
  landmark: boolean;
}

export interface OpenGenOpts {
  spec: GameSpec;
  seed: number;
  plan: WorldPlan;
  rng: Rng;
}

export class OpenGen {
  readonly spec: GameSpec;
  readonly seed: number;
  readonly plan: WorldPlan;
  readonly rng: Rng;
  readonly N: number;
  readonly cell = OPEN.districtCell;
  readonly cols: number;
  readonly districts: District[];
  readonly byId = new Map<string, District>();
  /** District index per district cell. */
  cellOwner: Int16Array;
  /** District index per tile (copy of the cell map at tile resolution). */
  owner: Uint8Array;
  tile: Uint8Array;
  surf: Uint8Array;
  /** 1: keep clear of blocks, decor obstacles and parked things. */
  keep: Uint8Array;
  elev: Float32Array;
  block: Uint16Array;
  /** Tiles that belong to a crossing corridor (barriers may not cover them). */
  corridor: Uint8Array;
  /** Tiles of a crossing's gate (door cells, seal blocks, channel water): roads never carve them. */
  gate: Uint8Array;
  /** Tiles carved by a recorded road segment: routes treat these as the network to join. */
  net: Uint8Array;
  /**
   * Islands layout (`spec.open.layout`): 1 on tiles of the channel between islands and
   * round the edge; undefined on land worlds. `skyGap`: the channel is open sky, not sea.
   */
  island?: Uint8Array;
  skyGap = false;
  readonly b: AreaBuilder;
  readonly segs: Seg[] = [];
  readonly crossings: Crossing[] = [];
  readonly sites: Site[] = [];
  readonly buildings: Building[] = [];
  /** Urban block rectangles per district (BSP leaves), for lots. */
  readonly leaves: { d: number; x: number; y: number; w: number; h: number }[] = [];
  readonly safe: { x: number; y: number; r: number }[] = [];
  /** Urban blocks kept open (plazas and parks), some reserved for a point of interest. */
  readonly openLeaves: { d: number; x: number; y: number; w: number; h: number; kind: "plaza" | "park"; for?: string }[] = [];
  /** Piers: root on the shore, end over the water, unit direction out to sea. */
  readonly piers: { d: number; rx: number; ry: number; ex: number; ey: number; dx: number; dy: number; used?: boolean }[] = [];
  /** Draw priority per decor entry (aligned with b.decor); the per-chunk budget keeps the highest. */
  readonly decoPri: number[] = [];
  /** Block ids by index, index 0 is "". */
  blockIds: string[] = [""];
  readonly hasVehicles: boolean;

  /** Add decor with a priority for the per-chunk budget (higher survives thinning). */
  deco(key: string, x: number, y: number, pri: number, opts: { scale?: number; flip?: boolean; light?: { r: number; color: string }; sway?: boolean; layer?: "far" | "back" | "mid" | "front" } = {}): void {
    this.b.decoKey(key, x, y, opts.layer ?? "mid", opts);
    this.decoPri.push(pri);
  }

  constructor(o: OpenGenOpts, regions: Region[]) {
    this.spec = o.spec;
    this.seed = o.seed;
    this.plan = o.plan;
    this.rng = o.rng;
    const n = OPEN.size[o.spec.open?.size ?? "M"];
    this.N = n;
    this.cols = Math.ceil(n / this.cell);
    const sizeW = { S: 1, M: 1.6, L: 2.4 } as const;
    this.districts = regions.map((r, idx) => {
      const style = r.district?.style ?? "wilds";
      return {
        idx, region: r, id: r.id, style, urban: URBAN.has(style), weight: sizeW[r.size],
        cx: n / 2, cy: n / 2, cells: 0, x0: 0, y0: 0, x1: n, y1: n, locked: false, edges: [],
      };
    });
    for (const d of this.districts) this.byId.set(d.id, d);
    this.cellOwner = new Int16Array(this.cols * this.cols);
    this.owner = new Uint8Array(n * n);
    this.tile = new Uint8Array(n * n);
    this.surf = new Uint8Array(n * n);
    this.keep = new Uint8Array(n * n);
    this.elev = new Float32Array(n * n);
    this.block = new Uint16Array(n * n);
    this.corridor = new Uint8Array(n * n);
    this.gate = new Uint8Array(n * n);
    this.net = new Uint8Array(n * n);
    const start = this.districts.find((d) => d.id === o.spec.start) ?? this.districts[0]!;
    this.b = new AreaBuilder({
      regionId: start.id, view: "top", layout: "top_open", biome: start.region.biome, palette: start.region.palette,
      lighting: start.region.lighting, weather: start.region.weather,
    }, n, n);
    this.hasVehicles = (o.spec.vehicles?.length ?? 0) > 0;
  }

  get start(): District {
    return this.byId.get(this.spec.start) ?? this.districts[0]!;
  }

  inside(x: number, y: number): boolean {
    return x >= 0 && y >= 0 && x < this.N && y < this.N;
  }

  /** Inside the world and off the outer impassable ring. */
  inner(x: number, y: number): boolean {
    const m = BORDER;
    return x >= m && y >= m && x < this.N - m && y < this.N - m;
  }

  idx(x: number, y: number): number {
    return y * this.N + x;
  }

  district(i: number): District {
    return this.districts[this.owner[i]!]!;
  }

  urbanAt(i: number): boolean {
    return this.districts[this.owner[i]!]!.urban;
  }

  /** Walkable for the reachability passes (Empty floor of any kind). */
  walk(i: number): boolean {
    return this.tile[i] === Tile.Empty;
  }

  /** Free natural ground: walkable, not road, path, building, yard or kept clear. */
  freeGround(i: number): boolean {
    const s = this.surf[i]!;
    return this.tile[i] === Tile.Empty && !this.keep[i] && !this.block[i] && (s === S.Ground || s === S.Park || s === S.Forest);
  }

  setSolid(i: number, surf: number): void {
    this.tile[i] = Tile.Solid;
    this.surf[i] = surf;
  }

  setGround(i: number, surf: number = S.Ground): void {
    this.tile[i] = Tile.Empty;
    this.surf[i] = surf;
  }

  /** Slot keys of a district's terrain parts. */
  key(d: District, part: Parameters<typeof slot.terrain>[1]): string {
    return slot.terrain(d.region.biome, part);
  }
}

/** Width of the impassable ring around the world. */
export const BORDER = 4;

export const N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;
export const N8 = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]] as const;

/**
 * Visit the square ring at Chebyshev distance r around (x, y), row by row; stop
 * when the visitor returns true. Spiral searches call it for r = 0, 1, 2...
 */
export function ring(x: number, y: number, r: number, visit: (x: number, y: number) => boolean): boolean {
  if (r === 0) return visit(x, y);
  for (let dx = -r; dx <= r; dx++) if (visit(x + dx, y - r)) return true;
  for (let dy = -r + 1; dy <= r - 1; dy++) { if (visit(x - r, y + dy)) return true; if (visit(x + r, y + dy)) return true; }
  for (let dx = -r; dx <= r; dx++) if (visit(x + dx, y + r)) return true;
  return false;
}

export const dist =(ax: number, ay: number, bx: number, by: number) => Math.sqrt((ax - bx) * (ax - bx) + (ay - by) * (ay - by));
