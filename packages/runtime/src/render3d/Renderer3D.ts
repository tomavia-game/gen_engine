import * as THREE from "three";
import { Tile, type Area, type BuiltWorld, type CameraMode, type GameSpec, type ResolvedAssets, type SimEvent, type SimState } from "@gen/spec";
import { drawnFamily } from "../drawn/light";
import { areaLook, areaPalette, areaTones } from "../drawn/look";
import { scarScene, scarSmoke, type ScarScene } from "../scars";
import { scarCover } from "./scars";
import { PowerLayer3 } from "./powers";
import { StuffLayer3 } from "./stuff";
import { LiveGround, isPlaced, looseCells } from "../powers/live";
import { MOOD, PowerMood } from "../powers/mood";
import { powerTone } from "../powers/tone";
import { reducedMotion } from "../powers/motion";
import { StuffPlan, hasStuff } from "../powers/stuffPlan";
import { makeLibrary } from "../drawn/library";
import type { Renderer, RendererInit } from "../contracts";
import type { AssetLibrary } from "../assets/library";
import { isRoom } from "../assets/biomes";
import { hex, mix } from "../assets/color";
import { glowCanvas } from "../assets/procedural";
import { areaSlotKeys } from "../render2d/Renderer2D";
import { CardCollector, SEE_PERSON_R, makeShared, personToShow, type SharedUniforms } from "./billboard";
import { BlobLayer } from "./blobs";
import { Cam3 } from "./camera";
import { makeCtx, type Ctx3, type StaticLight } from "./context";
import { buildDecor } from "./decor";
import { Entities3, type EntEnv } from "./entities";
import { Fx3 } from "./fx";
import { Numbers3 } from "./numbers";
import { Lighting } from "./lighting";
import { Particles } from "./particles";
import { Post3 } from "./post";
import { Sky3 } from "./sky";
import { Sight3 } from "./sight";
import { Telegraphs3 } from "./telegraphs";
import { ROOM_H, buildTerrain, type TerrainBuild } from "./terrain";
import { PCELL, TexBridge, blobCanvas, markerCanvas, particleAtlas } from "./textures";
import { Weather3 } from "./weather";
import { OpenWorld3D } from "./open/OpenWorld3D";
import { parkOnLeave, parkedFate, sameScars } from "./open/park";
import { CameraRig } from "./open/rig";
import { StartFace } from "./open/startFace";
import { projectPoint } from "./project";
import { ViewModel } from "./viewmodel";
import { orderBodies, setHudView } from "./open/flesh/labelFit";
import { itemArt } from "../assets/placeholders";

interface AreaScene {
  area: Area;
  ctx: Ctx3;
  terrain: TerrainBuild | null;
  sky: Sky3 | null;
  batches: THREE.Object3D[];
  staticBlobs: BlobLayer;
  lights: StaticLight[];
  cover?: { dispose(): void };
  smoke?: (dt: number, x: number, y: number) => void;
  powers?: PowerLayer3;
  stuff?: StuffLayer3;
  live?: LiveGround;
}

const DARKNESS: Record<string, number> = { day: 0, dusk: 0.15, interior: 0.3, eerie: 0.5, night: 0.65, dark: 1 };
const RESUME_FADE = 0.5;
const ROOM_SURROUND_DARK = 0.7;

export class Renderer3D implements Renderer {
  private r!: THREE.WebGLRenderer;
  private canvas!: HTMLCanvasElement;
  private spec!: GameSpec;
  private world!: BuiltWorld;
  private quality: "low" | "high" = "high";
  private lib!: AssetLibrary;
  private tex!: TexBridge;
  private shared: SharedUniforms = makeShared();
  private scene = new THREE.Scene();
  private cam: Cam3 = new Cam3();
  open: OpenWorld3D | null = null;
  private parked: { open: OpenWorld3D; scene: AreaScene; gen: number; inUse: Set<unknown> } | null = null;
  private openGen = 0;
  private areaSeq = 0;
  private flushPlayer = false;
  private post!: Post3;
  private lighting!: Lighting;
  private particles!: Particles;
  private weatherPs!: Particles;
  private weather!: Weather3;
  private fx!: Fx3;
  private telegraphs!: Telegraphs3;
  private readonly sight = new Sight3();
  private entities!: Entities3;
  private blobs!: BlobLayer;
  private numbers!: Numbers3;
  private cur: AreaScene | null = null;
  private readonly mood = new PowerMood(reducedMotion);
  private passed: readonly string[] = [];
  private worldTime = 0;
  private glowTex!: THREE.Texture;
  private blobTex!: THREE.Texture;

  private cssW = 960;
  private cssH = 540;
  private dpr = 1;
  private time = 0;
  private fadeAmt = 1;
  private fadeTarget = 0;
  private lightingId = "";
  private weatherId = "";
  private needSnap = true;
  private destroyed = false;
  lost = false;
  private onLost: ((e: Event) => void) | null = null;
  private onRestored: (() => void) | null = null;
  private tmpV = new THREE.Vector3();
  private ray = new THREE.Raycaster();
  private ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  private cameraMode: CameraMode = "overhead";
  private roomRig: CameraRig | null = null;
  private startFace = new StartFace();
  private vm: ViewModel | null = null;
  private vmSteer = 0;
  info = { calls: 0, triangles: 0, textures: 0, geometries: 0, texMB: 0 };

