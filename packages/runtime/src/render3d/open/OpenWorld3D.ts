/**
 * The open-world part of the 3D renderer (R1, docs/OPENWORLD.md "3D renderer").
 * Renderer3D hands an area with `open` to this class, which owns:
 *
 * - terrain streaming: chunk meshes within the draw radius (96 tiles on high
 *   quality, 64 on low), nearest first, at most one build per frame inside a
 *   3 ms slice, released beyond the radius plus a chunk (ChunkStreamer);
 * - every surface in one texture array (LayerSet), procedural until art loads;
 * - buildings, roads, water, cliffs and the block layer (chunk.ts), trees,
 *   plants, props and decor as card batches per chunk, block edits rebuilding
 *   only their chunk when `state.open.edits.rev` moves;
 * - day and night from `state.open.clock` (sky, sun and moon, fog, windows,
 *   street lamps, headlights);
 * - vehicles (vehicles.ts), the orbit camera (orbitCam.ts), the build ghost
 *   and mining cracks (build.ts).
 *
 * The renderer never changes simulation state; everything here reads
 * `SimState` and the built world.
 */
import * as THREE from "three";
import { Flag, type Area, type Block, type BuiltWorld, type Building, type Decor, type EntityView, type GameSpec, type SimEvent, type SimState } from "@gen/spec";
import { paletteById, type Palette } from "@gen/design";
import type { AssetLibrary } from "../../assets/library";
import { hashStr } from "../../assets/hash";
import { hex, mix } from "../../assets/color";
import { objectArt, propArt } from "../../assets/placeholders";
import { categoryOf } from "../../render2d/decor";
import { buildBatch, type CardSpec, type SharedUniforms } from "../billboard";
import type { BlobLayer } from "../blobs";
import type { Fx3 } from "../fx";
import type { Lighting } from "../lighting";
import type { TexBridge } from "../textures";
import { BuildFx } from "./build";
import { buildChunk, CUBE_KINDS, facadeVariant, roadDecals, type ChunkEnv, type Decal } from "./chunk";
import { dayLight, type DayLight } from "./daynight";
import { FACADE_W, blockCanvas, facadeCanvas, groundCanvas, markingCanvas, openLook, roofCanvas, trimCanvas, zebraCanvas } from "./fallbackArt";
import { GlowBatch } from "./glows";
import { OpenHeights } from "./heights";
import { LayerSet, type LayerSpec } from "./layers";
import { OrbitCam } from "./orbitCam";
import { OpenSky } from "./sky";
import { ChunkStreamer } from "./streamer";
import { Vehicles3 } from "./vehicles";
import { makeWaterMaterial, makeWorldMaterial, type WaterUniforms, type WorldUniforms } from "./worldMaterial";

export interface OpenInit {
  spec: GameSpec;
  world: BuiltWorld;
  area: Area;
  lib: AssetLibrary;
  tex: TexBridge;
  shared: SharedUniforms;
  quality: "low" | "high";
  lighting: Lighting;
  blobs: BlobLayer;
  fx: Fx3;
  glowTex: THREE.Texture;
  anisotropy: number;
}

interface ChunkEntry {
  group: THREE.Group;
  meshes: THREE.Mesh[];
  lamps: { x: number; y: number; h: number; r: number; color: number }[];
  /** Upright cards of this chunk by texture; drawn by the shared batches. */
  cards: Map<THREE.Texture, CardSpec[]>;
  tris: number;
}

/**
 * Library facades are square, one storey per tile; a storey is FLOOR_H (about 2) tiles tall, so
 * each copy spans two tiles of wall to keep windows in proportion.
 */
const FACADE_REPEAT = FACADE_W / 2;

/** Draw radius in tiles by quality (docs/OPENWORLD.md "Streaming in the renderers"). */
export const DRAW_RADIUS = { high: 96, low: 64 } as const;
/** Time slice for chunk building per frame, ms. */
const BUILD_SLICE_MS = 3;

