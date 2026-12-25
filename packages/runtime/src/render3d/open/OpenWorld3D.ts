import * as THREE from "three";
import { CAMERA, DRAWN_FX, Flag, OPEN_FAIR, PAINTED_ROAD_STYLES, slot, topWalkSpeed, type Area, type Block, type BuiltWorld, type Building, type CameraMode, type Decor, type EntityView, type GameSpec, type SimEvent, type SimState } from "@gen/spec";
import { paletteById, type Palette } from "@gen/design";
import { drawnVehicle } from "../../drawn/car";
import { drawnWorld, type DrawnWorld } from "../../drawn/facade";
import { litWindows } from "../../drawn/windows";
import { drawnDay, drawnFamily } from "../../drawn/light";
import type { BiomeLook } from "../../assets/biomes";
import type { AssetLibrary } from "../../assets/library";
import { hashStr } from "../../assets/hash";
import { hex, mix } from "../../assets/color";
import { objectArt, propArt } from "../../assets/placeholders";
import { categoryOf } from "../../render2d/decor";
import { CARD_NEAR, buildBatch, type CardSpec, type NearKind, type SharedUniforms } from "../billboard";
import type { BlobLayer } from "../blobs";
import type { Fx3 } from "../fx";
import type { Lighting } from "../lighting";
import type { TexBridge } from "../textures";
import { BuildFx } from "./build";
import { blockHeight, buildChunk, CUBE_KINDS, FLOOR_H, facadeVariant, roadDecals, roofRise, type ChunkEnv, type Decal } from "./chunk";
import { Cutaway, focusSamples, occluders, type CutBox, type P3 } from "./cutaway";
import { DynCards, Peds3 } from "./crowd";
import { orderBodies } from "./flesh/labelFit";
import { PoiFronts, planFronts } from "./poiFronts";
import { dayLight, type DayLight } from "./daynight";
import { FACADE_W, blockCanvas, facadeCanvas, groundCanvas, markingCanvas, openLook, roofCanvas, trimCanvas, zebraCanvas } from "./fallbackArt";
import { Gates3 } from "./gates";
import { GlowBatch } from "./glows";
import { OpenHeights } from "./heights";
import { LayerSet, type LayerSpec } from "./layers";
import { CameraRig } from "./rig";
import { handlingFor } from "../../feel";
import { TC } from "./heights";
import { OPEN_EXTRAS, type OpenExtra } from "./extras";
import { OpenSky } from "./sky";
import { SkyClouds } from "./skyClouds";
import { CLOUD_DROP, SkyVoid } from "./skyVoid";
import { skyAt } from "../../assets/skyFloor";
import { ChunkStreamer } from "./streamer";
import { FOG_SPAN, FOG_SPAN_OVERHEAD, easeFog, fogTarget, hazeColor, hazeRange } from "./fogHaze";
import { Vehicles3 } from "./vehicles";
import { Decals3, skidCanvas } from "./decals";
import { SKID, TREE_FALL_S, TREE_LAND_AT, ownMarkColor, treeFall } from "./feedback";
import type { DynCard } from "./crowd";
import { FxArt3 } from "./fxArt";
import { ScarCovers, scarTint } from "./scarCover";
import type { OpenScars } from "../../scars/open";
import { MAX_CUT, cutUniforms, makeWaterMaterial, makeWorldMaterial, type WaterUniforms, type WorldUniforms } from "./worldMaterial";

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
  scars?: OpenScars | null;
}

interface ChunkEntry {
  group: THREE.Group;
  meshes: THREE.Mesh[];
  lamps: { x: number; y: number; h: number; r: number; color: number }[];
  cards: Map<THREE.Texture, CardSpec[]>;
  tris: number;
}

const FACADE_REPEAT = FACADE_W / 2;

const LANDMARK_MAX_H = 4.2;

export const DRAW_RADIUS = { high: 96, low: 64 } as const;
const BUILD_SLICE_MS = 3;

export class OpenWorld3D {
  readonly group = new THREE.Group();
  readonly cam = new CameraRig();
  fadeRing: { x: number; y: number; inner: number; outer: number } | null = null;
  private buildingAt: Int32Array;
  readonly heights: OpenHeights;
  readonly skyVoid: SkyVoid | null;
  private clouds: SkyClouds | null = null;
  readonly vehicles: Vehicles3;
  readonly glows: GlowBatch;
  readonly scorch: Decals3;
  readonly skids: Decals3;
  private pvId = -1;
  private falling: { tex: THREE.Texture; card: DynCard; t: number; side: number; dusted: boolean }[] = [];
  private fxArt: FxArt3;
  private fxArtSet = false;
  private gates: Gates3;
  private gatesSeen = false;
  private pedCards: DynCards;
  private peds: Peds3;
  private fronts: PoiFronts;
  private frontDecor: Set<string>;
  private layers: LayerSet;
  private streamer: ChunkStreamer;
  private chunks = new Map<number, ChunkEntry>();
  private worldMat: THREE.MeshLambertMaterial;
  private scarCovers: ScarCovers | null = null;
  private waterMat: THREE.ShaderMaterial;
  private wu: WorldUniforms = { uLayers: { value: null }, uNight: { value: 0 }, uLit: { value: 0.4 }, ...cutUniforms() };
  private water: WaterUniforms;
  private sky = new OpenSky();
  private build: BuildFx;
  private decals = new Map<number, Decal[]>();
  private buildingsBy = new Map<number, Building[]>();
  private buildingIdx = new Map<number, number[]>();
  private cutBoxes = new Map<number, CutBox>();
  private cutaway = new Cutaway();
  private blockDefs: (Block | undefined)[];
  private blockOv = new Map<number, number>();
  private tileOv = new Map<number, number>();
  private editsRev = -1;
  private skirt: THREE.Mesh[] = [];
  private palettes = new Map<string, Palette>();
  private drawn: DrawnWorld | null = null;
  private chunkEnv: ChunkEnv;
  private light: DayLight;
  private time = 0;
  private lastHour = -1;
  private fog: THREE.Fog;
  private fogAmt = -1;
  private cardArt = new Set<string>();
  private cardBatches: THREE.InstancedMesh[] = [];
  private stationSig = "";
  private cardsDirty = false;
  private cardAge = 0;
  readonly radius: number;
  private extras: OpenExtra[] = [];
  readonly artReady: Promise<void>;
  stats = { chunks: 0, built: 0, buildMs: 0, chunkTris: 0, layers: 0, layerArt: 0, texBytes: 0, cardBatches: 0, cut: 0, crowdDraws: 0 };