  async init(init: RendererInit): Promise<void> {
    this.canvas = init.canvas;
    this.spec = init.spec;
    this.world = init.world;
    this.quality = init.quality;
    const rect = init.canvas.getBoundingClientRect();
    this.cssW = Math.max(1, Math.round(rect.width || init.canvas.width || 960));
    this.cssH = Math.max(1, Math.round(rect.height || init.canvas.height || 540));
    this.dpr = typeof window !== "undefined" ? Math.min(2, window.devicePixelRatio || 1) : 1;
    const high = this.quality === "high";
    let r: THREE.WebGLRenderer;
    try {
      r = new THREE.WebGLRenderer({ canvas: init.canvas, antialias: !high, alpha: false, powerPreference: "high-performance", preserveDrawingBuffer: false });
    } catch (e) {
      throw new Error(`WebGL is not available: ${(e as Error).message}`);
    }
    this.r = r;
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.toneMapping = THREE.NoToneMapping;
    r.shadowMap.enabled = high;
    r.shadowMap.type = THREE.PCFShadowMap;
    r.setPixelRatio(this.dpr);
    r.setSize(this.cssW, this.cssH, false);
    this.onLost = (e: Event) => {
      e.preventDefault();
      this.lost = true;
    };
    this.onRestored = () => {
      this.lost = false;
    };
    init.canvas.addEventListener("webglcontextlost", this.onLost);
    init.canvas.addEventListener("webglcontextrestored", this.onRestored);

    this.lib = makeLibrary(init.spec, init.assets);
    this.tex = new TexBridge(this.lib, Math.min(8, r.capabilities.getMaxAnisotropy()));
    this.glowTex = this.tex.canvas("glow", () => glowCanvas(128));
    this.blobTex = this.tex.canvas("blob", blobCanvas);
    const atlas = this.tex.canvas("particles", () => particleAtlas((s) => this.lib.mote(s)));
    this.post = new Post3(r, high);
    if (init.spec.signature) this.post.readyForPowers();

    const start = init.world.areas[init.world.startArea];
    if (!start) throw new Error(`start area ${init.world.startArea} missing`);
    this.lib.enter(start);
    const palette = areaPalette(this.spec, start);
    const look = areaLook(this.spec, { ...start, layout: "" as never });
    const family = drawnFamily(this.spec);
    if (family) this.post.setFamily(family, areaTones(this.spec, start));
    this.lighting = new Lighting(palette, start.lighting, this.quality, family);
    this.particles = new Particles(atlas, high ? 1600 : 500, this.shared);
    this.weatherPs = new Particles(atlas, high ? 1400 : 500, this.shared);
    this.fx = new Fx3(this.particles, palette, look, this.quality);
    this.weather = new Weather3(this.weatherPs, palette, look, this.quality, !!this.spec.open);
    this.weather.onLightning = () => {
      this.fx.flash(0xeef6ff, 0.55, 6);
      this.fx.addTrauma(0.15);
    };
    this.telegraphs = new Telegraphs3(hex(palette.accent), family);
    this.blobs = new BlobLayer(this.blobTex, 512, new THREE.Color(hex(palette.shadow)).multiplyScalar(0.3), 0.02);
    this.entities = new Entities3(this.entEnv(start));
    this.fx.bodyH = (id) => this.entities.height(id) * 0.55;
    this.fx.onBreak = (x, y) => this.cur?.terrain?.breakAt(x, y);
    this.numbers = new Numbers3(this.shared);
    this.fx.number = (x, y, z, v, c, big) => this.numbers.add(x, y, z, v, c, big);
    this.scene.add(this.numbers.mesh);
    this.scene.add(this.lighting.group, this.particles.group, this.weatherPs.group, this.telegraphs.group, this.sight.group, this.entities.group, this.blobs.mesh);
    this.resize(this.cssW, this.cssH, this.dpr);

    await this.lib.preload(areaSlotKeys(this.spec, start));
    if (this.destroyed) throw new Error("renderer destroyed during init");
    this.build(start);
    this.fadeAmt = 1;
    this.fadeTarget = 0;
  }

  private entEnv(area: Area): EntEnv {
    const palette = areaPalette(this.spec, area);
    return {
      spec: this.spec,
      lib: this.lib,
      tex: this.tex,
      shared: this.shared,
      palette,
      look: areaLook(this.spec, area),
      biome: area.biome,
      room: isRoom(area),
      fx: this.fx,
      lights: this.lighting,
      telegraphs: this.telegraphs,
      sight: this.sight,
      blobs: this.blobs,
      quality: this.quality,
      glowTex: this.glowTex,
      ringTex: this.tex.canvas("ring", () => this.lib.mote("ring")),
      markerTex: this.tex.canvas(`marker:${palette.accent}`, () => markerCanvas(palette.accent)),
      darkness: DARKNESS[area.lighting] ?? 0,
      tones: areaTones(this.spec, area),
    };
  }

