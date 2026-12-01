/**
 * AreaBuilder: a mutable grid plus the entity lists of one Area. Every layout
 * generator writes into one of these and calls `finish()`.
 */
import { Tile, slot, type Area, type Decor, type DecorCategory, type Exit, type Material, type Room, type Spawn, type Vec2 } from "@gen/spec";

export type SpawnProps = NonNullable<Spawn["props"]>;
export type GateSpec = { kind: string; ref: string; n: number };

export interface AreaInfo {
  regionId: string;
  view: "side" | "top";
  layout: string;
  biome: string;
  palette: string;
  lighting: string;
  weather: string;
}

export class AreaBuilder {
  w: number;
  h: number;
  tiles: number[];
  mat: number[];
  floor: number[] | undefined;
  readonly materials: Material[] = [{ key: "" }];
  private readonly matIdx = new Map<string, number>();
  readonly spawns: Spawn[] = [];
  readonly decor: Decor[] = [];
  readonly anchors: Record<string, Vec2> = {};
  readonly exits: Exit[] = [];
  readonly rooms: Room[] = [];
  readonly route: Vec2[] = [];
  private counters = new Map<string, number>();

  constructor(readonly info: AreaInfo, w: number, h: number, fill: number = Tile.Empty) {
    this.w = w;
    this.h = h;
    this.tiles = new Array(w * h).fill(fill);
    this.mat = new Array(w * h).fill(0);
    if (info.view === "top") this.floor = new Array(w * h).fill(0);
  }

  get biome(): string {
    return this.info.biome;
  }

  /* ------------------------------------------------------------ materials */

  material(key: string, cap?: string): number {
    const id = cap ? `${key}|${cap}` : key;
    let i = this.matIdx.get(id);
    if (i === undefined) {
      i = this.materials.length;
      this.materials.push(cap ? { key, cap } : { key });
      this.matIdx.set(id, i);
    }
    return i;
  }

  /** Standard material for a tile kind in this biome. */
  matFor(t: number): number {
    const b = this.biome;
    const side = this.info.view === "side";
    switch (t) {
      case Tile.Solid:
        return side ? this.material(slot.terrain(b, "ground"), slot.cap(b)) : this.material(slot.terrain(b, "wall"));
      case Tile.OneWay:
        return this.material(slot.terrain(b, "platform"), slot.cap(b));
      case Tile.Breakable:
      case Tile.Low:
        return this.material(slot.terrain(b, "wall"));
      case Tile.Ladder:
        return this.material(slot.terrain(b, "platform"));
      default:
        return 0;
    }
  }

  /* ----------------------------------------------------------------- grid */

  inside(x: number, y: number): boolean {
    return x >= 0 && y >= 0 && x < this.w && y < this.h;
  }

  get(x: number, y: number): number {
    return this.inside(x, y) ? this.tiles[y * this.w + x]! : Tile.Solid;
  }

  set(x: number, y: number, t: number, mat?: number): void {
    if (!this.inside(x, y)) return;
    const i = y * this.w + x;
    this.tiles[i] = t;
    this.mat[i] = mat ?? this.matFor(t);
  }