  constructor(private o: OpenInit) {
    const { area, spec, world } = o;
    this.radius = DRAW_RADIUS[o.quality];
    this.drawn = drawnWorld(spec, area);
    this.blockDefs = (world.blocks ?? []).map((id) => (id ? spec.blocks?.find((b) => b.id === id) : undefined));
    this.heights = new OpenHeights(area, (i) => {
      const d = this.blockDefs[area.open!.block[i] ?? 0];
      return !!d && d.solid;
    });
    this.skyVoid = SkyVoid.of(area, this.heights);
    this.layers = new LayerSet(o.quality === "high" ? 256 : 128, this.layerSpecs(), o.lib, o.anisotropy);
    this.wu.uLayers.value = this.layers.tex;
    this.worldMat = makeWorldMaterial(o.shared, this.wu, litWindows(drawnFamily(spec)), !!o.scars);
    this.scarCovers = o.scars ? new ScarCovers(o.scars) : null;
    const look = this.lookOf(area.biome);
    this.water = {
      uTime: { value: 0 },
      uDeep: { value: new THREE.Color(mix(look.water, 0x06121e, 0.55)) },
      uShallow: { value: new THREE.Color(mix(look.water, 0x7fd6c8, 0.3)) },
      uSky: { value: new THREE.Color(0xc0d8f0) },
      uLight: { value: 1 },
      uSun: { value: new THREE.Vector3(0, 1, 0) },
    };
    this.waterMat = makeWaterMaterial(this.water);
    this.streamer = new ChunkStreamer(area.w, area.h, area.open!.chunk, this.radius);
    this.chunkEnv = {
      area,
      heights: this.heights,
      sky: this.skyVoid,
      layer: (id) => this.layers.layer(id),
      roofLayer: (b) => (this.drawn ? this.layers.layer(`roof:${b.facade.startsWith("terrain:") ? b.facade.split(":")[1]! : area.biome}`) : null),
      tileAt: (i) => this.tileOv.get(i) ?? area.tiles[i]!,
      blockAt: (i) => this.blockOv.get(i) ?? area.open!.block[i] ?? 0,
      blockDef: (b) => this.blockDefs[b],
      biomeAt: (x, y) => this.districtOf(x, y)?.biome ?? area.biome,
      asCube: (def) => (propBlock(def) ? !this.propArtLoaded(def) : CUBE_KINDS.has(def.kind)),
    };
    const C = area.open!.chunk, cols = Math.ceil(area.w / C);
    const ci = (x: number, y: number) => Math.min(this.streamer.rows - 1, Math.max(0, Math.floor(y / C))) * cols + Math.min(cols - 1, Math.max(0, Math.floor(x / C)));
    const paintedRoad = (e: { a: number; b: number }) => {
      const na = area.open!.roads.nodes[e.a]!, nb = area.open!.roads.nodes[e.b]!;
      const d = this.districtOf((na.x + nb.x) / 2, (na.y + nb.y) / 2);
      return !d || PAINTED_ROAD_STYLES.has(d.style);
    };
    for (const d of roadDecals(area.open!.roads, paintedRoad)) {
      const mx = (d.p[0]![0] + d.p[2]![0]) / 2, my = (d.p[0]![1] + d.p[2]![1]) / 2;
      const k = ci(mx, my);
      (this.decals.get(k) ?? this.decals.set(k, []).get(k)!).push(d);
    }
    area.open!.buildings.forEach((b, bi) => {
      const k = ci(b.rect.x + b.rect.w / 2, b.rect.y + b.rect.h / 2);
      (this.buildingsBy.get(k) ?? this.buildingsBy.set(k, []).get(k)!).push(b);
      (this.buildingIdx.get(k) ?? this.buildingIdx.set(k, []).get(k)!).push(bi);
    });
    this.glows = new GlowBatch(o.glowTex, o.shared, o.quality === "high" ? 900 : 400);
    this.gates = new Gates3(area, (b) => this.blockDefs[b], this.heights, this.glows);
    this.chunkEnv.gap = (i) => this.gates.gapTiles().has(i);
    this.scorch = new Decals3(o.tex, (x, y) => this.heights.at(x, y), o.quality);
    this.fxArt = new FxArt3(o.lib, o.tex, o.shared, (x, y) => this.heights.at(x, y), o.quality);
    o.fx.vehicleAt = (x, y, id) => this.vehicles.blastAt(x, y, id);
    o.fx.vehicleKind = (id) => this.vehicles.kindOf(id);
    o.fx.onScorch = (x, y, r) => this.scorch.blast(x, y, r);
    this.skids = new Decals3(o.tex, (x, y) => this.heights.at(x, y), o.quality, { key: "skid:procedural", make: () => skidCanvas(), cap: SKID.cap, timing: { hold: SKID.holdS, ageFade: SKID.fadeS } });
    o.fx.onSkid = (m) => void this.skids.pool.streak(m.x, m.y, m.wid / 2, m.dir, m.len / m.wid, SKID.alpha);
    o.fx.vehicleShape = (id) => this.vehicles.shape(id);
    o.fx.ownVehicle = () => this.pvId;
    this.vehicles = new Vehicles3({
      spec, lib: o.lib, tex: o.tex, shared: o.shared, blobs: o.blobs, glows: this.glows, lights: o.lighting, fx: o.fx, decals: this.scorch,
      ground: (x, y) => this.heights.at(x, y), stand: (x, y) => this.heights.stand(x, y), quality: o.quality,
      void: this.skyVoid ? (x, y) => skyAt(this.skyVoid!.mask, area, x, y) : undefined,
    });
    if (this.skyVoid) o.fx.noWater = (x, y) => skyAt(this.skyVoid!.mask, area, x, y);
    this.vehicles.ownColor = ownMarkColor(hex(this.paletteAt(0, 0).accent));
    const family = drawnFamily(spec);
    if (family) this.vehicles.shapeOf = (k, c, s, r) => drawnVehicle(k, c, s, r, family);
    this.vehicles.paint = (c) => this.drawn?.paint(c) ?? c;
    this.vehicles.lampsAt = () => this.chunks.values();
    this.build = new BuildFx(spec, (x, y) => this.heights.at(x, y));
    this.pedCards = new DynCards(o.shared, { lean: 0.4, castShadow: o.quality === "high", seeThru: true, fade: true });
    this.peds = new Peds3({ spec, lib: o.lib, tex: o.tex, blobs: o.blobs, ground: (x, y) => this.heights.at(x, y) }, this.pedCards);
    this.cam.ground = (x, y) => this.heights.stand(x, y);
    this.cam.pickYaw = (x, y) => this.bestYaw(x, y);
    this.buildingAt = new Int32Array(area.w * area.h).fill(-1);
    area.open!.buildings.forEach((b, bi) => {
      for (let y = Math.max(0, b.rect.y); y < Math.min(area.h, b.rect.y + b.rect.h); y++)
        for (let x = Math.max(0, b.rect.x); x < Math.min(area.w, b.rect.x + b.rect.w); x++) this.buildingAt[y * area.w + x] = bi;
    });
    this.cam.blocked = (x, h, z) => this.solidAt(x, h, z);
    this.cam.setFeel(handlingFor(spec), topWalkSpeed(spec));
    this.fog = new THREE.Fog(0xc4d6e6, this.radius * 0.35, this.radius * 0.92);
    this.fronts = new PoiFronts(planFronts(area, (p) => area.open!.districts.find((d) => d.regionId === p.district)?.biome ?? area.biome), o.lib, o.tex, (x, y) => this.heights.at(x, y), area, o.shared);
    this.frontDecor = this.fronts.replaced;
    this.group.add(this.sky.group, this.gates.group, this.vehicles.group, this.pedCards.group, this.fronts.group, this.glows.mesh, this.build.group, this.scorch.mesh, this.skids.mesh, this.fxArt.group);
    this.buildSkirt();
    this.artReady = o.lib.preload([...this.layers.slots(), ...this.fronts.plans.flatMap((p) => p.keys), ...(spec.vehicles ?? []).map((v) => `vehicle:${v.id}`), ...(spec.blocks ?? []).map((b) => `block:${b.id}`), ...(spec.peds ?? []).map((p) => `ped:${p.id}`),
      ...(spec.creatures ?? []).filter((c) => c.kind !== "fish").map((c) => `creature:${c.id}`), ...spec.items.map((i) => `item:${i.id}`),
      "vehicle:_wreck_car", "vehicle:_wreck_heavy", "vehicle:_wreck_bike",
      ...(spec.vehicles ?? []).map((v) => `vehicle:${v.id}#wreck`), "vehicle:_wreck_boat", "vehicle:_wreck_cart", "vehicle:_wreck_hover",
      ...DRAWN_FX.open.map((f) => slot.fx(f))].filter((k) => o.lib.has(k)));
    this.light = this.dayAt(spec.open?.clock.startHour ?? 12, this.paletteAt(area.anchors.start?.x ?? 0, area.anchors.start?.y ?? 0));
    this.stats.layers = this.layers.specs.length;
    const ctx = {
      init: o,
      group: this.group,
      ground: (x: number, y: number) => this.ground(x, y),
      stand: (x: number, y: number) => this.stand(x, y),
      solid: (x: number, h: number, y: number) => this.solidAt(x, h, y),
      view: () => ({ x: this.cam.fx, y: this.cam.fy, yaw: this.cam.yaw, camera: this.cam.cam, pitch: this.cam.viewPitch, mode: this.cam.mode, fade: this.fadeRing, lift: this.cam.drive ? 0 : this.cam.lift }),
    };
    for (const make of OPEN_EXTRAS) {
      const layer = make(ctx);
      if (layer) this.extras.push(layer);
    }
  }