export class OpenWorld3D {
  readonly group = new THREE.Group();
  readonly cam = new OrbitCam();
  readonly heights: OpenHeights;
  readonly vehicles: Vehicles3;
  readonly glows: GlowBatch;
  private layers: LayerSet;
  private streamer: ChunkStreamer;
  private chunks = new Map<number, ChunkEntry>();
  private worldMat: THREE.MeshLambertMaterial;
  private waterMat: THREE.ShaderMaterial;
  private wu: WorldUniforms = { uLayers: { value: null }, uNight: { value: 0 }, uLit: { value: 0.4 } };
  private water: WaterUniforms;
  private sky = new OpenSky();
  private build: BuildFx;
  private decals = new Map<number, Decal[]>();
  private buildingsBy = new Map<number, Building[]>();
  private blockDefs: (Block | undefined)[];
  private blockOv = new Map<number, number>();
  private tileOv = new Map<number, number>();
  private editsRev = -1;
  private skirt: THREE.Mesh[] = [];
  private palettes = new Map<string, Palette>();
  private chunkEnv: ChunkEnv;
  private light: DayLight;
  private time = 0;
  private lastHour = -1;
  private fog: THREE.Fog;
  private cardArt = new Set<string>();
  private cardBatches: THREE.InstancedMesh[] = [];
  private stationSig = "";
  private cardsDirty = false;
  private cardAge = 0;
  readonly radius: number;
  /** Resolves when the art for surfaces, vehicles, peds and blocks has loaded (or failed). */
  readonly artReady: Promise<void>;
  /** Counters for the perf readout. */
  stats = { chunks: 0, built: 0, buildMs: 0, chunkTris: 0, layers: 0, layerArt: 0, texBytes: 0, cardBatches: 0 };

  constructor(private o: OpenInit) {
    const { area, spec, world } = o;
    this.radius = DRAW_RADIUS[o.quality];
    this.blockDefs = (world.blocks ?? []).map((id) => (id ? spec.blocks?.find((b) => b.id === id) : undefined));
    this.heights = new OpenHeights(area, (i) => {
      const d = this.blockDefs[area.open!.block[i] ?? 0];
      return !!d && d.solid;
    });
    this.layers = new LayerSet(o.quality === "high" ? 256 : 128, this.layerSpecs(), o.lib, o.anisotropy);
    this.wu.uLayers.value = this.layers.tex;
    this.worldMat = makeWorldMaterial(o.shared, this.wu);
    const look = openLook(area.biome);
    this.water = {
      uTime: { value: 0 },
      uDeep: { value: new THREE.Color(mix(look.water, 0x0a1a2a, 0.45)) },
      uShallow: { value: new THREE.Color(mix(look.water, 0xffffff, 0.1)) },
      uSky: { value: new THREE.Color(0xc0d8f0) },
      uLight: { value: 1 },
      uSun: { value: new THREE.Vector3(0, 1, 0) },
    };
    this.waterMat = makeWaterMaterial(this.water);
    this.streamer = new ChunkStreamer(area.w, area.h, area.open!.chunk, this.radius);
    this.chunkEnv = {
      area,
      heights: this.heights,
      layer: (id) => this.layers.layer(id),
      tileAt: (i) => this.tileOv.get(i) ?? area.tiles[i]!,
      blockAt: (i) => this.blockOv.get(i) ?? area.open!.block[i] ?? 0,
      blockDef: (b) => this.blockDefs[b],
      biomeAt: (x, y) => this.districtOf(x, y)?.biome ?? area.biome,
      asCube: (def) => CUBE_KINDS.has(def.kind) || (def.kind === "station" && !(this.cardArtFor(def) && this.o.lib.texture(`block:${def.id}`))) || (def.kind === "built" && !def.object),
    };
    // Lane paint and buildings by chunk.
    const C = area.open!.chunk, cols = Math.ceil(area.w / C);
    const ci = (x: number, y: number) => Math.min(this.streamer.rows - 1, Math.max(0, Math.floor(y / C))) * cols + Math.min(cols - 1, Math.max(0, Math.floor(x / C)));
    for (const d of roadDecals(area.open!.roads)) {
      const mx = (d.p[0]![0] + d.p[2]![0]) / 2, my = (d.p[0]![1] + d.p[2]![1]) / 2;
      const k = ci(mx, my);
      (this.decals.get(k) ?? this.decals.set(k, []).get(k)!).push(d);
    }
    for (const b of area.open!.buildings) {
      const k = ci(b.rect.x + b.rect.w / 2, b.rect.y + b.rect.h / 2);
      (this.buildingsBy.get(k) ?? this.buildingsBy.set(k, []).get(k)!).push(b);
    }
    this.glows = new GlowBatch(o.glowTex, o.shared, o.quality === "high" ? 900 : 400);
    this.vehicles = new Vehicles3({
      spec, lib: o.lib, tex: o.tex, shared: o.shared, blobs: o.blobs, glows: this.glows, lights: o.lighting, fx: o.fx,
      ground: (x, y) => this.heights.at(x, y), stand: (x, y) => this.heights.stand(x, y), quality: o.quality,
    });
    this.build = new BuildFx(spec, (x, y) => this.heights.at(x, y));
    this.cam.ground = (x, y) => this.heights.stand(x, y);
    this.fog = new THREE.Fog(0xc4d6e6, this.radius * 0.35, this.radius * 0.92);
    this.group.add(this.sky.group, this.vehicles.group, this.glows.mesh, this.build.group);
    this.buildSkirt();
    // Art for surfaces, vehicles and blocks starts loading now; layers and cards switch when it lands.
    this.artReady = o.lib.preload([...this.layers.slots(), ...(spec.vehicles ?? []).map((v) => `vehicle:${v.id}`), ...(spec.blocks ?? []).map((b) => `block:${b.id}`), ...(spec.peds ?? []).map((p) => `ped:${p.id}`), "vehicle:_wreck_car", "vehicle:_wreck_heavy", "vehicle:_wreck_bike"]);
    this.light = dayLight(spec.open?.clock.startHour ?? 12, this.paletteAt(area.anchors.start?.x ?? 0, area.anchors.start?.y ?? 0));
    this.stats.layers = this.layers.specs.length;
  }