  fill(x: number, y: number, w: number, h: number, t: number, mat?: number): void {
    for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) this.set(xx, yy, t, mat);
  }

  setFloor(x: number, y: number, mat: number): void {
    if (!this.floor || !this.inside(x, y)) return;
    this.floor[y * this.w + x] = mat;
  }

  /** Resize keeping the top-left content (used by stages built left to right). */
  crop(w: number, h: number = this.h): void {
    const tiles = new Array(w * h).fill(Tile.Empty);
    const mat = new Array(w * h).fill(0);
    const floor = this.floor ? new Array(w * h).fill(0) : undefined;
    for (let y = 0; y < Math.min(h, this.h); y++)
      for (let x = 0; x < Math.min(w, this.w); x++) {
        tiles[y * w + x] = this.tiles[y * this.w + x];
        mat[y * w + x] = this.mat[y * this.w + x];
        if (floor) floor[y * w + x] = this.floor![y * this.w + x];
      }
    this.tiles = tiles;
    this.mat = mat;
    this.floor = floor;
    this.w = w;
    this.h = h;
  }

  /* ------------------------------------------------------------- entities */

  uid(prefix: string): string {
    const n = (this.counters.get(prefix) ?? 0) + 1;
    this.counters.set(prefix, n);
    return `${prefix}${n}`;
  }

  spawn(kind: Spawn["kind"], ref: string, x: number, y: number, extra: Partial<Spawn> = {}): Spawn {
    // "v": parked vehicles of an open world (W1 places them).
    const prefix = { enemy: "e", boss: "b", npc: "n", object: "o", pickup: "p", vehicle: "v" }[kind];
    const s: Spawn = { uid: this.uid(prefix), kind, ref, x: round2(x), y: round2(y), ...extra };
    this.spawns.push(s);
    return s;
  }

  /** A generator-placed object with no spec entry. */
  object(type: string, x: number, y: number, props?: SpawnProps, extra: Partial<Spawn> = {}): Spawn {
    const uid = this.uid("o");
    const s: Spawn = { uid, kind: "object", ref: `${this.info.regionId}_${type}_${uid}`, objectType: type, x: round2(x), y: round2(y), ...extra };
    if (props && Object.keys(props).length) s.props = props;
    this.spawns.push(s);
    return s;
  }

  deco(cat: DecorCategory, x: number, y: number, layer: Decor["layer"], opts: Partial<Decor> = {}): Decor {
    return this.decoKey(slot.prop(this.biome, cat), x, y, layer, opts);
  }

  decoKey(key: string, x: number, y: number, layer: Decor["layer"], opts: Partial<Decor> = {}): Decor {
    const d: Decor = { key, x: round2(x), y: round2(y), layer, scale: opts.scale ?? 1, flip: opts.flip ?? false };
    if (opts.light) d.light = opts.light;
    if (opts.sway) d.sway = true;
    this.decor.push(d);
    return d;
  }

  anchor(name: string, x: number, y: number): void {
    this.anchors[name] = { x: round2(x), y: round2(y) };
  }

  room(id: string, rect: { x: number; y: number; w: number; h: number }, beat: string, lock = false, seal = false): Room {
    const r: Room = { id, rect: { ...rect }, beat, lock, seal };
    this.rooms.push(r);
    return r;
  }

  exit(toArea: string, rect: { x: number; y: number; w: number; h: number }, gate?: GateSpec): Exit {
    const e: Exit = { id: `to_${toArea}`, rect: { ...rect }, toArea, toAnchor: `from:${this.info.regionId}` };
    if (gate) e.gate = { ...gate };
    this.exits.push(e);
    return e;
  }

  waypoint(x: number, y: number): void {
    const last = this.route[this.route.length - 1];
    if (last && Math.abs(last.x - x) < 0.01 && Math.abs(last.y - y) < 0.01) return;
    this.route.push({ x: round2(x), y: round2(y) });
  }

  finish(): Area {
    const i = this.info;
    // Cells filled in bulk (constructor fill, crop) get their standard material; top-view
    // walkable cells without a floor get the biome floor.
    const floorMat = i.view === "top" ? this.material(slot.terrain(i.biome, "floor")) : 0;
    for (let k = 0; k < this.tiles.length; k++) {
      const t = this.tiles[k]!;
      if (!this.mat[k] && t !== Tile.Empty) this.mat[k] = this.matFor(t);
      if (this.floor && !this.floor[k] && t !== Tile.Solid && t !== Tile.Pit) this.floor[k] = floorMat;
    }
    const area: Area = {
      id: i.regionId,
      regionId: i.regionId,
      view: i.view,
      layout: i.layout,
      w: this.w,
      h: this.h,
      tiles: this.tiles,
      mat: this.mat,
      materials: this.materials,
      rooms: this.rooms,
      spawns: this.spawns,
      decor: this.decor,
      anchors: this.anchors,
      exits: this.exits,
      biome: i.biome,
      palette: i.palette,
      lighting: i.lighting,
      weather: i.weather,
      backdrop: [slot.backdrop(i.biome, "far"), slot.backdrop(i.biome, "mid"), slot.backdrop(i.biome, "near")],
      route: this.route,
    };
    if (this.floor) area.floor = this.floor;
    return area;
  }
}

export const round2 = (v: number) => Math.round(v * 100) / 100;