  get fogObj(): THREE.Fog {
    return this.fog;
  }

  setCameraMode(mode: CameraMode): void {
    this.cam.setMode(mode);
  }

  solidAt(x: number, h: number, z: number): boolean {
    const a = this.o.area;
    if (x < 0 || z < 0 || x >= a.w || z >= a.h) return false;
    if (h < this.heights.at(x, z) + 0.2) return true;
    const i = Math.floor(z) * a.w + Math.floor(x);
    const bi = this.buildingAt[i]!;
    if (bi >= 0) return h < (this.deckOf(bi) ?? this.cutBox(bi).top - 0.35) + 0.35;
    const c = this.heights.cls[i];
    if (c === TC.Block) {
      const def = this.blockDefs[this.chunkEnv.blockAt(i)];
      return !!def && h < this.heights.tile[i]! + blockHeight(def) + 0.1;
    }
    if (c === TC.Rock) return h < this.heights.tile[i]! + 1.6;
    return false;
  }

  ground(x: number, y: number): number {
    return this.heights.at(x, y);
  }

  private decks = new Map<number, number>();

  private deckOf(bi: number): number | null {
    const b = this.o.area.open!.buildings[bi];
    if (!b?.walkRoof) return null;
    let d = this.decks.get(bi);
    if (d === undefined) {
      const r = this.heights.range(b.rect.x, b.rect.y, b.rect.w, b.rect.h);
      this.decks.set(bi, (d = r.hi + Math.max(1, b.floors) * FLOOR_H + 0.12));
    }
    return d;
  }

  deckAt(x: number, y: number): number | null {
    const a = this.o.area;
    const ix = Math.floor(x), iy = Math.floor(y);
    if (ix < 0 || iy < 0 || ix >= a.w || iy >= a.h) return null;
    const bi = this.buildingAt[iy * a.w + ix]!;
    return bi >= 0 ? this.deckOf(bi) : null;
  }

  private roofUnder(x: number, y: number): number {
    const a = this.o.area;
    const ix = Math.floor(x), iy = Math.floor(y);
    if (ix < 0 || iy < 0 || ix >= a.w || iy >= a.h) return -1;
    const bi = this.buildingAt[iy * a.w + ix]!;
    return bi >= 0 && this.deckOf(bi) !== null ? bi : -1;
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
    if (!p) this.palettes.set(id, (p = this.drawn ? this.drawn.palette(id, this.districtOf(x, y)?.biome ?? this.o.area.biome) : paletteById(id)));
    return p;
  }

  private lookOf(biome: string): BiomeLook {
    return this.drawn?.look(biome) ?? openLook(biome);
  }

  private dayAt(hour: number, pal: Palette): DayLight {
    const l = dayLight(hour, pal), f = drawnFamily(this.o.spec);
    return f ? drawnDay(l, f, pal) : l;
  }

