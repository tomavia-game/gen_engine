/**
 * The three.js diorama renderer for top-view games ("HD-2D"): the same
 * simulation the 2D renderer draws, shown in true 3D. Terrain is extruded and
 * textured, light is real (key light with shadows, hemisphere fill from the
 * palette, point lights for lanterns, props, projectiles and blasts), fog is
 * the palette's haze, and every character and prop is a painted library
 * sprite standing in the world as a camera-facing card.
 *
 * Draw calls per frame are kept to a handful per area: one ground mesh, a
 * pair per wall kind, one instanced batch per decor texture, one blob-shadow
 * batch, two particle batches, and one card per live entity.
 */
import * as THREE from "three";
import { Tile, type Area, type BuiltWorld, type CameraMode, type GameSpec, type ResolvedAssets, type SimEvent, type SimState } from "@gen/spec";
import { paletteById } from "@gen/design";
import type { Renderer, RendererInit } from "../contracts";
import { AssetLibrary } from "../assets/library";
import { biomeLook } from "../assets/biomes";
import { hex, mix } from "../assets/color";
import { glowCanvas, particleCanvas } from "../assets/procedural";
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
import { TexBridge, blobCanvas, markerCanvas, particleAtlas } from "./textures";
import { Weather3 } from "./weather";
import { OpenWorld3D } from "./open/OpenWorld3D";
import { parkOnLeave, parkedFate } from "./open/park";
import { CameraRig } from "./open/rig";
import { StartFace } from "./open/startFace";
import { projectPoint } from "./project";
import { ViewModel } from "./viewmodel";
import { orderBodies, setHudView } from "./open/flesh/labelFit";
import { itemArt } from "../assets/placeholders";

interface AreaScene {
  area: Area;
  ctx: Ctx3;
  /** Null for an open-world area: OpenWorld3D streams its terrain and draws its sky. */
  terrain: TerrainBuild | null;
  sky: Sky3 | null;
  batches: THREE.Object3D[];
  staticBlobs: BlobLayer;
  lights: StaticLight[];
}

