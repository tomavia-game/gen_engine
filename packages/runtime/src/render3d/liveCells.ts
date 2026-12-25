import * as THREE from "three";
import { Tile } from "@gen/spec";
import { hash01 } from "../assets/hash";
import { Geo, extrudeCell } from "./geo";
import { LOW_H, PIT_D } from "./context";

export interface CellLook {
  tile?: number;
  tint?: number;
}

export interface LiveMats {
  ground: THREE.Material;
  shaft: THREE.Material;
  walls: [THREE.Material, THREE.Material];
  low: [THREE.Material, THREE.Material];
  spike: THREE.Material;
  water: THREE.Material;
}

export interface LiveOptions {
  w: number;
  h: number;
  tiles: number[];
  wallH: (x: number, y: number) => number;
  hole: (tile: number) => boolean;
  top: THREE.Color;
  side: THREE.Color;
  deep: THREE.Color;
  bed: THREE.Color;
  waterY: number;
  mats: () => LiveMats;
}

const isWall = (v: number) => v === Tile.Solid || v === Tile.Breakable;
const WHITE = new THREE.Color(1, 1, 1);
const FLOOR = -0.004;

export class LiveCells3 {
  readonly group = new THREE.Group();
  private cells = new Map<number, THREE.Color | null>();
  private statics: { cut(cell: number): void }[] = [];
  private meshes: THREE.Mesh[] = [];
  private mats: LiveMats | null = null;
  private dirty = false;

  constructor(private o: LiveOptions) {}

  watch(g: { cut(cell: number): void }): void {
    this.statics.push(g);
  }

  get count(): number {
    return this.cells.size;
  }

  has(x: number, y: number): boolean {
    return this.cells.has(y * this.o.w + x);
  }