  private lamps = new Map<string, string | undefined>();

  private lampOf(key: string): string | undefined {
    if (this.lamps.has(key)) return this.lamps.get(key);
    const pool = this.o.lib.pool(key);
    const words = (a: (typeof pool)[number]) => `${a.id} ${a.tags.join(" ")}`;
    const pick =
      pool.find((a) => /street_lamp|lamp_post|gas_lamp|harbor_lamp|harbour_lamp|work_lamp|lamppost/.test(a.id)) ??
      pool.find((a) => /\blamp\b/.test(words(a)) && /\b(street|post|road)\b/.test(words(a))) ??
      pool.find((a) => /\blamp\b/.test(words(a)) && !/clock|vending|sign|neon/.test(words(a)));
    this.lamps.set(key, pick?.id);
    return pick?.id;
  }

  private propArtLoaded(def: Block): boolean {
    return this.cardArtFor(def) && !!this.o.lib.texture(`block:${def.id}`);
  }

  private cardArtFor(def: Block): boolean {
    const key = `block:${def.id}`;
    const a = this.o.lib.choose(key)?.asset;
    return !!a && a.kind === "prop";
  }

  private layerSpecs(): LayerSpec[] {
    const { area, spec, world } = this.o;
    const drawn = this.drawn;
    const specs: LayerSpec[] = [];
    const seen = new Set<string>();
    const add = (s: LayerSpec, own?: (d: DrawnWorld, n: number) => HTMLCanvasElement) => {
      if (seen.has(s.id)) return;
      seen.add(s.id);
      specs.push(drawn && own ? { id: s.id, make: (n) => own(drawn, n) } : s);
    };
    const part = (key: string) => key.split(":")[2] ?? "floor";
    const biome = (key: string) => key.split(":")[1] ?? area.biome;
    add({ id: "default", make: (n) => groundCanvas("floor", area.biome, n) }, (d, n) => d.ground("floor", area.biome, n));
    for (const m of area.materials.slice(1)) {
      if (!m.key) continue;
      const p = part(m.key);
      add({ id: m.key, slot: m.key, roles: [p], make: (n) => groundCanvas(p, biome(m.key), n) }, (d, n) => d.ground(p, biome(m.key), n));
    }
    for (const d of area.open!.districts) add({ id: `terrain:${d.biome}:wall`, slot: `terrain:${d.biome}:wall`, roles: ["wall"], make: (n) => groundCanvas("wall", d.biome, n) }, (k, n) => k.ground("wall", d.biome, n));
    add({ id: "trim", make: (n) => trimCanvas(n) }, (d, n) => d.trim(n));
    const markSlot = area.open!.districts.map((d) => `terrain:${d.biome}:marking`).find((k) => this.o.lib.has(k));
    add({ id: "marking:white", ...(markSlot ? { slot: markSlot, roles: ["marking"] } : {}), make: (n) => markingCanvas(n, 0xf0eee4, true) }, (d, n) => d.marking("white", true, n));
    add({ id: "marking:yellow", make: (n) => markingCanvas(n, 0xe8c23a, false) }, (d, n) => d.marking("yellow", false, n));
    add({ id: "zebra", make: (n) => zebraCanvas(n) }, (d, n) => d.zebra(n));
    for (const b of area.open!.buildings) {
      const v = facadeVariant(b);
      const fb = biome(b.facade);
      add({ id: `facade:${b.facade}:${v}`, slot: b.facade, roles: ["facade"], repeatX: FACADE_REPEAT, make: (n) => facadeCanvas(n, n, fb, v, b.facade) }, (d, n) => d.facade(fb, v, b.facade, n));
      if (drawn) add({ id: `roof:${fb}`, make: (n) => drawn.roof(`roof:${fb}`, fb, n) });
      else add({ id: b.roof, slot: b.roof, roles: ["roof"], make: (n) => roofCanvas(n, b.roof, fb === "downtown" ? 0x55565a : fb === "harbor" ? 0x6a5a52 : 0x5e5450) });
    }
    for (const id of world.blocks ?? []) {
      const def = id ? spec.blocks?.find((b) => b.id === id) : undefined;
      if (!def) continue;
      add({ id: `block:${def.id}`, slot: `block:${def.id}`, roles: ["block"], make: (n) => blockCanvas(def.kind === "station" ? "built" : def.kind, def.look.tags + " " + def.name, n, def.id) }, (d, n) => d.block(def, n));
    }
    return specs;
  }