const DARKNESS: Record<string, number> = { day: 0, dusk: 0.15, interior: 0.3, eerie: 0.5, night: 0.65, dark: 1 };
/** #132: how dark the cut back to a kept open world starts (it fades in from there; never a black frame). */
const RESUME_FADE = 0.5;
/** How far toward black a room's surround is taken from the palette's shadow. */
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
  /** The open-world scene while the current area has `open` (docs/OPENWORLD.md, R1). */
  open: OpenWorld3D | null = null;
  /**
   * Issue #132: the open world kept, out of the scene and not updated, while the player is inside one
   * of its buildings (open/park.ts), with the texture generation its art is tagged with. Walking out
   * puts it back on the next frame; rebuilding it took seconds of black view while the sim ran on.
   * `inUse`: the bridge's textures the street held when it was parked, kept on the way out.
   */
  private parked: { open: OpenWorld3D; scene: AreaScene; gen: number; inUse: Set<unknown> } | null = null;
  /** The texture generation the open world on screen was built at (its art carries it). */
  private openGen = 0;
  /** Bumped by every setArea: an older call still loading gives way to a newer one. */
  private areaSeq = 0;
  /** Build every chunk within the radius around the player (not the area's start) on the next frame. */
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
  /**
   * F1 (docs/FLESHOUT.md): the camera mode the player chose for open worlds. Applied to the
   * open world's rig, and to an open world's interiors, which then get room-height walls,
   * a ceiling and a rig of their own. Games without `spec.open` keep the diorama camera.
   */
  private cameraMode: CameraMode = "overhead";
  /** The rig drawing an interior in chase or first person (null in the open world or overhead). */
  private roomRig: CameraRig | null = null;
  private startFace = new StartFace();
  /** First-person hands, built when first needed. */
  private vm: ViewModel | null = null;
  private vmSteer = 0;
  /** Measured each frame: draw calls and triangles from the last render (harness reads this). */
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

    this.lib = new AssetLibrary(init.assets);
    this.tex = new TexBridge(this.lib, Math.min(8, r.capabilities.getMaxAnisotropy()));
    this.glowTex = this.tex.canvas("glow", () => glowCanvas(128));
    this.blobTex = this.tex.canvas("blob", blobCanvas);
    const atlas = this.tex.canvas("particles", particleAtlas);
    this.post = new Post3(r, high);

    const start = init.world.areas[init.world.startArea];
    if (!start) throw new Error(`start area ${init.world.startArea} missing`);
    const palette = paletteById(start.palette);
    const look = biomeLook(start.biome);
    this.lighting = new Lighting(palette, start.lighting, this.quality);
    this.particles = new Particles(atlas, high ? 1600 : 500, this.shared);
    this.weatherPs = new Particles(atlas, high ? 1400 : 500, this.shared);
    this.fx = new Fx3(this.particles, palette, look, this.quality);
    this.weather = new Weather3(this.weatherPs, palette, look, this.quality, !!this.spec.open);
    this.weather.onLightning = () => {
      this.fx.flash(0xeef6ff, 0.55, 6);
      this.fx.addTrauma(0.15);
    };
    this.telegraphs = new Telegraphs3(hex(palette.accent));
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
    // destroy() may run while textures load (React StrictMode mounts twice).
    if (this.destroyed) throw new Error("renderer destroyed during init");
    this.build(start);
    this.fadeAmt = 1;
    this.fadeTarget = 0;
  }

  private entEnv(area: Area): EntEnv {
    const palette = paletteById(area.palette);
    return {
      spec: this.spec,
      lib: this.lib,
      tex: this.tex,
      shared: this.shared,
      palette,
      look: biomeLook(area.biome),
      biome: area.biome,
      fx: this.fx,
      lights: this.lighting,
      telegraphs: this.telegraphs,
      sight: this.sight,
      blobs: this.blobs,
      quality: this.quality,
      glowTex: this.glowTex,
      ringTex: this.tex.canvas("ring", () => particleCanvas("ring")),
      markerTex: this.tex.canvas(`marker:${palette.accent}`, () => markerCanvas(palette.accent)),
      darkness: DARKNESS[area.lighting] ?? 0,
    };
  }

  private build(area: Area): void {
    this.teardownArea(area);
    this.tex.gen++;
    const ctx = makeCtx({ spec: this.spec, lib: this.lib, tex: this.tex, shared: this.shared, quality: this.quality }, area);
    if (area.open) return this.buildOpen(area, ctx);
    const cards = new CardCollector();
    const glows = new CardCollector();
    const staticBlobs = new BlobLayer(this.blobTex, Math.max(16, area.decor.length + 8), new THREE.Color(hex(ctx.palette.shadow)).multiplyScalar(0.3), 0.015);
    staticBlobs.begin();
    const room = this.roomMode();
    const terrain = buildTerrain(ctx, cards, { room });
    const lights = [...terrain.lights, ...buildDecor(ctx, cards, glows, staticBlobs, this.glowTex)];
    staticBlobs.end();
    const batches: THREE.Object3D[] = [
      ...cards.build(this.shared, { lean: 0.4, castShadow: this.quality === "high", seeThru: true }),
      ...glows.build(this.shared, { lean: 1, castShadow: false, seeThru: false, glow: true }),
    ];
    this.lighting.set(ctx.palette, area.lighting);
    // A room of an open world has no sky and no backdrop rings around it: from above, the rings'
    // painted landscape read as floor running on past the walls (stream K); it sits in the dark.
    const sky = area.parent ? null : new Sky3(ctx, this.lighting.preset);
    if (sky) this.scene.add(sky.group);
    this.scene.add(terrain.group, staticBlobs.mesh, ...batches);
    this.cur = { area, ctx, terrain, sky, batches, staticBlobs, lights };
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
    this.needSnap = true;
  }

  /** An open-world area: streamed chunks, orbit camera, day and night (render3d/open). */
  private buildOpen(area: Area, ctx: Ctx3): void {
    const open = new OpenWorld3D({
      spec: this.spec, world: this.world, area, lib: this.lib, tex: this.tex, shared: this.shared, quality: this.quality,
      lighting: this.lighting, blobs: this.blobs, fx: this.fx, glowTex: this.glowTex, anisotropy: Math.min(8, this.r.capabilities.getMaxAnisotropy()),
    });
    this.openGen = this.tex.gen;
    const staticBlobs = new BlobLayer(this.blobTex, 16, new THREE.Color(hex(ctx.palette.shadow)).multiplyScalar(0.3), 0.015);
    this.attachOpen(open, { area, ctx, terrain: null, sky: null, batches: [], staticBlobs, lights: [] });
  }

  /** Put an open world on screen: a new one, or the one kept while the player was indoors (#132). */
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
    // The chunks around the player are built on the first frame, where the player is (a door, a
    // loaded save), not around the area's start: the street at the door is there on that frame.
    this.flushPlayer = true;
    // The yaw carries over from an interior (walking out keeps the view).
    if (this.lastYaw !== null) (open.cam.yaw = this.lastYaw), (open.cam.carried = true);
    open.setCameraMode(this.cameraMode);
    this.needSnap = true;
  }

  /** #132: back out of a building: the room goes, the kept open world comes back as it was. */
  private resumeOpen(): void {
    const p = this.parked!;
    this.parked = null;
    this.teardownArea();
    // The street's art is tagged with the world's generation; what only the room used is let go
    // (art the street held when parked stays, even if the room used it too).
    this.tex.gen = p.gen;
    this.tex.sweepAbove(p.gen, p.inUse);
    this.openGen = p.gen;
    p.open.resume();
    this.attachOpen(p.open, p.scene);
  }

  /** #132: the kept open world is not coming back (a save loaded elsewhere, another region): free it. */
  private dropParked(): void {
    const p = this.parked;
    if (!p) return;
    this.parked = null;
    p.open.dispose();
    p.scene.staticBlobs.dispose();
  }

  /** The yaw of the rig the last area used, carried into the next one. */
  private lastYaw: number | null = null;

  /** An open world's interior seen from a chase or first-person camera (F1). */
  private roomMode(): boolean {
    return !!this.spec.open && this.cameraMode !== "overhead";
  }

  /**
   * A rig for an interior: the floor at 0, walls from the terrain, the ceiling at ROOM_H.
   * The chase boom stops short of both; the yaw carries over from the street.
   */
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

  /** The rig in use (open world or interior), or null for the fixed diorama camera. */
  private get rig(): CameraRig | null {
    return this.open ? this.open.cam : this.roomRig;
  }

  /** F1: switch the camera mode (contracts.ts `Renderer.setCamera`). Interiors rebuild for their walls. */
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

  /** F1: mouse look or a touch drag, radians now (overhead turns only). */
  lookBy(yaw: number, pitch: number): void {
    this.rig?.lookBy(yaw, pitch);
  }

  /** F1: held look rates, radians per second (stick, keys). */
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
    // A room of an open world sits in a dark surround (no floor past its walls, terrain.ts), and its
    // far corners fade into that dark rather than into an outdoor haze.
    const fogColor = ctx.area.parent ? new THREE.Color(mix(hex(ctx.palette.shadow), 0x000000, ROOM_SURROUND_DARK)) : this.lighting.fogColor;
    // Fog distances are measured from the focus (the camera sits `dist` away), so the player is never in the haze.
    this.scene.fog = new THREE.Fog(fogColor, this.cam.dist + p.fogNear, this.cam.dist + p.fogFar);
    this.scene.background = fogColor.clone();
    this.entities?.setEnv(this.entEnv(ctx.area));
  }

  /** Take the current area off the screen; an open world the player leaves for one of its rooms is kept (#132). */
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
    if (this.cur?.area.id === area.id) {
      // Back to the area on screen before an older change landed: that one gives way (below).
      this.fadeTarget = 0;
      return;
    }
    // #132: walking out of a building to the open world kept meanwhile: it is on screen this frame,
    // behind a short fade in, with nothing to rebuild or reload while the sim runs on.
    if (this.parked && parkedFate(this.parked.scene.area.id, area) === "resume") {
      this.resumeOpen();
      this.lib.retainOnly(areaSlotKeys(this.spec, area));
      this.fadeAmt = Math.min(this.fadeAmt, RESUME_FADE);
      this.fadeTarget = 0;
      return;
    }
    this.fadeTarget = 1;
    const load = this.lib.preload(areaSlotKeys(this.spec, area));
    const t0 = performance.now();
    while (this.fadeAmt < 0.98 && performance.now() - t0 < 400) await new Promise((r) => setTimeout(r, 16));
    await load;
    if (this.destroyed || seq !== this.areaSeq) return;
    if (this.parked && parkedFate(this.parked.scene.area.id, area) === "drop") this.dropParked();
    this.build(area);
    // Only this area's art (and the player's) stays resident, on the CPU and the GPU; and, while the
    // player is inside one of its buildings, the open world's (#132).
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
    // Charred wreck bakes asked for ahead (a vehicle that started smoking) get a few ms of this frame.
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
    const open = this.open;
    // Begin the per-frame batches first: the open world's vehicles and pedestrians add shadows and lights to them.
    this.lighting.begin(dt);
    this.telegraphs.begin(dt);
    this.sight.begin();
    this.blobs.begin();
    if (open) {
      open.prepare(state, events, alpha, dt);
      this.entities.setDarkness(open.day.night * 0.8);
    }
    const mode: CameraMode = this.rig?.mode ?? "overhead";
    const horizon = mode !== "overhead";
    this.entities.view = { mode, yaw: this.rig?.yaw ?? 0, fade: open?.fadeRing ?? null };
    this.telegraphs.upright = horizon;
    this.shared.uTime.value = this.time;
    if (state.areaId === area.id || !state.areaId) this.entities.sync(open ? open.filterEntities(state.entities, playerId) : state.entities, state.tick, alpha, animDt, playerId);

    // Camera.
    const pe = state.entities.find((e) => e.id === playerId);
    let pp = this.entities.pos(playerId, alpha) ?? { x: state.camera.x, y: state.camera.y, z: 0 };
    // Driving: the camera follows the vehicle as drawn this frame.
    const drive = open ? open.vehicles.pose(open.playerVehicle(state)) : null;
    if (drive) pp = { x: drive.x, y: drive.y, z: 0 };
    // #132: the first frame of an open world builds everything within the radius where the player
    // stands, so the street at a door (or a loaded save) is drawn on it; the streamer keeps up after.
    if (open && this.flushPlayer && state.areaId === area.id) {
      open.flush(pp.x, pp.y);
      this.flushPlayer = false;
    }
    const gz = open ? open.stand(pp.x, pp.y) : 0;
    // Clamp hard only inside locked rooms (dungeon rooms, arenas, boss fights); elsewhere the area edge is soft.
    const room = state.roomId ? area.rooms.find((r) => r.id === state.roomId) : undefined;
    const locked = !!room?.lock && !!state.camera.bounds;
    const bounds = locked ? state.camera.bounds! : { x: 0, y: 0, w: area.w, h: area.h };
    // D2: the camera follows the player's level: a roof, a ladder, a zip line, a drop.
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
    this.cam.update(dt, pp.x, pp.y, pe?.vx ?? 0, pe?.vy ?? 0, bounds, locked);
    // #193: bodies draw after the world's signs, which write their depth (flesh/labelFit.ts BODY_GROUP_ORDER).
    if (open) orderBodies(this.entities.group);
    if (open) {
      open.finish(state, dt);
      this.scene.background = open.fogObj.color;
    }
    const c = this.cam.cam;
    // Card orientation: the camera's horizontal right, its up, and the direction back toward it.
    const e = c.matrixWorld.elements;
    this.shared.uCamRight.value.set(e[0]!, 0, e[2]!).normalize();
    // A horizon camera keeps every card upright (F1): leaning them toward a level camera
    // would tip them over when the player looks up or down.
    if (horizon) this.shared.uCamUp.value.set(0, 1, 0);
    else this.shared.uCamUp.value.set(e[4]!, e[5]!, e[6]!).normalize();
    this.shared.uCamBack.value.set(e[8]!, 0, e[10]!).normalize();
    if (this.shared.uCamRight.value.lengthSq() < 0.5) this.shared.uCamRight.value.set(1, 0, 0);
    if (this.shared.uCamBack.value.lengthSq() < 0.5) this.shared.uCamBack.value.set(0, 0, 1);
    // See-through hole around the player for anything nearer the camera (none in first person: the player is the camera).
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

    // Lights: the player's lantern first, then props, terrain glow and flashes.
    const preset = this.lighting.preset;
    const footH = (drive ? null : this.entities.footZ(playerId)) ?? pp.z + gz;
    if (pe && preset.lantern > 0) this.lighting.add({ x: pp.x, y: pp.y + 0.35, h: footH + 2.6, r: preset.lantern, color: 0xffd9a8, i: preset.lanternI, prio: 10, flicker: 0.4 });
    for (const l of this.cur.lights) this.lighting.add({ x: l.x, y: l.y, h: l.h, r: l.r, color: l.color, i: preset.props, prio: 1, flicker: 1 });
    for (const l of this.fx.lights) this.lighting.add({ x: l.x, y: l.y, h: l.h + (open ? open.ground(l.x, l.y) : 0), r: l.r, color: l.color, i: 2.5 * (1 - l.life / l.max), prio: 5 });
    this.lighting.end(this.cam.fx, this.cam.fy);

    this.fx.update(dt);
    this.numbers.update(dt);
    this.particles.update(animDt);
    this.weather.tint = open ? open.fogObj.color.getHex() : null;
    this.weather.update(dt, this.cam.fx, this.cam.fy);
    this.cur.terrain?.update(this.time);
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
    // Tilt-shift is a miniature's look: wrong at eye level.
    u.uBlur!.value = horizon ? 0 : 3.2;
    this.updateHands(state, events, mode, pe?.vx ?? 0, pe?.vy ?? 0, dt);
    this.render();
  }

  /** First-person hands: built on first use, lit like the world, hidden in other modes. */
  private updateHands(state: SimState, events: readonly SimEvent[], mode: CameraMode, vx: number, vy: number, dt: number): void {
    if (mode !== "first" || !this.cur || !this.spec.open) return;
    if (!this.vm) this.vm = new ViewModel(this.spec, this.cur.ctx.palette, (id) => this.handArt(id), (ref) => this.mountArt(ref));
    const L = this.lighting;
    this.vm.setLight(L.hemi.color, L.hemi.groundColor, L.hemi.intensity, L.key.color, L.key.intensity);
    this.vm.resize(this.cam.cam.aspect, 60);
    const drive = this.open?.cam.drive;
    // Steering: how fast the vehicle turns, from the heading change between frames.
    const steer = drive ? Math.max(-1, Math.min(1, ((drive.heading - this.vmSteer + Math.PI * 3) % (Math.PI * 2) - Math.PI) / Math.max(1e-3, dt) / 2.5)) : 0;
    if (drive) this.vmSteer = drive.heading;
    this.vm.update(dt, state, events, Math.hypot(vx, vy), steer, this.open?.cam.lift ?? 0);
  }

  /** An item's library picture for the hand (food being eaten); null until the real art is in. */
  private handArt(id: string): { tex: THREE.Texture; uv: THREE.Vector4; w: number; h: number } | null {
    const key = `item:${id}`;
    if (!this.lib.has(key)) return null;
    const v = this.lib.visual(key, `ph:${key}`, () => itemArt(id, 0xffffff));
    if (v.placeholder) return null;
    const f = this.tex.frames(v, key).idle?.[0];
    return f ? { tex: f.tex, uv: f.uv, w: f.w, h: f.h } : null;
  }

  /**
   * #239: a mount's rear-facing frame (its directional art's "away" view, `frames.dir[4]`) for the
   * rider's view over its neck; null for a mount without directional art or before it has loaded.
   */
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
      // A world kept while the player is indoors (#132) still holds its art: counted.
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
    // #193: world labels keep clear of the HUD's panels, sized from the play area in CSS px.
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
    // A point behind a chase or first-person camera lands off the bottom edge on its side (project.ts).
    const p = projectPoint(this.tmpV.set(wx, this.open ? this.open.stand(wx, wy) : 0, wy), this.cam.cam, this.cssW, this.cssH);
    return { x: p.x, y: p.y };
  }

  async capture(maxWidth = 1280): Promise<Blob> {
    // The drawing buffer is not preserved: render now and copy before yielding.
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

  /**
   * Open world: the camera's heading (docs/OPENWORLD.md); 0 for the fixed diorama camera.
   * F1: also the tilt and the mode, so the input layer fills `InputFrame.look` in chase and
   * first person (an interior in those modes reports its own rig).
   */
  view(): { yaw: number; pitch: number; mode: CameraMode } {
    const rig = this.rig;
    return { yaw: rig ? rig.yaw : 0, pitch: rig ? rig.viewPitch : 0, mode: rig?.mode ?? "overhead" };
  }

  /** Open world: the held camera-turn input, -1..1 per tick (Z and X, or a right stick); see contracts.ts. */
  turnCamera(rate: number): void {
    this.rig?.setTurn(rate);
  }

  /** Open world: turn the orbit camera by an angle now (mouse drag, harnesses). */
  turnCameraBy(radians: number): void {
    this.rig?.turn(radians);
  }

  /** Debug and test helpers. */
  get stats(): { particles: number; area: string; textures: number } {
    return { particles: (this.particles?.count ?? 0) + (this.weatherPs?.count ?? 0), area: this.cur?.area.id ?? "", textures: this.tex?.count ?? 0 };
  }

  /** The largest share of the view one weather particle covers now, with its alpha (the fog check, #143). */
  weatherCover(): { share: number; alpha: number } {
    return this.weatherPs?.cover(this.cam.cam) ?? { share: 0, alpha: 0 };
  }

    /** Is a cell open ground (for tests). */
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
      // Free the context now rather than waiting for GC; the shell gives each run a fresh canvas.
      this.r?.forceContextLoss();
    }
    void this.world;
    void mix;
  }
}