  get fogObj(): THREE.Fog {
    return this.fog;
  }

  ground(x: number, y: number): number {
    return this.heights.at(x, y);
  }

  stand(x: number, y: number): number {
    return this.heights.stand(x, y);
  }

  private districtOf(x: number, y: number) {
    const o = this.o.area.open!;
    const cols = Math.ceil(this.o.area.w / o.districtCell);
    const c = o.districtMap[Math.max(0, Math.min(Math.floor(y / o.districtCell), Math.ceil(this.o.area.h / o.districtCell) - 1)) * cols + Math.max(0, Math.min(cols - 1, Math.floor(x / o.districtCell)))];
    return c === undefined ? undefined : o.districts[c];
  }

  private paletteAt(x: number, y: number): Palette {
    const id = this.districtOf(x, y)?.palette ?? this.o.area.palette;
    let p = this.palettes.get(id);
    if (!p) this.palettes.set(id, (p = paletteById(id)));
    return p;
  }

  /** Whether a station or plant has card art of its own. */
  private cardArtFor(def: Block): boolean {
    const key = `block:${def.id}`;
    const a = this.o.lib.choose(key)?.asset;
    return !!a && a.kind === "prop";
  }

  /** Every layer the world can need, from its materials, buildings and blocks. */
  private layerSpecs(): LayerSpec[] {
    const { area, spec, world } = this.o;
    const specs: LayerSpec[] = [];
    const seen = new Set<string>();
    const add = (s: LayerSpec) => {
      if (seen.has(s.id)) return;
      seen.add(s.id);
      specs.push(s);
    };
    const part = (key: string) => key.split(":")[2] ?? "floor";
    const biome = (key: string) => key.split(":")[1] ?? area.biome;
    // Layer 0 is the neutral fallback for unknown ids.
    add({ id: "default", make: (n) => groundCanvas("floor", area.biome, n) });
    for (const m of area.materials.slice(1)) {
      if (!m.key) continue;
      const p = part(m.key);
      add({ id: m.key, slot: m.key, roles: [p], make: (n) => groundCanvas(p, biome(m.key), n) });
    }
    for (const d of area.open!.districts) add({ id: `terrain:${d.biome}:wall`, slot: `terrain:${d.biome}:wall`, roles: ["wall"], make: (n) => groundCanvas("wall", d.biome, n) });
    add({ id: "trim", make: (n) => trimCanvas(n) });
    // Lane dashes: the first district biome with a marking strip in the library, else painted here.
    const markSlot = area.open!.districts.map((d) => `terrain:${d.biome}:marking`).find((k) => this.o.lib.has(k));
    add({ id: "marking:white", ...(markSlot ? { slot: markSlot, roles: ["marking"] } : {}), make: (n) => markingCanvas(n, 0xf0eee4, true) });
    add({ id: "marking:yellow", make: (n) => markingCanvas(n, 0xe8c23a, false) });
    add({ id: "zebra", make: (n) => zebraCanvas(n) });
    for (const b of area.open!.buildings) {
      const v = facadeVariant(b);
      const fb = biome(b.facade);
      add({ id: `facade:${b.facade}:${v}`, slot: b.facade, roles: ["facade"], repeatX: FACADE_REPEAT, make: (n) => facadeCanvas(n, n, fb, v, b.facade) });
      add({ id: b.roof, slot: b.roof, roles: ["roof"], make: (n) => roofCanvas(n, b.roof, fb === "downtown" ? 0x55565a : fb === "harbor" ? 0x6a5a52 : 0x5e5450) });
    }
    for (const id of world.blocks ?? []) {
      const def = id ? spec.blocks?.find((b) => b.id === id) : undefined;
      if (!def) continue;
      add({ id: `block:${def.id}`, slot: `block:${def.id}`, roles: ["block"], make: (n) => blockCanvas(def.kind === "station" ? "built" : def.kind, def.look.tags + " " + def.name, n, def.id) });
    }
    return specs;
  }