  private build(area: Area): void {
    this.teardownArea(area);
    this.tex.gen++;
    const scars = scarScene(this.spec, area, this.world.areas[area.id]);
    this.lib.scars = scars?.art ?? null;
    const shown = scars?.area ?? area;
    const plan = !area.open && hasStuff(area) ? new StuffPlan(shown) : null;
    const live = !area.open && (isPlaced(area) || plan) ? new LiveGround(shown, this.passed, plan) : undefined;
    const ctx = makeCtx({ spec: this.spec, lib: this.lib, tex: this.tex, shared: this.shared, quality: this.quality }, live ? { ...shown, tiles: live.tiles } : shown);
    if (area.open) return this.buildOpen(area, ctx, scars);
    const cards = new CardCollector();
    const glows = new CardCollector();
    const staticBlobs = new BlobLayer(this.blobTex, Math.max(16, area.decor.length + 8), new THREE.Color(hex(ctx.palette.shadow)).multiplyScalar(0.3), 0.015);
    staticBlobs.begin();
    const room = this.roomMode();
    const terrain = buildTerrain(ctx, cards, { room, ...(live ? { loose: looseCells(shown, live) } : {}) });
    const lights = [...terrain.lights, ...buildDecor(ctx, cards, glows, staticBlobs, this.glowTex)];
    staticBlobs.end();
    const cover = scars?.ground ? scarCover(scars.ground, area, terrain.tops) : null;
    if (cover) terrain.group.add(cover.group);
    const batches: THREE.Object3D[] = [
      ...cards.build(this.shared, { lean: 0.4, castShadow: this.quality === "high", seeThru: true, wide: !!drawnFamily(this.spec) }),
      ...glows.build(this.shared, { lean: 1, castShadow: false, seeThru: false, glow: true }),
    ];
    this.lighting.set(ctx.palette, area.lighting);
    const sky = area.parent ? null : new Sky3(ctx, this.lighting.preset);
    if (sky) this.scene.add(sky.group);
    this.scene.add(terrain.group, staticBlobs.mesh, ...batches);
    const powers = this.spec.signature ? new PowerLayer3(ctx, shown, areaTones(this.spec, area), this.mood, terrain) : undefined;
    if (powers) this.scene.add(powers.group);
    const stuff = plan ? new StuffLayer3(ctx, shown, areaTones(this.spec, area), plan) : undefined;
    if (stuff) this.scene.add(stuff.group);
    this.tintPower();
    this.cur = { area, ctx, terrain, sky, batches, staticBlobs, lights, ...(powers ? { powers } : {}), ...(stuff ? { stuff } : {}), ...(live ? { live } : {}), ...(cover ? { cover } : {}), ...(scars?.smoke.length ? { smoke: this.smoke(scars.smoke) } : {}) };
    this.lightingId = area.lighting;
    this.applyAtmosphere(ctx);
    this.fx.setScene(ctx.palette, ctx.look);
    this.weather.set(area.weather, ctx.palette, ctx.look);
    this.weatherId = area.weather;
    this.telegraphs.setAccent(hex(ctx.palette.accent));
    (this.blobs.mat.uniforms.uColor!.value as THREE.Color).set(hex(ctx.palette.shadow)).multiplyScalar(0.3);
    this.entities.setEnv(this.entEnv(area));
    if (room) this.useRoomRig(terrain);
    this.particles.clear();
    this.fx.clear();
    this.numbers.clear();
    const u = this.post.mat.uniforms;
    u.uSat!.value = ctx.palette.saturation * 1.04;
    u.uCon!.value = ctx.palette.contrast * 1.03;
    (u.uShadow!.value as THREE.Color).set(hex(ctx.palette.shadow));
    u.uVignette!.value = this.lighting.preset.night ? 0.45 : 0.28;
    this.post.night(this.lighting.preset.night ? 1 : area.lighting === "dusk" || area.lighting === "interior" ? 0.4 : 0);
    this.needSnap = true;
  }

  private smoke(spots: ScarScene["smoke"]): (dt: number, x: number, y: number) => void {
    return scarSmoke(spots, (p) => {
      const o = this.particles.make();
      Object.assign(o, { cell: PCELL.smoke, x: p.x, y: p.y + 1.2, z: 0.8, vx: p.drift, vz: 0.9 + p.shade * 0.5, max: p.life, size: p.size, size1: p.size * 3, color: mix(0x4a4440, 0x8f867e, p.shade), alpha: 0.42, alpha1: 0, rot: p.shade * 6, vr: 0.3, add: false });
      this.particles.emit(o);
    });
  }

  private buildOpen(area: Area, ctx: Ctx3, scars: ScarScene | null): void {
    const open = new OpenWorld3D({
      spec: this.spec, world: this.world, area: scars?.area ?? area, scars: scars?.open ?? null, lib: this.lib, tex: this.tex, shared: this.shared, quality: this.quality,
      lighting: this.lighting, blobs: this.blobs, fx: this.fx, glowTex: this.glowTex, anisotropy: Math.min(8, this.r.capabilities.getMaxAnisotropy()),
    });
    this.openGen = this.tex.gen;
    const staticBlobs = new BlobLayer(this.blobTex, 16, new THREE.Color(hex(ctx.palette.shadow)).multiplyScalar(0.3), 0.015);
    this.attachOpen(open, { area, ctx, terrain: null, sky: null, batches: [], staticBlobs, lights: [], ...(scars?.smoke.length ? { smoke: this.smoke(scars.smoke) } : {}) });
  }