  private buildSkirt(): void {
    const a = this.o.area;
    if (this.skyVoid) {
      this.clouds = new SkyClouds(a.w, a.h, this.skyVoid.low - CLOUD_DROP);
      this.group.add(this.clouds.mesh);
      return;
    }
    let water = 0, n = 0;
    for (let x = 0; x < a.w; x += 4) for (const y of [0, a.h - 1]) (n++, a.tiles[y * a.w + x] === 5 && water++);
    for (let y = 0; y < a.h; y += 4) for (const x of [0, a.w - 1]) (n++, a.tiles[y * a.w + x] === 5 && water++);
    const sea = water > n / 2;
    const E = 900;
    const rects: [number, number, number, number][] = [[-E, -E, a.w + 2 * E, E], [-E, a.h, a.w + 2 * E, E], [-E, 0, E, a.h], [a.w, 0, E, a.h]];
    const look = this.lookOf(this.o.area.biome);
    const pos: number[] = [], nrm: number[] = [];
    for (const [x, y, w, h] of rects) {
      const q = [[x, y], [x, y + h], [x + w, y + h], [x, y], [x + w, y + h], [x + w, y]];
      for (const [px, pz] of q) pos.push(px!, 0, pz!), nrm.push(0, 1, 0);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(nrm, 3));
    g.setAttribute("aUvw", new THREE.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2).fill(1), 2));
    const m = sea ? new THREE.Mesh(g, this.waterMat) : new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: mix(look.floor, 0x3a3a30, 0.2) }));
    m.position.y = sea ? this.heights.waterAt(0, 0) : this.heights.at(1, 1) - 0.3;
    m.renderOrder = sea ? 2 : 0;
    m.frustumCulled = false;
    this.skirt.push(m);
    this.group.add(m);
  }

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
      for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= area.w || ny >= area.h) continue;
        touched.add(Math.floor(ny / C) * cols + Math.floor(nx / C));
      }
    }
    for (const c of touched) this.streamer.markDirty(c);
  }

  private chunkCards(ci: number, cards: ReturnType<typeof buildChunk>["cards"], lamps: ChunkEntry["lamps"]): Map<THREE.Texture, CardSpec[]> {
    const { lib, tex, area } = this.o;
    const by = new Map<THREE.Texture, CardSpec[]>();
    const coll = { add: (t: THREE.Texture, c: CardSpec) => (by.get(t) ?? by.set(t, []).get(t)!).push(c) };
    const white = new THREE.Color(1, 1, 1);
    const decorIdx = area.open!.chunkDecor[ci] ?? [];
    const addDecor = (d: Decor) => {
      if (this.frontDecor.has(d.key)) return;
      const district = this.districtOf(d.x, d.y);
      const biome = district?.biome ?? area.biome;
      const look = this.lookOf(biome);
      const cat = categoryOf(d.key);
      const hx = this.o.quality === "high" ? d.x : undefined, hy = this.o.quality === "high" ? d.y : undefined;
      const lamp = cat === "light" && hashStr(`${d.x},${d.y}`) % 7 !== 0 ? this.lampOf(d.key) : undefined;
      const v = lib.visual(d.key, `prop:${biome}:${cat}:${hashStr(d.key + d.x + d.y) % 5}`, () => propArt(cat, look, `${d.key}:${Math.round(d.x)}:${Math.round(d.y)}`), hx, hy, lamp);
      const f = tex.frames(v, d.key, hx, hy).idle?.[0];
      if (!f) return;
      const h = Math.min(v.tiles * v.scale * (d.scale || 1), d.key.startsWith("landmark:") ? LANDMARK_MAX_H : Infinity);
      const z = this.heights.at(d.x, d.y);
      coll.add(f.tex, { x: d.x, y: d.y, z, w: (h * f.w) / f.h, h, uv: f.uv, ax: f.ax, ay: f.ay, flip: d.flip, sway: d.sway || cat === "tall" || cat === "bush" ? (cat === "tall" ? 0.012 : 0.03) : 0, color: col(v.tint, white), near: "scenery" });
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
      const look = this.lookOf(biome);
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
      coll.add(f.tex, { x: c.x, y: c.y, z: c.z, w: (h * f.w) / f.h, h, uv: f.uv, ax: f.ax, ay: f.ay, flip: (c.i & 1) === 1, sway: def.kind === "tree" ? 0.01 : def.kind === "plant" ? 0.03 : 0, color: col(v.tint, white), near: "block" });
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
    const solid = geo(data.opaque);
    if (this.o.scars) solid.setAttribute("aScar", new THREE.BufferAttribute(scarTint(data.opaque, this.o.scars), 4));
    const m = new THREE.Mesh(solid, this.worldMat);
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
    for (const cover of this.scarCovers?.meshes(data.opaque) ?? []) {
      group.add(cover);
      meshes.push(cover);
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
      if (m.material !== this.worldMat && m.material !== this.waterMat && !this.scarCovers?.owns(m.material)) {
        (m.material as THREE.Material).dispose();
        (m as THREE.Mesh & { customDepthMaterial?: THREE.Material }).customDepthMaterial?.dispose();
      }
    }
    this.chunks.delete(ci);
    this.cardsDirty = true;
  }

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
    const all = new Map<THREE.Texture, Map<NearKind, CardSpec[]>>();
    for (const c of this.chunks.values()) for (const [t, l] of c.cards) {
      const byNear = all.get(t) ?? all.set(t, new Map()).get(t)!;
      for (const x of l) {
        const k = x.near ?? "block";
        (byNear.get(k) ?? byNear.set(k, []).get(k)!).push(x);
      }
    }
    this.cardBatches = [];
    for (const [t, byNear] of all)
      for (const [near, l] of byNear) {
        const m = buildBatch(t, l, this.o.shared, { lean: 0.35, castShadow: this.o.quality === "high", seeThru: true, nearFade: CARD_NEAR.on ? near : undefined, wide: !!this.drawn });
        this.cardBatches.push(m);
        this.group.add(m);
      }
    this.stats.cardBatches = this.cardBatches.length;
  }

  flush(x: number, y: number): void {
    for (const i of this.streamer.within(x, y, this.radius)) if (!this.streamer.isHeld(i)) this.buildOne(i);
  }

  stream(x: number, y: number): void {
    const t0 = performance.now();
    let budget = 1;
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
      if (this.stats.buildMs > BUILD_SLICE_MS / 2) break;
    }
    this.stats.chunks = this.chunks.size;
    let tris = 0;
    for (const c of this.chunks.values()) tris += c.tris;
    this.stats.chunkTris = tris;
  }

  private applyDay(state: SimState, fx: number, fy: number): void {
    const clock = state.open?.clock;
    const hour = clock?.hour ?? this.o.spec.open?.clock.startHour ?? 12;
    if (Math.abs(hour - this.lastHour) > 0.01 || this.lastHour < 0) {
      this.lastHour = hour;
      this.light = this.dayAt(hour, this.paletteAt(fx, fy));
    }
    const l = this.light;
    const L = this.o.lighting;
    L.hemi.color.set(l.hemiSky);
    L.hemi.groundColor.set(l.hemiGround);
    L.hemi.intensity = l.hemiI;
    L.key.color.set(l.keyColor);
    L.key.intensity = l.keyI;
    L.keyDir.set(...l.key);
    const wild = !this.o.area.open!.roads.edges.some((e) => e.kind === "street" || e.kind === "avenue");
    L.preset = { ...L.preset, lantern: wild && l.night > 0.5 ? 5 : 0, lanternI: 0.6 * l.night, props: 0.9 + l.lamps * 0.6, night: l.night > 0.5 };
    const fogC = hazeColor(l.fog, l.night, this.fogAmt);
    L.fogColor.set(fogC);
    this.fog.color.set(fogC);
    const focus = this.cam.mode === "overhead" ? this.cam.dist : this.cam.boomLength;
    if (this.cam.mode === "overhead") {
      this.fog.near = this.cam.dist + this.radius * (0.18 + 0.12 * (1 - l.night));
      this.fog.far = this.cam.dist + this.radius * (0.86 - 0.08 * l.night);
    } else {
      this.fog.near = this.cam.boomLength + this.radius * (0.3 + 0.1 * (1 - l.night));
      this.fog.far = this.cam.boomLength + this.radius * (0.9 - 0.12 * l.night);
    }
    const haze = hazeRange(this.fog.near, this.fog.far, focus, this.fogAmt, this.cam.mode === "overhead" ? FOG_SPAN_OVERHEAD : FOG_SPAN);
    this.fog.near = haze.near;
    this.fog.far = haze.far;
    this.applyFar();
    this.wu.uNight.value = l.night;
    this.wu.uLit.value = l.lit;
    this.water.uSky.value.set(mix(l.skyHorizon, fogC, 0.4));
    this.water.uLight.value = Math.min(1.2, l.hemiI * 0.45 + l.keyI * 0.25);
    this.water.uSun.value.set(...(l.night > 0.5 ? l.moon : l.sun));
    const sl = this.fogAmt > 0 ? { ...l, fog: fogC, skyHorizon: mix(l.skyHorizon, fogC, this.fogAmt), skyTop: mix(l.skyTop, fogC, 0.7 * this.fogAmt), stars: l.stars * (1 - this.fogAmt) } : l;
    this.sky.set(sl);
    this.clouds?.set(sl);
    this.vehicles.lampsOn = l.lamps;
    this.vehicles.night = l.night;
  }

  private applyFar(): void {
    const far = this.cam.mode === "overhead" ? 1200 : horizonFar(this.fog.far);
    const c = this.cam.cam;
    if (c.far !== far) {
      c.far = far;
      c.updateProjectionMatrix();
    }
    this.sky.setRadius(Math.min(800, far * 0.85));
  }

  get day(): DayLight {
    return this.light;
  }

  handle(ev: SimEvent): void {
    if (ev.t === "block") {
      if (ev.state === "hit") {
        this.build.hit(ev.x, ev.y, ev.block, ev.progress);
        this.o.fx.dust(ev.x + 0.5, ev.y + 0.5, 4, 0.4, 1.4, 0.22);
      }
      else {
        this.build.clearAt(ev.x, ev.y);
        if (!(ev.state === "mined" && this.fell(ev.x, ev.y, ev.block))) this.o.fx.dust(ev.x + 0.5, ev.y + 0.5, ev.state === "mined" ? 12 : 6, 0.6, 1.2);
      }
    }
  }

  private fell(x: number, y: number, block: string): boolean {
    const def = this.o.spec.blocks?.find((b) => b.id === block);
    if (def?.kind !== "tree" || this.falling.length >= 6) return false;
    const C = this.o.area.open!.chunk;
    const e = this.chunks.get(Math.floor(y / C) * this.streamer.cols + Math.floor(x / C));
    if (!e) return false;
    for (const [tex, list] of e.cards)
      for (const c of list)
        if (Math.abs(c.x - (x + 0.5)) < 0.01 && Math.abs(c.y - (y + 0.5)) < 0.01) {
          this.falling.push({ tex, card: { x: c.x, y: c.y, z: c.z, w: c.w, h: c.h, uv: c.uv, ax: c.ax, ay: c.ay, flip: c.flip, r: c.color.r, g: c.color.g, b: c.color.b, lean: 0 }, t: 0, side: (x + y) % 2 ? 1 : -1, dusted: false });
          this.cardAge = 1;
          return true;
        }
    return false;
  }

  private updateFalling(dt: number): void {
    for (let i = this.falling.length - 1; i >= 0; i--) {
      const f = this.falling[i]!;
      f.t += dt;
      const p = treeFall(f.t);
      if (!f.dusted && f.t >= TREE_LAND_AT) {
        f.dusted = true;
        const reach = f.card.h * 0.6;
        this.o.fx.dust(f.card.x + f.side * reach, f.card.y, 14, 1, 1.2, 0.45);
        this.o.fx.dust(f.card.x, f.card.y, 6, 0.6, 1);
        this.o.fx.addTrauma(0.08);
      }
      if (p.done || f.t > TREE_FALL_S) {
        this.falling.splice(i, 1);
        continue;
      }
      const c = f.card;
      this.pedCards.add(f.tex, { ...c, h: c.h * p.hk, z: c.z - c.h * p.hk * p.sink, lean: p.lean * f.side, r: c.r * p.shade, g: c.g * p.shade, b: c.b * p.shade });
    }
  }

  filterEntities(list: readonly EntityView[], playerId: number): EntityView[] {
    return list.filter((e) => e.kind !== "vehicle" && e.kind !== "ped" && !(e.id === playerId && e.flags & Flag.Driving) && !this.gates.covers(e)
      && !this.extras.some((x) => x.claims?.(e)));
  }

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

  prepare(state: SimState, events: readonly SimEvent[], alpha: number, dt: number): void {
    this.time += dt;
    this.water.uTime.value = this.time;
    this.clouds?.update(this.time);
    for (const ev of events) this.handle(ev);
    this.applyEdits(state);
    const fogTo = fogTarget(state.weather, state.lighting);
    this.fogAmt = this.fogAmt < 0 ? fogTo : easeFog(this.fogAmt, fogTo, dt);
    this.applyDay(state, this.cam.fx, this.cam.fy);
    if (this.layers.refresh(dt)) this.stats.layerArt = this.layers.artCount;
    const sig = (this.o.spec.blocks ?? []).filter((b) => propBlock(b) && this.propArtLoaded(b)).map((b) => b.id).join();
    if (sig !== this.stationSig) {
      this.stationSig = sig;
      for (const i of this.chunks.keys()) this.streamer.markDirty(i);
    }
    this.glows.begin();
    this.o.fx.view = this.cam.mode;
    if (!this.fxArtSet) {
      const lib = this.o.lib;
      const scorch = this.fxArt.slot("scorch");
      if (scorch) this.scorch.setArt(scorch);
      const names = ["explosion", "debris", "fire", "smoke"] as const;
      const boom = names.some((n) => this.fxArt.has(n));
      if (boom) this.o.fx.art = this.fxArt;
      const slots = { explosion: "fx:explosion", debris: "fx:debris_metal", fire: "fx:fire", smoke: "fx:smoke" } as const;
      const all = names.every((n) => this.fxArt.has(n) || !lib.has(slots[n]));
      this.fxArtSet = (!lib.has("fx:scorch") || !!scorch) && (all || this.time > 20);
    }
    this.vehicles.focus.x = this.cam.fx;
    this.vehicles.focus.y = this.cam.fy;
    this.vehicles.hideOwn = this.cam.mode === "first";
    this.vehicles.sync(state.entities, state.tick, alpha, dt, this.cam.yaw, this.playerVehicle(state));
    this.peds.horizonYaw = this.cam.mode === "overhead" ? null : this.cam.yaw;
    this.pedCards.begin();
    this.peds.sync(state.entities, state.tick, alpha, dt);
    this.updateFalling(dt);
    this.pedCards.end();
    this.stats.crowdDraws = this.pedCards.draws + this.vehicles.cards.draws;
    this.pvId = this.playerVehicle(state);
    if (this.cam.mode !== "first") for (const ev of events) if (ev.t === "weapon" && (ev.state === "reload" || ev.state === "reloaded")) this.reloadCue(state, ev.state === "reloaded");
    const pv = this.vehicles.pose(this.playerVehicle(state));
    this.cam.drive = pv ? { heading: pv.dir, speed: pv.speed } : null;
    this.updateFade(state, pv);
    for (const x of this.extras) x.prepare?.(state, events, alpha, dt);
  }

  private reloadCue(state: SimState, done: boolean): void {
    const pe = state.entities.find((e) => e.id === state.player.entity);
    if (!pe || pe.flags & Flag.Driving) return;
    const hx = pe.x + Math.cos(pe.dir) * 0.3, hy = pe.y + Math.sin(pe.dir) * 0.3;
    const z = pe.z + 0.7 + (pe.flags & Flag.Raised ? Math.max(0, (this.deckAt(pe.x, pe.y) ?? 0) - this.heights.at(pe.x, pe.y)) : 0);
    this.o.fx.glow(hx, hy, z, done ? 0xfff2c0 : 0xc8d0dc, done ? 0.55 : 0.35, done ? 0.18 : 0.25, done ? 1 : 0.7);
    if (done) this.o.fx.stars(hx, hy, z, 0xfff2c0, 3, 0.3, 1);
  }

  private updateFade(state: SimState, pv: { x: number; y: number } | null): void {
    const shared = this.o.shared.uFade.value;
    if (this.cam.mode === "overhead") {
      this.fadeRing = null;
      this.vehicles.fade = null;
      shared.set(0, 0, 0, 0);
      return;
    }
    const pe = state.entities.find((e) => e.id === state.player.entity);
    const x = pv?.x ?? pe?.x ?? this.cam.fx, y = pv?.y ?? pe?.y ?? this.cam.fy;
    const outer = pv ? OPEN_FAIR.view.drive : OPEN_FAIR.view.foot;
    const inner = Math.max(1, outer - CAMERA.fadeBand);
    this.fadeRing = { x, y, inner, outer };
    this.vehicles.fade = { x, y, outer };
    shared.set(x, y, inner, outer);
  }

  finish(state: SimState, dt: number, px = this.cam.fx, py = this.cam.fy): void {
    const fx = this.cam.fx, fy = this.cam.fy;
    orderBodies(this.vehicles.group);
    orderBodies(this.pedCards.group);
    this.updateCutaway(dt, px, py);
    const W = this.o.area.w, C = this.o.area.open!.chunk, cols = this.streamer.cols;
    const changed = this.gates.update(dt, state.entities, state.flags ?? {}, (i) => this.blockDefs[this.chunkEnv.blockAt(i)]?.kind === "seal", W, this.light.night, !this.gatesSeen);
    this.gatesSeen = true;
    for (const i of changed) {
      const x = i % W, y = Math.floor(i / W);
      for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        const nx = x + dx, ny = y + dy;
        if (nx >= 0 && ny >= 0 && nx < W && ny < this.o.area.h) this.streamer.markDirty(Math.floor(ny / C) * cols + Math.floor(nx / C));
      }
    }
    this.stream(fx, fy);
    this.rebuildCards(dt);
    const l = this.light;
    const L = this.o.lighting;
    const R2 = 70 * 70;
    for (const c of this.chunks.values())
      for (const lp of c.lamps) {
        const d2 = (lp.x - fx) ** 2 + (lp.y - fy) ** 2;
        if (d2 > R2) continue;
        if (l.lamps > 0.02) {
          this.glows.add(lp.x, lp.h, lp.y, 1.6, lp.color, 0.55 * l.lamps);
          this.glows.pool(lp.x - lp.r * 0.45, this.heights.at(lp.x, lp.y) + 0.05, lp.y, lp.r * 0.9, lp.r * 0.9, 0, lp.color, 0.14 * l.lamps);
          L.add({ x: lp.x, y: lp.y, h: lp.h, r: lp.r, color: lp.color, i: l.lamps * 1.1, prio: 1, flicker: 0.2 });
        }
      }
    this.glows.end();
    this.scorch.update(dt);
    this.skids.update(dt);
    this.fxArt.update(dt);
    this.build.update(dt, state.open?.build ?? null);
    this.fronts.update(dt, fx, fy, this.radius, l.night, this.cam.cam.position);
    this.sky.update(this.cam.cam.position);
    this.stats.texBytes = this.layers.bytes;
    for (const x of this.extras) x.finish?.(state, dt, px, py);
  }

  private cutBox(bi: number): CutBox {
    let b = this.cutBoxes.get(bi);
    if (!b) {
      const bd = this.o.area.open!.buildings[bi]!;
      const { x, y, w, h } = bd.rect;
      const r = this.heights.range(x, y, w, h);
      const top = r.hi + Math.max(1, bd.floors) * FLOOR_H + (bd.walkRoof ? 0.45 : Math.max(bd.floors >= 3 ? 2.2 : 0.5, roofRise(bd)));
      this.cutBoxes.set(bi, (b = { x0: x - 0.15, z0: y - 0.15, x1: x + w + 0.15, z1: y + h + 0.15, lo: r.lo - 0.6, top }));
    }
    return b;
  }

  private buildingsNear(ax: number, ay: number, bx: number, by: number): { id: number; box: CutBox }[] {
    const C = this.o.area.open!.chunk, cols = this.streamer.cols;
    const c0 = Math.max(0, Math.floor(Math.min(ax, bx) / C) - 1), c1 = Math.min(cols - 1, Math.floor(Math.max(ax, bx) / C) + 1);
    const r0 = Math.max(0, Math.floor(Math.min(ay, by) / C) - 1), r1 = Math.min(this.streamer.rows - 1, Math.floor(Math.max(ay, by) / C) + 1);
    const out: { id: number; box: CutBox }[] = [];
    const x0 = Math.min(ax, bx) - 3, x1 = Math.max(ax, bx) + 3, y0 = Math.min(ay, by) - 3, y1 = Math.max(ay, by) + 3;
    for (let r = r0; r <= r1; r++)
      for (let c = c0; c <= c1; c++)
        for (const bi of this.buildingIdx.get(r * cols + c) ?? []) {
          const b = this.cutBox(bi);
          if (b.x1 < x0 || b.x0 > x1 || b.z1 < y0 || b.z0 > y1) continue;
          out.push({ id: bi, box: b });
        }
    return out;
  }

  private updateCutaway(dt: number, px: number, py: number): void {
    if (this.cam.mode !== "overhead") {
      this.cutaway.update(dt, []);
      const cuts = this.cutaway.cuts(MAX_CUT);
      for (let i = 0; i < MAX_CUT; i++) {
        const c = cuts[i];
        if (c) {
          this.wu.uCut.value[i]!.set(c.rect[0], c.rect[1], c.rect[2], c.rect[3]);
          this.wu.uCutH.value[i] = c.h;
        } else this.wu.uCutH.value[i] = 1e4;
      }
      this.stats.cut = cuts.length;
      return;
    }
    const p = this.cam.cam.position;
    const cam: P3 = [p.x, p.y, p.z];
    const lift = this.cam.drive ? 0 : this.cam.lift;
    const g = this.heights.stand(px, py) + lift;
    const own = lift > 0.5 ? this.roofUnder(px, py) : -1;
    const near = this.buildingsNear(px, py, p.x, p.z).filter((b) => b.id !== own);
    const ids = new Set(occluders(focusSamples(px, py, g, cam, this.cam.drive ? 1.8 : 1.1), cam, near));
    this.cutaway.update(dt, near.filter((b) => ids.has(b.id)));
    const cuts = this.cutaway.cuts(MAX_CUT);
    const uc = this.wu.uCut.value, uh = this.wu.uCutH.value;
    for (let i = 0; i < MAX_CUT; i++) {
      const c = cuts[i];
      if (c) {
        uc[i]!.set(c.rect[0], c.rect[1], c.rect[2], c.rect[3]);
        uh[i] = c.h;
      } else uh[i] = 1e4;
    }
    this.stats.cut = cuts.length;
  }

  bestYaw(x: number, y: number): number {
    const z = this.heights.stand(x, y);
    const o = this.o.area.open!;
    let face: { x: number; y: number } | null = null;
    for (const poi of o.pois) {
      if (!poi.door || Math.hypot(poi.door.x - x, poi.door.y - y) > 2.5) continue;
      face = { x: poi.x - x, y: poi.y - y };
    }
    let best = 0, bs = Infinity;
    for (let k = 0; k < 8; k++) {
      const yaw = (k * Math.PI) / 4;
      const e = this.cam.eye(yaw, x, y, z, this.cam.dist, 50);
      const near = this.buildingsNear(x, y, e[0], e[2]);
      const n = occluders(focusSamples(x, y, z, e), e, near).length;
      let s = n * 10 + k * 0.01;
      if (face) {
        const l = Math.hypot(face.x, face.y) || 1;
        s += (1 - (Math.sin(yaw) * face.x - Math.cos(yaw) * face.y) / l) * 2;
      }
      if (s < bs) (bs = s), (best = yaw);
    }
    return best;
  }

  layerReport(): string[] {
    return this.layers.report();
  }

  pending(x: number, y: number): number {
    return this.streamer.within(x, y, this.radius).filter((i) => !this.streamer.isHeld(i)).length;
  }

  private parkedHooks: Pick<Fx3, (typeof FX_HOOKS)[number]> | null = null;

  park(): void {
    if (this.parkedHooks) return;
    const fx = this.o.fx;
    this.parkedHooks = Object.fromEntries(FX_HOOKS.map((k) => [k, fx[k]])) as Pick<Fx3, (typeof FX_HOOKS)[number]>;
    fx.vehicleAt = fx.vehicleKind = fx.onScorch = fx.noWater = fx.onSkid = fx.vehicleShape = null;
    if (fx.art === this.fxArt) fx.art = null;
    fx.ownVehicle = () => -1;
    this.group.removeFromParent();
  }

  resume(): void {
    const h = this.parkedHooks;
    if (!h) return;
    this.parkedHooks = null;
    Object.assign(this.o.fx, h);
  }

  get parked(): boolean {
    return this.parkedHooks !== null;
  }

  dispose(): void {
    this.parkedHooks = null;
    for (const i of [...this.chunks.keys()]) this.disposeChunk(i);
    this.cardsDirty = true;
    this.cardAge = 1;
    this.rebuildCards(0);
    this.streamer.clear();
    for (const m of this.skirt) {
      m.geometry.dispose();
      if (m.material !== this.waterMat) (m.material as THREE.Material).dispose();
    }
    for (const x of this.extras) x.dispose();
    this.extras = [];
    this.vehicles.dispose();
    if (this.o.fx.art === this.fxArt) this.o.fx.art = null;
    this.o.fx.vehicleAt = null;
    this.o.fx.vehicleKind = null;
    this.o.fx.onScorch = null;
    this.o.fx.noWater = null;
    this.clouds?.dispose();
    this.o.fx.onSkid = null;
    this.o.fx.vehicleShape = null;
    this.o.fx.ownVehicle = () => -1;
    this.skids.dispose();
    this.fxArt.dispose();
    this.scorch.dispose();
    this.pedCards.dispose();
    this.fronts.dispose();
    this.peds.clear();
    this.glows.dispose();
    this.gates.dispose();
    this.build.dispose();
    this.sky.dispose();
    this.layers.dispose();
    this.worldMat.dispose();
    this.scarCovers?.dispose();
    this.waterMat.dispose();
    this.group.removeFromParent();
  }
}

const FX_HOOKS = ["vehicleAt", "vehicleKind", "onScorch", "noWater", "onSkid", "vehicleShape", "ownVehicle", "art"] as const;

export function horizonFar(fogFar: number): number {
  return Math.ceil(fogFar + 6);
}

export function propBlock(def: Pick<Block, "kind" | "object">): boolean {
  return def.kind === "station" || (def.kind === "built" && !!def.object);
}

const col = (c: number, white: THREE.Color): THREE.Color => (c === 0xffffff ? white : new THREE.Color(c));