  /** A ring of sea (or land) around the area so the horizon never shows the void. */
  private buildSkirt(): void {
    const a = this.o.area;
    let water = 0, n = 0;
    for (let x = 0; x < a.w; x += 4) for (const y of [0, a.h - 1]) (n++, a.tiles[y * a.w + x] === 5 && water++);
    for (let y = 0; y < a.h; y += 4) for (const x of [0, a.w - 1]) (n++, a.tiles[y * a.w + x] === 5 && water++);
    const sea = water > n / 2;
    const E = 900;
    const rects: [number, number, number, number][] = [[-E, -E, a.w + 2 * E, E], [-E, a.h, a.w + 2 * E, E], [-E, 0, E, a.h], [a.w, 0, E, a.h]];
    const look = openLook(this.o.area.biome);
    for (const [x, y, w, h] of rects) {
      const g = new THREE.PlaneGeometry(w, h).rotateX(-Math.PI / 2).translate(x + w / 2, 0, y + h / 2);
      const m = sea ? new THREE.Mesh(g, this.waterMat) : new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: mix(look.floor, 0x3a3a30, 0.2) }));
      m.position.y = sea ? this.heights.waterAt(0, 0) : this.heights.at(1, 1) - 0.3;
      m.renderOrder = sea ? 2 : 0;
      m.frustumCulled = false;
      this.skirt.push(m);
      this.group.add(m);
    }
  }

  /** Recompute overrides from the sim's edit list; mark touched chunks dirty. */
  private applyEdits(state: SimState): void {
    const ed = state.open?.edits;
    if (!ed || ed.rev === this.editsRev) return;
    this.editsRev = ed.rev;
    const area = this.o.area;
    const before = new Set([...this.blockOv.keys(), ...this.tileOv.keys()]);
    this.blockOv.clear();
    this.tileOv.clear();
    for (let k = 0; k + 2 < ed.cells.length; k += 3) {
      const i = ed.cells[k]!;
      this.tileOv.set(i, ed.cells[k + 1]!);
      this.blockOv.set(i, ed.cells[k + 2]!);
      before.add(i);
    }
    const C = area.open!.chunk, cols = this.streamer.cols;
    const touched = new Set<number>();
    for (const i of before) {
      const x = i % area.w, y = Math.floor(i / area.w);
      // A changed tile can change its neighbours' faces too.
      for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= area.w || ny >= area.h) continue;
        touched.add(Math.floor(ny / C) * cols + Math.floor(nx / C));
      }
    }
    for (const c of touched) this.streamer.markDirty(c);
  }

  /** Card batches (decor, trees, plants, props) for one chunk, plus its lamps. */
  private chunkCards(ci: number, cards: ReturnType<typeof buildChunk>["cards"], lamps: ChunkEntry["lamps"]): Map<THREE.Texture, CardSpec[]> {
    const { lib, tex, area } = this.o;
    const by = new Map<THREE.Texture, CardSpec[]>();
    const coll = { add: (t: THREE.Texture, c: CardSpec) => (by.get(t) ?? by.set(t, []).get(t)!).push(c) };
    const white = new THREE.Color(1, 1, 1);
    const decorIdx = area.open!.chunkDecor[ci] ?? [];
    const addDecor = (d: Decor) => {
      const district = this.districtOf(d.x, d.y);
      const biome = district?.biome ?? area.biome;
      const look = openLook(biome);
      const cat = categoryOf(d.key);
      // Low quality draws one look per decor slot (no positional alternates): fewer textures, fewer draw calls.
      const hx = this.o.quality === "high" ? d.x : undefined, hy = this.o.quality === "high" ? d.y : undefined;
      const v = lib.visual(d.key, `prop:${biome}:${cat}:${hashStr(d.key + d.x + d.y) % 5}`, () => propArt(cat, look, `${d.key}:${Math.round(d.x)}:${Math.round(d.y)}`), hx, hy);
      const f = tex.frames(v, d.key, hx, hy).idle?.[0];
      if (!f) return;
      const h = v.tiles * v.scale * (d.scale || 1);
      const z = this.heights.at(d.x, d.y);
      coll.add(f.tex, { x: d.x, y: d.y, z, w: (h * f.w) / f.h, h, uv: f.uv, ax: f.ax, ay: f.ay, flip: d.flip, sway: d.sway || cat === "tall" || cat === "bush" ? (cat === "tall" ? 0.012 : 0.03) : 0, color: col(v.tint, white) });
      const light = d.light ?? v.light;
      if (light) lamps.push({ x: d.x, y: d.y, h: z + h * (cat === "light" ? 0.8 : 0.5), r: light.r, color: hex(light.color, 0xffc66b) });
    };
    for (const k of decorIdx) {
      const d = area.decor[k];
      if (d) addDecor(d);
    }
    for (const c of cards) {
      const def = c.def;
      const district = this.districtOf(c.x, c.y);
      const biome = district?.biome ?? area.biome;
      const look = openLook(biome);
      const key = `block:${def.id}`;
      let v;
      if (def.kind === "tree") {
        const alt = lib.has(key) ? key : `prop:${biome}:tall`;
        v = lib.visual(alt, `tree:${biome}:${hashStr(def.id + c.i) % 4}`, () => propArt("tall", look, `${def.id}:${c.i % 7}`), this.o.quality === "high" ? c.x : undefined, c.y);
      } else if (def.kind === "light") v = lib.visual(key, `ph:torch:${biome}`, () => objectArt("torch", look, 0xffb060));
      else {
        const alt = lib.has(key) ? key : `prop:${biome}:${def.kind === "plant" ? "bush" : "furniture"}`;
        v = lib.visual(alt, `plant:${biome}:${def.id}`, () => propArt(def.kind === "plant" ? "bush" : "furniture", look, def.id), c.x, c.y);
      }
      const fr = tex.frames(v, key, this.o.quality === "high" ? c.x : undefined, c.y);
      const f = (def.kind === "light" || def.light ? fr.on?.[0] : undefined) ?? fr.idle?.[0];
      if (!f) continue;
      const base = def.kind === "tree" ? 3.2 : def.kind === "light" ? 1.3 : 1.0;
      const h = (v.placeholder ? base : v.tiles * v.scale) * (def.kind === "tree" ? 0.9 + (hashStr(String(c.i)) % 5) * 0.06 : 1);
      coll.add(f.tex, { x: c.x, y: c.y, z: c.z, w: (h * f.w) / f.h, h, uv: f.uv, ax: f.ax, ay: f.ay, flip: (c.i & 1) === 1, sway: def.kind === "tree" ? 0.01 : def.kind === "plant" ? 0.03 : 0, color: col(v.tint, white) });
      if (def.light) lamps.push({ x: c.x, y: c.y, h: c.z + h * 0.8, r: 6, color: 0xffb060 });
      if (!v.placeholder) this.cardArt.add(key);
    }
    return by;
  }

  private buildOne(ci: number): void {
    const t0 = performance.now();
    this.disposeChunk(ci);
    const area = this.o.area;
    const cols = this.streamer.cols;
    const data = buildChunk(this.chunkEnv, ci % cols, Math.floor(ci / cols), this.buildingsBy.get(ci) ?? [], this.decals.get(ci) ?? []);
    const group = new THREE.Group();
    const meshes: THREE.Mesh[] = [];
    const geo = (a: typeof data.opaque) => {
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.BufferAttribute(a.pos, 3));
      g.setAttribute("normal", new THREE.BufferAttribute(a.nrm, 3));
      g.setAttribute("aUvw", new THREE.BufferAttribute(a.uv, 2));
      g.setAttribute("aLayer", new THREE.BufferAttribute(a.layer, 1));
      g.setAttribute("aMeta", new THREE.BufferAttribute(a.meta, 2));
      const b = data.box;
      g.boundingBox = new THREE.Box3(new THREE.Vector3(b.x0, b.z0, b.y0), new THREE.Vector3(b.x1, b.z1, b.y1));
      g.boundingSphere = g.boundingBox.getBoundingSphere(new THREE.Sphere());
      return g;
    };
    const m = new THREE.Mesh(geo(data.opaque), this.worldMat);
    m.receiveShadow = this.o.quality === "high";
    m.castShadow = this.o.quality === "high";
    group.add(m);
    meshes.push(m);
    if (data.water) {
      const w = new THREE.Mesh(geo(data.water), this.waterMat);
      w.renderOrder = 2;
      group.add(w);
      meshes.push(w);
    }
    const lamps: ChunkEntry["lamps"] = [];
    const cards = this.chunkCards(ci, data.cards, lamps);
    this.cardsDirty = true;
    this.group.add(group);
    this.chunks.set(ci, { group, meshes, lamps, cards, tris: (data.opaque.count + (data.water?.count ?? 0)) / 3 });
    this.streamer.built(ci);
    this.stats.built++;
    this.stats.buildMs = performance.now() - t0;
    void area;
  }

  private disposeChunk(ci: number): void {
    const e = this.chunks.get(ci);
    if (!e) return;
    e.group.removeFromParent();
    for (const m of e.meshes) {
      m.geometry.dispose();
      if (m.material !== this.worldMat && m.material !== this.waterMat) {
        (m.material as THREE.Material).dispose();
        (m as THREE.Mesh & { customDepthMaterial?: THREE.Material }).customDepthMaterial?.dispose();
      }
    }
    this.chunks.delete(ci);
    this.cardsDirty = true;
  }

  /**
   * Cards of every built chunk share one instanced batch per texture, so a forest
   * costs a handful of draw calls however many chunks it spans. Rebuilt a few
   * times a second at most while streaming.
   */
  private rebuildCards(dt: number): void {
    this.cardAge += dt;
    if (!this.cardsDirty || (this.cardBatches.length && this.cardAge < 0.25)) return;
    this.cardsDirty = false;
    this.cardAge = 0;
    for (const b of this.cardBatches) {
      b.removeFromParent();
      b.geometry.dispose();
      (b.material as THREE.Material).dispose();
      b.customDepthMaterial?.dispose();
      b.dispose();
    }
    const all = new Map<THREE.Texture, CardSpec[]>();
    for (const c of this.chunks.values()) for (const [t, l] of c.cards) {
      const a = all.get(t);
      if (a) for (const x of l) a.push(x);
      else all.set(t, l.slice());
    }
    this.cardBatches = [];
    for (const [t, l] of all) {
      const m = buildBatch(t, l, this.o.shared, { lean: 0.35, castShadow: this.o.quality === "high", seeThru: true });
      this.cardBatches.push(m);
      this.group.add(m);
    }
    this.stats.cardBatches = this.cardBatches.length;
  }

  /** Build everything within the radius now (first frame, teleports, screenshots). */
  flush(x: number, y: number): void {
    for (const i of this.streamer.within(x, y, this.radius)) if (!this.streamer.isHeld(i)) this.buildOne(i);
  }

  /** Stream chunks around the focus: nearest first, inside the time slice. */
  stream(x: number, y: number): void {
    const t0 = performance.now();
    let budget = 1;
    // When nothing near the focus exists yet (start, teleport), fill the inner ring at once.
    if (!this.streamer.isHeld(this.streamer.within(x, y, 0)[0] ?? -1)) budget = 9;
    for (;;) {
      const plan = this.streamer.plan(x, y, budget);
      for (const i of plan.drop) {
        this.disposeChunk(i);
        this.streamer.dropped(i);
      }
      if (!plan.build.length) break;
      for (const i of plan.build) this.buildOne(i);
      if (budget > 1 || performance.now() - t0 > BUILD_SLICE_MS) break;
      // Cheap chunks (open fields) leave time for another within the slice.
      if (this.stats.buildMs > BUILD_SLICE_MS / 2) break;
    }
    this.stats.chunks = this.chunks.size;
    let tris = 0;
    for (const c of this.chunks.values()) tris += c.tris;
    this.stats.chunkTris = tris;
  }

  /** Clock to sky, fog, lights and the shader's night uniforms. */
  private applyDay(state: SimState, fx: number, fy: number): void {
    const clock = state.open?.clock;
    const hour = clock?.hour ?? this.o.spec.open?.clock.startHour ?? 12;
    if (Math.abs(hour - this.lastHour) > 0.01 || this.lastHour < 0) {
      this.lastHour = hour;
      this.light = dayLight(hour, this.paletteAt(fx, fy));
    }
    const l = this.light;
    const L = this.o.lighting;
    L.hemi.color.set(l.hemiSky);
    L.hemi.groundColor.set(l.hemiGround);
    L.hemi.intensity = l.hemiI;
    L.key.color.set(l.keyColor);
    L.key.intensity = l.keyI;
    L.keyDir.set(...l.key);
    // The player carries no lantern in a lit city; the wilds at night get a small one so the player always reads.
    const wild = !this.o.area.open!.roads.edges.some((e) => e.kind === "street" || e.kind === "avenue");
    L.preset = { ...L.preset, lantern: wild && l.night > 0.5 ? 5 : 0, lanternI: 0.6 * l.night, props: 0.9 + l.lamps * 0.6, night: l.night > 0.5 };
    L.fogColor.set(l.fog);
    this.fog.color.set(l.fog);
    this.fog.near = this.cam.dist + this.radius * (0.18 + 0.12 * (1 - l.night));
    this.fog.far = this.cam.dist + this.radius * (0.86 - 0.08 * l.night);
    this.wu.uNight.value = l.night;
    this.wu.uLit.value = l.lit;
    this.water.uSky.value.set(mix(l.skyHorizon, l.fog, 0.4));
    this.water.uLight.value = Math.min(1.2, l.hemiI * 0.45 + l.keyI * 0.25);
    this.water.uSun.value.set(...(l.night > 0.5 ? l.moon : l.sun));
    this.sky.set(l);
    this.vehicles.lampsOn = l.lamps;
  }

  get day(): DayLight {
    return this.light;
  }

  /** Sim events the open world reacts to (mining cracks, placements). */
  handle(ev: SimEvent): void {
    if (ev.t === "block") {
      if (ev.state === "hit") this.build.hit(ev.x, ev.y, ev.block, ev.progress);
      else {
        this.build.clearAt(ev.x, ev.y);
        this.o.fx.dust(ev.x + 0.5, ev.y + 0.5, ev.state === "mined" ? 12 : 6, 0.6, 1.2);
      }
    }
  }

  /** The entity list Entities3 should draw: no vehicles (drawn here) and no walker while driving. */
  filterEntities(list: readonly EntityView[], playerId: number): EntityView[] {
    return list.filter((e) => e.kind !== "vehicle" && !(e.id === playerId && e.flags & Flag.Driving));
  }

  /** The vehicle the player is in, if any. */
  playerVehicle(state: SimState): number {
    const v = state.open?.vehicle?.entity;
    if (v !== undefined) return v;
    const pe = state.entities.find((e) => e.id === state.player.entity);
    if (!pe || !(pe.flags & Flag.Driving)) return -1;
    let best = -1, bd = 9;
    for (const e of state.entities) if (e.kind === "vehicle" && e.flags & Flag.Driving) {
      const d = Math.hypot(e.x - pe.x, e.y - pe.y);
      if (d < bd) (bd = d), (best = e.id);
    }
    return best;
  }

  /** Per frame, before the camera: day and night, edits, vehicles. */
  prepare(state: SimState, events: readonly SimEvent[], alpha: number, dt: number): void {
    this.time += dt;
    this.water.uTime.value = this.time;
    for (const ev of events) this.handle(ev);
    this.applyEdits(state);
    this.applyDay(state, this.cam.fx, this.cam.fy);
    if (this.layers.refresh(dt)) this.stats.layerArt = this.layers.artCount;
    // Stations draw as cubes until their art loads, then as props: rebuild once when that flips.
    const sig = (this.o.spec.blocks ?? []).filter((b) => b.kind === "station" && this.cardArtFor(b) && this.o.lib.texture(`block:${b.id}`)).map((b) => b.id).join();
    if (sig !== this.stationSig) {
      this.stationSig = sig;
      for (const i of this.chunks.keys()) this.streamer.markDirty(i);
    }
    this.glows.begin();
    this.vehicles.sync(state.entities, state.tick, alpha, dt, this.cam.yaw, this.playerVehicle(state));
    const pv = this.vehicles.pose(this.playerVehicle(state));
    this.cam.drive = pv ? { heading: pv.dir, speed: pv.speed } : null;
  }

  /** Per frame, after the camera moved: streaming, lamps, build ghost, sky. */
  finish(state: SimState, dt: number): void {
    const fx = this.cam.fx, fy = this.cam.fy;
    this.stream(fx, fy);
    this.rebuildCards(dt);
    const l = this.light;
    const L = this.o.lighting;
    // Lamps: halos for the ones in view range, the pool's point lights for the nearest.
    const R2 = 70 * 70;
    for (const c of this.chunks.values())
      for (const lp of c.lamps) {
        const d2 = (lp.x - fx) ** 2 + (lp.y - fy) ** 2;
        if (d2 > R2) continue;
        if (l.lamps > 0.02) {
          this.glows.add(lp.x, lp.h, lp.y, 1.6, lp.color, 0.55 * l.lamps);
          // A soft pool of light on the ground under the lamp.
          this.glows.pool(lp.x - lp.r * 0.45, this.heights.at(lp.x, lp.y) + 0.05, lp.y, lp.r * 0.9, lp.r * 0.9, 0, lp.color, 0.14 * l.lamps);
          L.add({ x: lp.x, y: lp.y, h: lp.h, r: lp.r, color: lp.color, i: l.lamps * 1.1, prio: 1, flicker: 0.2 });
        }
      }
    this.glows.end();
    this.build.update(dt, state.open?.build ?? null);
    this.sky.update(this.cam.cam.position);
    this.stats.texBytes = this.layers.bytes;
  }

  /** Mean colour per texture-array layer, for debugging uploads and art swaps. */
  layerReport(): string[] {
    return this.layers.report();
  }

  /** Chunks within the radius that are not built yet (0 once streaming has caught up). */
  pending(x: number, y: number): number {
    return this.streamer.within(x, y, this.radius).filter((i) => !this.streamer.isHeld(i)).length;
  }

  dispose(): void {
    for (const i of [...this.chunks.keys()]) this.disposeChunk(i);
    this.cardsDirty = true;
    this.cardAge = 1;
    this.rebuildCards(0);
    this.streamer.clear();
    for (const m of this.skirt) {
      m.geometry.dispose();
      if (m.material !== this.waterMat) (m.material as THREE.Material).dispose();
    }
    this.vehicles.dispose();
    this.glows.dispose();
    this.build.dispose();
    this.sky.dispose();
    this.layers.dispose();
    this.worldMat.dispose();
    this.waterMat.dispose();
    this.group.removeFromParent();
  }
}

const col = (c: number, white: THREE.Color): THREE.Color => (c === 0xffffff ? white : new THREE.Color(c));