  private attachOpen(open: OpenWorld3D, scene: AreaScene): void {
    const { area, ctx } = scene;
    this.open = open;
    const ground = (x: number, y: number) => open.ground(x, y);
    this.blobs.ground = ground;
    this.particles.ground = ground;
    this.weatherPs.ground = ground;
    this.cam = open.cam;
    this.cam.resize(this.cssW, this.cssH);
    this.scene.add(open.group);
    this.cur = scene;
    this.lightingId = area.lighting;
    this.lighting.set(ctx.palette, "day");
    this.scene.fog = open.fogObj;
    this.scene.background = open.fogObj.color;
    this.fx.setScene(ctx.palette, ctx.look);
    this.fx.number = (x, y, z, v, c, big) => this.numbers.add(x, y, z + open.ground(x, y), v, c, big);
    this.weather.set(area.weather, ctx.palette, ctx.look);
    this.weatherId = area.weather;
    this.telegraphs.setAccent(hex(ctx.palette.accent));
    (this.blobs.mat.uniforms.uColor!.value as THREE.Color).set(hex(ctx.palette.shadow)).multiplyScalar(0.3);
    this.entities.setEnv({ ...this.entEnv(area), ground, darkness: 0, deck: (x, y) => open.deckAt(x, y) });
    this.particles.clear();
    this.fx.clear();
    this.numbers.clear();
    const u = this.post.mat.uniforms;
    u.uSat!.value = ctx.palette.saturation * 1.02;
    u.uCon!.value = ctx.palette.contrast * 1.02;
    (u.uShadow!.value as THREE.Color).set(hex(ctx.palette.shadow));
    u.uVignette!.value = 0.22;
    this.flushPlayer = true;
    if (this.lastYaw !== null) (open.cam.yaw = this.lastYaw), (open.cam.carried = true);
    open.setCameraMode(this.cameraMode);
    this.needSnap = true;
  }

  private resumeOpen(): void {
    const p = this.parked!;
    this.parked = null;
    this.teardownArea();
    this.tex.gen = p.gen;
    this.tex.sweepAbove(p.gen, p.inUse);
    this.openGen = p.gen;
    p.open.resume();
    this.attachOpen(p.open, p.scene);
  }

  private dropParked(): void {
    const p = this.parked;
    if (!p) return;
    this.parked = null;
    p.open.dispose();
    p.scene.staticBlobs.dispose();
  }

  private lastYaw: number | null = null;

  private roomMode(): boolean {
    return !!this.spec.open && this.cameraMode !== "overhead";
  }

  private useRoomRig(terrain: TerrainBuild): void {
    const rig = new CameraRig();
    rig.ground = () => 0;
    rig.blocked = (x, h, z) => h < terrain.heightAt(x, z) + 0.05 || h > ROOM_H - 0.2;
    if (this.lastYaw !== null) (rig.yaw = this.lastYaw), (rig.carried = true);
    rig.setMode(this.cameraMode);
    rig.resize(this.cssW, this.cssH);
    this.roomRig = rig;
    this.cam = rig;
  }

  private get rig(): CameraRig | null {
    return this.open ? this.open.cam : this.roomRig;
  }

  setCamera(mode: CameraMode): void {
    if (mode === this.cameraMode) return;
    const wasRoom = this.roomMode();
    this.cameraMode = mode;
    if (this.open) this.open.setCameraMode(mode);
    else if (this.cur && this.spec.open && wasRoom !== this.roomMode()) {
      this.lastYaw = this.rig?.yaw ?? this.lastYaw;
      this.build(this.cur.area);
    } else this.roomRig?.setMode(mode);
  }

  lookBy(yaw: number, pitch: number): void {
    this.rig?.lookBy(yaw, pitch);
  }

  lookRate(yaw: number, pitch: number): void {
    this.rig?.setLookRate(yaw, pitch);
  }

  private applyAtmosphere(ctx: Ctx3): void {
    if (this.open) {
      this.scene.fog = this.open.fogObj;
      this.scene.background = this.open.fogObj.color;
      return;
    }
    const p = this.lighting.preset;
    const fogColor = ctx.area.parent ? new THREE.Color(mix(hex(ctx.palette.shadow), 0x000000, ROOM_SURROUND_DARK)) : this.lighting.fogColor;
    this.scene.fog = new THREE.Fog(fogColor, this.cam.dist + p.fogNear, this.cam.dist + p.fogFar);
    this.scene.background = fogColor.clone();
    this.entities?.setEnv(this.entEnv(ctx.area));
  }