  set(x: number, y: number, look: CellLook): void {
    const { w, h, tiles } = this.o;
    if (x < 0 || y < 0 || x >= w || y >= h) return;
    const i = y * w + x;
    const same = look.tile === undefined || look.tile === tiles[i];
    if (same && look.tint === undefined) return;
    if (look.tile !== undefined) tiles[i] = look.tile;
    this.take(x, y);
    if (look.tint !== undefined) this.cells.set(i, look.tint === 0xffffff ? null : new THREE.Color(look.tint));
    if (!same) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) this.take(x + dx, y + dy);
    this.dirty = true;
  }

  private take(x: number, y: number): void {
    const { w, h } = this.o, i = y * w + x;
    if (x < 0 || y < 0 || x >= w || y >= h || this.cells.has(i)) return;
    this.cells.set(i, null);
    for (const g of this.statics) g.cut(i);
  }

  flush(): boolean {
    if (!this.dirty) return false;
    this.dirty = false;
    this.clear();
    const m = (this.mats ??= this.o.mats()), { w, h, tiles, hole } = this.o;
    const at = (x: number, y: number) => (x < 0 || y < 0 || x >= w || y >= h ? Tile.Solid : tiles[y * w + x]!);
    const ground = new Geo(), shaft = new Geo(), walls = new Geo(), low = new Geo(), water = new Geo(), spikes: THREE.BufferGeometry[] = [];
    const list = [...this.cells].map(([i, c]) => ({ x: i % w, y: Math.floor(i / w), v: tiles[i]!, c }));
    for (const { x, y, v, c } of list) {
      if (hole(v)) {
        this.shaft(shaft, x, y, v, (nx, ny) => hole(at(nx, ny)));
        if (v !== Tile.Pit) water.quad([[x, this.o.waterY, y + 1], [x + 1, this.o.waterY, y + 1], [x + 1, this.o.waterY, y], [x, this.o.waterY, y]], [[x, y + 1], [x + 1, y + 1], [x + 1, y], [x, y]], [1, 1, 1, 1], WHITE);
      } else {
        const occ = (cx: number, cy: number) => 1 - Math.min(0.45, [[-1, -1], [0, -1], [-1, 0], [0, 0]].reduce((n, [dx, dy]) => n + (isWall(at(cx + dx!, cy + dy!)) ? 0.16 : at(cx + dx!, cy + dy!) === Tile.Low ? 0.08 : 0), 0));
        ground.quad([[x, FLOOR, y + 1], [x + 1, FLOOR, y + 1], [x + 1, FLOOR, y], [x, FLOOR, y]], [[x, y + 1], [x + 1, y + 1], [x + 1, y], [x, y]], [occ(x, y + 1), occ(x + 1, y + 1), occ(x + 1, y), occ(x, y)].map((q) => q * 0.98), c ?? WHITE);
      }
      if (v === Tile.Hazard && !hole(v)) for (let k = 0; k < 9; k++) {
        const s = 0.8 + hash01(x * 3 + (k % 3), y * 3 + Math.floor(k / 3), 9) * 0.5;
        spikes.push(new THREE.ConeGeometry(0.11 * s, 0.34 * s, 5).translate(x + 0.2 + (k % 3) * 0.3, 0.17 * s, y + 0.2 + Math.floor(k / 3) * 0.3));
      }
    }
    const tinted = (base: THREE.Color, c: THREE.Color | null) => (c ? base.clone().multiply(c) : base);
    for (const part of [0, 1] as const) {
      for (const { x, y, v, c } of list) {
        if (isWall(v)) extrudeCell(walls, part, x, y, (nx, ny) => isWall(at(nx, ny)), this.o.wallH, tinted(this.o.top, c), tinted(this.o.side, c));
        else if (v === Tile.Low) extrudeCell(low, part, x, y, (nx, ny) => at(nx, ny) === Tile.Low, LOW_H, tinted(WHITE, c), tinted(WHITE, c));
      }
      walls.group(part);
      low.group(part);
    }
    this.put(ground, m.ground, false);
    this.put(shaft, m.shaft, false);
    this.put(water, m.water, false);
    this.put(walls, m.walls, true);
    this.put(low, m.low, true);
    for (const g of spikes) this.mesh(g, m.spike, true);
    return true;
  }

  private shaft(geo: Geo, x: number, y: number, v: number, open: (x: number, y: number) => boolean): void {
    const d = v === Tile.Pit ? PIT_D : 0.9, sh = v === Tile.Pit ? [0.05, 0.05, 0.9, 0.9] : [0.4, 0.4, 0.9, 0.9], { deep, bed } = this.o;
    const c = (k: number) => deep.clone().lerp(WHITE, k);
    if (!open(x, y - 1)) geo.quad([[x, -d, y], [x + 1, -d, y], [x + 1, 0, y], [x, 0, y]], [[x, d], [x + 1, d], [x + 1, 0], [x, 0]], sh, c(0.6));
    if (!open(x, y + 1)) geo.quad([[x + 1, -d, y + 1], [x, -d, y + 1], [x, 0, y + 1], [x + 1, 0, y + 1]], [[x + 1, d], [x, d], [x, 0], [x + 1, 0]], sh, c(0.4));
    if (!open(x - 1, y)) geo.quad([[x, -d, y + 1], [x, -d, y], [x, 0, y], [x, 0, y + 1]], [[y + 1, d], [y, d], [y, 0], [y + 1, 0]], sh, c(0.5));
    if (!open(x + 1, y)) geo.quad([[x + 1, -d, y], [x + 1, -d, y + 1], [x + 1, 0, y + 1], [x + 1, 0, y]], [[y, d], [y + 1, d], [y + 1, 0], [y, 0]], sh, c(0.5));
    geo.quad([[x, -d, y + 1], [x + 1, -d, y + 1], [x + 1, -d, y], [x, -d, y]], [[x, y + 1], [x + 1, y + 1], [x + 1, y], [x, y]], [1, 1, 1, 1], v === Tile.Pit ? new THREE.Color(0, 0, 0) : bed);
  }

  private put(geo: Geo, mat: THREE.Material | THREE.Material[], casts: boolean): void {
    if (!geo.idx.length) return;
    if (!geo.groups.length) geo.group(0);
    this.mesh(geo.build(), mat, casts);
  }

  private mesh(g: THREE.BufferGeometry, mat: THREE.Material | THREE.Material[], casts: boolean): void {
    const mesh = new THREE.Mesh(g, mat);
    mesh.castShadow = casts;
    mesh.receiveShadow = true;
    this.group.add(mesh);
    this.meshes.push(mesh);
  }

  private clear(): void {
    for (const m of this.meshes) {
      m.removeFromParent();
      m.geometry.dispose();
    }
    this.meshes = [];
  }

  dispose(): void {
    this.clear();
  }
}
