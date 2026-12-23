import { OPEN, Tile, slot, type Building, type GameSpec, type Region } from "@gen/spec";
import { AreaBuilder } from "../canvas";
import type { WorldPlan } from "../plan";
import type { Rng } from "../rng";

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
  weight: number;
  cx: number;
  cy: number;
  cells: number;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  locked: boolean;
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
  d: number;
  q: number;
  gate?: Gate;
  kind: "door" | "bridge" | "seal" | "channel" | "open";
  outer: { x: number; y: number };
  inner: { x: number; y: number };
  nx: number;
  ny: number;
  mx: number;
  my: number;
  width: number;
  cells: number[];
  door?: string;
  host?: string;
}

export interface Site {
  id: string;
  kind: string;
  name: string;
  d: number;
  x: number;
  y: number;
  door: { x: number; y: number };
  entrance?: { x: number; y: number };
  building?: number;
  interior?: string;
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
  cellOwner: Int16Array;
  owner: Uint8Array;
  tile: Uint8Array;
  surf: Uint8Array;
  keep: Uint8Array;
  elev: Float32Array;
  block: Uint16Array;
  corridor: Uint8Array;
  gate: Uint8Array;
  net: Uint8Array;
  island?: Uint8Array;
  skyGap = false;
  readonly b: AreaBuilder;
  readonly segs: Seg[] = [];
  readonly crossings: Crossing[] = [];
  readonly sites: Site[] = [];
  readonly buildings: Building[] = [];
  readonly leaves: { d: number; x: number; y: number; w: number; h: number }[] = [];
  readonly safe: { x: number; y: number; r: number }[] = [];
  readonly openLeaves: { d: number; x: number; y: number; w: number; h: number; kind: "plaza" | "park"; for?: string }[] = [];
  readonly piers: { d: number; rx: number; ry: number; ex: number; ey: number; dx: number; dy: number; used?: boolean }[] = [];
  readonly decoPri: number[] = [];
  blockIds: string[] = [""];
  readonly hasVehicles: boolean;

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

  walk(i: number): boolean {
    return this.tile[i] === Tile.Empty;
  }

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

  key(d: District, part: Parameters<typeof slot.terrain>[1]): string {
    return slot.terrain(d.region.biome, part);
  }
}

export const BORDER = 4;

export const N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;
export const N8 = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]] as const;

export function ring(x: number, y: number, r: number, visit: (x: number, y: number) => boolean): boolean {
  if (r === 0) return visit(x, y);
  for (let dx = -r; dx <= r; dx++) if (visit(x + dx, y - r)) return true;
  for (let dy = -r + 1; dy <= r - 1; dy++) { if (visit(x - r, y + dy)) return true; if (visit(x + r, y + dy)) return true; }
  for (let dx = -r; dx <= r; dx++) if (visit(x + dx, y + r)) return true;
  return false;
}

export const dist =(ax: number, ay: number, bx: number, by: number) => Math.sqrt((ax - bx) * (ax - bx) + (ay - by) * (ay - by));