  private teardownArea(next?: Area): void {
    if (!this.cur) return;
    if (this.rig) this.lastYaw = this.rig.yaw;
    if (this.roomRig) {
      this.roomRig = null;
      this.cam = new Cam3();
      this.cam.resize(this.cssW, this.cssH);
    }
    this.entities.clear();
    const c = this.cur;
    c.cover?.dispose();
    c.powers?.dispose();
    c.stuff?.dispose();
    c.terrain?.dispose();
    c.sky?.dispose();
    let kept = false;
    if (this.open) {
      if (next && parkOnLeave(c.area, next)) {
        this.dropParked();
        this.open.park();
        this.parked = { open: this.open, scene: c, gen: this.openGen, inUse: this.tex.keysAt(this.openGen) };
        kept = true;
      } else this.open.dispose();
      this.open = null;
      this.blobs.ground = this.particles.ground = this.weatherPs.ground = null;
      this.fx.number = (x, y, z, v, col, big) => this.numbers.add(x, y, z, v, col, big);
      this.cam = new Cam3();
      this.cam.resize(this.cssW, this.cssH);
      this.ground.constant = 0;
    }
    if (!kept) c.staticBlobs.dispose();
    for (const b of c.batches) {
      b.removeFromParent();
      const m = b as THREE.InstancedMesh;
      m.geometry.dispose();
      (m.material as THREE.Material).dispose();
      m.customDepthMaterial?.dispose();
      m.dispose();
    }
    this.cur = null;
  }

  async setArea(area: Area): Promise<void> {
    const seq = ++this.areaSeq;
    if (this.cur?.area === area) {
      this.fadeTarget = 0;
      return;
    }
    if (this.parked && parkedFate(this.parked.scene.area.id, area) === "resume" && sameScars(this.parked.scene.area, area)) {
      this.lib.enter(area);
      this.resumeOpen();
      this.lib.retainOnly(areaSlotKeys(this.spec, area));
      this.fadeAmt = Math.min(this.fadeAmt, RESUME_FADE);
      this.fadeTarget = 0;
      return;
    }
    this.fadeTarget = 1;
    const family = drawnFamily(this.spec);
    const load = family ? null : this.lib.preload(areaSlotKeys(this.spec, area));
    const t0 = performance.now();
    while (this.fadeAmt < 0.98 && performance.now() - t0 < 400) await new Promise((r) => setTimeout(r, 16));
    if (family && !this.destroyed && seq === this.areaSeq) {
      this.lib.enter(area);
      this.post.setFamily(family, areaTones(this.spec, area));
      await this.lib.preload(areaSlotKeys(this.spec, area));
    }
    await load;
    if (this.destroyed || seq !== this.areaSeq) return;
    if (this.parked && parkedFate(this.parked.scene.area.id, area) !== "keep") this.dropParked();
    this.build(area);
    const keep = areaSlotKeys(this.spec, area);
    if (this.parked) for (const k of areaSlotKeys(this.spec, this.parked.scene.area)) keep.add(k);
    this.lib.retainOnly(keep);
    this.tex.sweep(this.parked ? this.parked.gen : this.tex.gen);
    this.fadeTarget = 0;
  }

  frame(state: SimState, events: readonly SimEvent[], alpha: number, dt: number): void {
    if (!this.cur || this.destroyed || this.lost) return;
    dt = Math.min(0.1, Math.max(0, dt));
    this.time += dt;
    this.tex.pumpChars();
    const ts = state.timeScale ?? 1;
    const animDt = dt * Math.max(0.08, Math.min(1, ts));
    const area = this.cur.area;
    const playerId = state.player?.entity ?? -1;

    for (const ev of events) {
      this.fx.handle(ev);
      switch (ev.t) {
        case "attack":
          this.entities.onAttack(ev.id, ev.weapon, ev.kind, ev.dir, ev.combo);
          break;
        case "move_fx":
          if (ev.fx === "land" || ev.fx === "ground_pound") this.entities.onLand(ev.id);
          else if (ev.fx === "jump" || ev.fx === "double_jump" || ev.fx === "wall_jump" || ev.fx === "bounce") this.entities.onJump(ev.id);
          break;
        case "death":
          this.entities.onDeath(ev.id);
          break;
        case "hit":
          this.entities.onHit(ev.target);
          break;
        default:
          break;
      }
    }
    if (state.lighting && state.lighting !== this.lightingId) {
      this.lightingId = state.lighting;
      this.lighting.set(this.cur.ctx.palette, state.lighting);
      this.applyAtmosphere(this.cur.ctx);
    }
    if (state.weather !== undefined && state.weather !== this.weatherId) {
      this.weatherId = state.weather;
      this.weather.set(state.weather);
    }
    const open = this.open, was = this.mood.power;
    this.mood.step(state, events, dt);
    this.passed = state.power?.passed ?? this.passed;
    if (this.mood.power !== was) this.tintPower();
    const wdt = dt * (1 - this.mood.still);
    this.worldTime += wdt;
    this.entities.playerScale = this.mood.power === "size_shift" ? this.mood.heroScale : 1;
    this.cam.near = 1 - this.mood.size * MOOD.zoom;
    this.lighting.begin(wdt);
    this.telegraphs.begin(dt);
    this.sight.begin();
    this.blobs.begin();
    if (open) {
      open.prepare(state, events, alpha, dt);
      this.entities.setDarkness(open.day.night * 0.8);
      this.post.night(open.day.night);
    }
    const mode: CameraMode = this.rig?.mode ?? "overhead";
    const horizon = mode !== "overhead";
    this.entities.view = { mode, yaw: this.rig?.yaw ?? 0, fade: open?.fadeRing ?? null };
    this.telegraphs.upright = horizon;
    this.shared.uTime.value = this.worldTime;
    if (state.areaId === area.id || !state.areaId) this.entities.sync(open ? open.filterEntities(state.entities, playerId) : state.entities, state.tick, alpha, animDt, playerId);

    const pe = state.entities.find((e) => e.id === playerId);
    let pp = this.entities.pos(playerId, alpha) ?? { x: state.camera.x, y: state.camera.y, z: 0 };
    const drive = open ? open.vehicles.pose(open.playerVehicle(state)) : null;
    if (drive) pp = { x: drive.x, y: drive.y, z: 0 };
    if (open && this.flushPlayer && state.areaId === area.id) {
      open.flush(pp.x, pp.y);
      this.flushPlayer = false;
    }
    const gz = open ? open.stand(pp.x, pp.y) : 0;
    const room = state.roomId ? area.rooms.find((r) => r.id === state.roomId) : undefined;
    const locked = !!room?.lock && !!state.camera.bounds;
    const bounds = locked ? state.camera.bounds! : { x: 0, y: 0, w: area.w, h: area.h };
    const rig = this.rig;
    if (rig) {
      const foot = drive ? null : this.entities.footZ(playerId);
      rig.lift = foot === null ? 0 : Math.max(0, foot - (open ? open.ground(pp.x, pp.y) : 0));
    }
    const snapped = this.needSnap;
    if (this.needSnap) {
      this.cam.snap(pp.x, pp.y, bounds, locked);
      this.needSnap = false;
    }
    if (rig && state.areaId === area.id) {
      const first = this.startFace.step(state, area, pp, rig.looked || !!drive);
      if (first) rig.face(first, snapped);
    }
    this.cam.trauma = Math.max(this.cam.trauma, this.fx.trauma);
    this.fx.trauma = 0;
    if (open) rig?.feed(state.feel, events, state.player.entity);
    this.cam.update(dt, pp.x, pp.y, pe?.vx ?? 0, pe?.vy ?? 0, bounds, locked);
    if (open) orderBodies(this.entities.group);
    if (open) {
      open.finish(state, dt);
      this.scene.background = open.fogObj.color;
    }
    const c = this.cam.cam;
    const e = c.matrixWorld.elements;
    this.shared.uCamRight.value.set(e[0]!, 0, e[2]!).normalize();
    if (horizon) this.shared.uCamUp.value.set(0, 1, 0);
    else this.shared.uCamUp.value.set(e[4]!, e[5]!, e[6]!).normalize();
    this.shared.uCamBack.value.set(e[8]!, 0, e[10]!).normalize();
    if (this.shared.uCamRight.value.lengthSq() < 0.5) this.shared.uCamRight.value.set(1, 0, 0);
    if (this.shared.uCamBack.value.lengthSq() < 0.5) this.shared.uCamBack.value.set(0, 0, 1);
    if (pe && mode !== "first") {
      const fh = (drive ? null : this.entities.footZ(playerId)) ?? pp.z + gz;
      this.tmpV.set(pp.x, fh + 0.8, pp.y).project(c);
      const bw = this.r.domElement.width, bh = this.r.domElement.height;
      const depth = this.tmpV.clone().set(pp.x, fh + 0.8, pp.y).applyMatrix4(c.matrixWorldInverse).z;
      this.shared.uSeeThru.value.set((this.tmpV.x * 0.5 + 0.5) * bw, (this.tmpV.y * 0.5 + 0.5) * bh, -depth, bh * 0.17);
      this.post.mat.uniforms.uFocusY!.value = this.tmpV.y * 0.5 + 0.5;
    } else this.shared.uSeeThru.value.w = 0;
    const who = this.cur.area.parent === "open" && !open ? personToShow(state.entities, pp) : undefined;
    const at = who && this.entities.pos(who.id, alpha);
    if (at) {
      const h = (this.entities.footZ(who.id) ?? 0) + 0.8;
      const depth = -this.tmpV.set(at.x, h, at.y).applyMatrix4(c.matrixWorldInverse).z;
      this.tmpV.set(at.x, h, at.y).project(c);
      const bw = this.r.domElement.width, bh = this.r.domElement.height;
      this.shared.uSeePerson.value.set((this.tmpV.x * 0.5 + 0.5) * bw, (this.tmpV.y * 0.5 + 0.5) * bh, depth, bh * SEE_PERSON_R);
    } else this.shared.uSeePerson.value.w = 0;

    if (this.cur.stuff && state.stuff && state.areaId === area.id && state.stuff.w === area.w) this.cur.stuff.frame(state.stuff, { time: this.worldTime, dt: wdt, calm: reducedMotion(), hero: { x: this.cam.fx, y: this.cam.fy } }, this.fx, this.lighting);
    if (this.cur.powers) this.framePowers(this.cur, state, pp, pe ? (this.entities.footZ(playerId) ?? 0) : null, dt);
    const preset = this.lighting.preset;
    const footH = (drive ? null : this.entities.footZ(playerId)) ?? pp.z + gz;
    if (pe && preset.lantern > 0) this.lighting.add({ x: pp.x, y: pp.y + 0.35, h: footH + 2.6, r: preset.lantern, color: 0xffd9a8, i: preset.lanternI, prio: 10, flicker: 0.4 });
    for (const l of this.cur.lights) this.lighting.add({ x: l.x, y: l.y, h: l.h, r: l.r, color: l.color, i: preset.props, prio: 1, flicker: 1 });
    for (const l of this.fx.lights) this.lighting.add({ x: l.x, y: l.y, h: l.h + (open ? open.ground(l.x, l.y) : 0), r: l.r, color: l.color, i: 2.5 * (1 - l.life / l.max), prio: 5 });
    this.lighting.end(this.cam.fx, this.cam.fy);

    this.fx.update(dt);
    this.numbers.update(dt);
    this.cur.smoke?.(animDt, this.cam.fx, this.cam.fy);
    this.particles.update(animDt * (1 - 0.94 * this.mood.still));
    this.weather.tint = open ? open.fogObj.color.getHex() : null;
    this.weather.update(wdt, this.cam.fx, this.cam.fy);
    this.cur.terrain?.update(this.worldTime);
    this.cur.sky?.update(c.position);
    this.blobs.end();
    this.telegraphs.end();
    this.sight.end();

    const fk = 1 - Math.exp(-dt * 9);
    this.fadeAmt += (this.fadeTarget - this.fadeAmt) * fk;
    if (Math.abs(this.fadeAmt - this.fadeTarget) < 0.01) this.fadeAmt = this.fadeTarget;
    const u = this.post.mat.uniforms;
    u.uFade!.value = this.fadeAmt;
    u.uFlashAmt!.value = this.fadeAmt < 0.5 ? this.fx.flashAmt : 0;
    (u.uFlash!.value as THREE.Color).set(this.fx.flashColor);
    u.uBlur!.value = horizon ? 0 : 3.2;
    this.updateHands(state, events, mode, pe?.vx ?? 0, pe?.vy ?? 0, dt);
    this.render();
  }

  private tintPower(): void {
    const sig = this.spec.signature;
    if (!sig || !this.cur) return;
    const t = areaTones(this.spec, this.cur.area);
    this.post.powerTone(powerTone(this.mood.view ?? sig, t), t.dark, t.light);
  }

  private framePowers(cur: AreaScene, state: SimState, pp: { x: number; y: number }, foot: number | null, dt: number): void {
    const changed = cur.live?.follow(state.power);
    if (changed) for (const c of changed) cur.terrain?.setCell(c.x, c.y, { tile: c.tile });
    cur.powers!.frame(state, {
      passed: this.passed, time: this.worldTime + (this.time - this.worldTime) * 0.25, dt, hero: foot === null ? null : { x: pp.x, y: pp.y, foot }, entities: this.entities, playerId: state.player.entity,
    }, this.fx, this.lighting);
    this.tmpV.set(pp.x, (foot ?? 0) + 0.8, pp.y).project(this.cam.cam);
    this.post.power(this.mood, this.tmpV.x * 0.5 + 0.5, this.tmpV.y * 0.5 + 0.5, this.cssW / Math.max(1, this.cssH), reducedMotion());
  }

  private updateHands(state: SimState, events: readonly SimEvent[], mode: CameraMode, vx: number, vy: number, dt: number): void {
    if (mode !== "first" || !this.cur || !this.spec.open) return;
    if (!this.vm) this.vm = new ViewModel(this.spec, this.cur.ctx.palette, (id) => this.handArt(id), (ref) => this.mountArt(ref));
    const L = this.lighting;
    this.vm.setLight(L.hemi.color, L.hemi.groundColor, L.hemi.intensity, L.key.color, L.key.intensity);
    this.vm.resize(this.cam.cam.aspect, 60);
    const drive = this.open?.cam.drive;
    const steer = drive ? Math.max(-1, Math.min(1, ((drive.heading - this.vmSteer + Math.PI * 3) % (Math.PI * 2) - Math.PI) / Math.max(1e-3, dt) / 2.5)) : 0;
    if (drive) this.vmSteer = drive.heading;
    const rig = this.open?.cam;
    this.vm.update(dt, state, events, Math.hypot(vx, vy), steer, rig?.lift ?? 0, rig?.yawSpeed ?? 0, rig?.pitchSpeed ?? 0);
  }

  private handArt(id: string): { tex: THREE.Texture; uv: THREE.Vector4; w: number; h: number } | null {
    const key = `item:${id}`;
    if (!this.lib.has(key)) return null;
    const v = this.lib.visual(key, `ph:${key}`, () => itemArt(id, 0xffffff));
    if (v.placeholder) return null;
    const f = this.tex.frames(v, key).idle?.[0];
    return f ? { tex: f.tex, uv: f.uv, w: f.w, h: f.h } : null;
  }

  private mountArt(ref: string): { tex: THREE.Texture; uv: THREE.Vector4; w: number; h: number } | null {
    const key = `vehicle:${ref}`;
    if (!this.lib.has(key)) return null;
    const v = this.lib.visual(key, `ph:mountview:${ref}`, () => itemArt(ref, 0xffffff));
    if (v.placeholder || (v.frames.dir?.length ?? 0) < 5) return null;
    const f = this.tex.frames(v, key).dir?.[4];
    return f ? { tex: f.tex, uv: f.uv, w: f.w, h: f.h } : null;
  }

  private render(): void {
    this.r.info.autoReset = false;
    this.r.info.reset();
    const hands = this.rig?.mode === "first" && this.vm && this.spec.open ? { scene: this.vm.scene, camera: this.vm.camera } : null;
    this.post.render(this.scene, this.cam.cam, hands);
    const i = this.r.info;
    this.info = {
      calls: i.render.calls, triangles: i.render.triangles, textures: i.memory.textures, geometries: i.memory.geometries,
      texMB: +(((this.tex?.bytes ?? 0) + ((this.open ?? this.parked?.open)?.stats.texBytes ?? 0)) / 1048576).toFixed(1),
    };
  }

  resize(cssWidth: number, cssHeight: number, devicePixelRatio: number): void {
    this.cssW = Math.max(1, Math.round(cssWidth));
    this.cssH = Math.max(1, Math.round(cssHeight));
    this.dpr = Math.min(2, devicePixelRatio || 1);
    if (!this.r || this.destroyed || this.lost) return;
    this.r.setPixelRatio(this.dpr);
    this.r.setSize(this.cssW, this.cssH, false);
    this.cam.resize(this.cssW, this.cssH);
    setHudView(this.cssW, this.cssH);
    if (this.cur) this.applyAtmosphere(this.cur.ctx);
    this.post.resize(Math.round(this.cssW * this.dpr), Math.round(this.cssH * this.dpr));
  }

  screenToWorld(sx: number, sy: number): { x: number; y: number } {
    const ndc = new THREE.Vector2((sx / this.cssW) * 2 - 1, -(sy / this.cssH) * 2 + 1);
    this.ray.setFromCamera(ndc, this.cam.cam);
    if (this.open) this.ground.constant = -this.open.ground(this.cam.fx, this.cam.fy);
    const hit = this.ray.ray.intersectPlane(this.ground, new THREE.Vector3());
    return hit ? { x: hit.x, y: hit.z } : { x: this.cam.fx, y: this.cam.fy };
  }

  worldToScreen(wx: number, wy: number): { x: number; y: number } {
    const p = projectPoint(this.tmpV.set(wx, this.open ? this.open.stand(wx, wy) : 0, wy), this.cam.cam, this.cssW, this.cssH);
    return { x: p.x, y: p.y };
  }

  async capture(maxWidth = 1280): Promise<Blob> {
    if (!this.destroyed && !this.lost) this.render();
    const src = this.r.domElement;
    const scale = Math.min(1, maxWidth / src.width);
    const out = document.createElement("canvas");
    out.width = Math.round(src.width * scale);
    out.height = Math.round(src.height * scale);
    const g = out.getContext("2d")!;
    g.imageSmoothingQuality = "high";
    g.drawImage(src, 0, 0, out.width, out.height);
    return new Promise((resolve, reject) => out.toBlob((b) => (b ? resolve(b) : reject(new Error("capture failed"))), "image/png"));
  }

  view(): { yaw: number; pitch: number; mode: CameraMode } {
    const rig = this.rig;
    return { yaw: rig ? rig.yaw : 0, pitch: rig ? rig.viewPitch : 0, mode: rig?.mode ?? "overhead" };
  }

  turnCamera(rate: number): void {
    this.rig?.setTurn(rate);
  }

  turnCameraBy(radians: number): void {
    this.rig?.turn(radians);
  }

  get stats(): { particles: number; area: string; textures: number } {
    return { particles: (this.particles?.count ?? 0) + (this.weatherPs?.count ?? 0), area: this.cur?.area.id ?? "", textures: this.tex?.count ?? 0 };
  }

  weatherCover(): { share: number; alpha: number } {
    return this.weatherPs?.cover(this.cam.cam) ?? { share: 0, alpha: 0 };
  }

  openAt(x: number, y: number): boolean {
    const a = this.cur?.area;
    return !!a && a.tiles[Math.floor(y) * a.w + Math.floor(x)] === Tile.Empty;
  }

  destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    if (this.onLost) this.canvas?.removeEventListener("webglcontextlost", this.onLost);
    if (this.onRestored) this.canvas?.removeEventListener("webglcontextrestored", this.onRestored);
    try {
      this.teardownArea();
      this.dropParked();
      this.entities?.dispose();
      this.particles?.dispose();
      this.weatherPs?.dispose();
      this.telegraphs?.dispose();
      this.sight.dispose();
      this.blobs?.dispose();
      this.numbers?.dispose();
      this.lighting?.dispose();
      this.post?.dispose();
      this.vm?.dispose();
      this.tex?.destroy();
      this.lib?.destroy();
    } finally {
      this.r?.dispose();
      this.r?.forceContextLoss();
    }
    void this.world;
    void mix;
  }
}
