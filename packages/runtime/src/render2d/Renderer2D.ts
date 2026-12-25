import { Container, Rectangle, RendererType, Sprite, autoDetectRenderer, type Renderer as PixiRenderer } from "pixi.js";
import { SIDE, Tile, t5, topWalkSpeed, type Area, type BuiltWorld, type GameSpec, type ResolvedAssets, type SimEvent, type SimState, artFamilyOf, isDrawn } from "@gen/spec";
import { lumaOf, type Palette } from "@gen/design";
import type { Renderer, RendererInit } from "../contracts";
import type { AssetLibrary } from "../assets/library";
import { isRoom, type BiomeLook } from "../assets/biomes";
import { makeLibrary } from "../drawn/library";
import { areaLook, areaPalette } from "../drawn/look";
import { DrawnSky } from "../drawn/sky";
import { scarScene, scarSmoke, type ScarScene } from "../scars";
import { scarSprite } from "./scars";
import { buildDrawnTop } from "../drawn/top";
import { buildDrawnSide, type CellField } from "../drawn/side";
import { hex, luma, mix } from "../assets/color";
import { Camera } from "./camera";
import { cameraFeelFor } from "./feel2d";
import { T, makeSceneCtx, makeSharedTextures, tileAt, type SceneCtx, type SharedTextures, type ViewRect } from "./context";
import { SkyLayer } from "./sky";
import { buildSideTerrain, type TerrainLight } from "./terrain/side";
import { buildTopTerrain } from "./terrain/top";
import { buildDecor, type DecorBuild } from "./decor";
import { CoverFader, type CoverBox } from "./cover";
import { EntityLayer, type EntityEnv } from "./entities";
import { Particles } from "./particles";
import { Fx } from "./fx";
import { LightApplyFilter, LightLayer } from "./lighting";
import { Weather } from "./weather";
import { SightLayer } from "./sight";
import { TelegraphLayer } from "./telegraphs";
import { BloomFilter, PostFilter, bloomFor, treatmentAccent } from "./post";
import { PowerLayer2 } from "./powers";
import { PowerFilter } from "./powerFilter";
import { StuffLayer2 } from "./stuff";
import { StuffPlan, hasStuff } from "../powers/stuffPlan";
import { LiveGround, isPlaced, type CellChange } from "../powers/live";
import { PowerMood, MOOD } from "../powers/mood";
import { powerTone } from "../powers/tone";
import { reducedMotion } from "../powers/motion";
import { areaTones } from "../drawn/look";
import { buildOpenScene, emptyDecor, openSlotKeys, type OpenScene } from "./open";

const MAX_DPR = 2;

const SCAR_MARK = "scar-ground";
const marked = <C extends Container>(c: C): C => ((c.label = SCAR_MARK), c);

interface AreaScene {
  area: Area;
  ctx: SceneCtx;
  sky: SkyLayer | DrawnSky;
  terrain: { update(t: number, view: ViewRect): void; breakAt(x: number, y: number): void; destroy(): void; lights: TerrainLight[] };
  decor: DecorBuild;
  containers: Container[];
  open?: OpenScene;
  cover?: { fader: CoverFader; wall(b: CoverBox): number };
  smoke?: (dt: number, x: number, y: number) => void;
  powers?: PowerLayer2;
  stuff?: StuffLayer2;
  live?: LiveGround;
}

export function areaSlotKeys(spec: GameSpec, area: Area): Set<string> {
  const k = new Set<string>();
  const b = area.biome;
  for (const m of area.materials) {
    if (!m) continue;
    if (m.key) k.add(m.key);
    if (m.cap) k.add(m.cap);
  }
  for (const part of ["ground", "wall", "floor", "path", "platform"]) k.add(`terrain:${b}:${part}`);
  if (area.view === "top") for (const c of ["tall", "bush", "rock"]) k.add(`prop:${b}:${c}`);
  k.add(`cap:${b}`);
  for (const d of ["far", "mid", "near"]) k.add(`backdrop:${b}:${d}`);
  for (const key of area.backdrop) k.add(key);
  for (const d of area.decor) k.add(d.key);
  k.add("player");
  for (const w of [spec.player.primary, spec.player.secondary, spec.player.special]) if (w) {
    k.add(`weapon:${w}`);
    k.add(`proj:${w}`);
  }
  for (const s of area.spawns) {
    if (s.kind === "enemy") {
      k.add(`enemy:${s.ref}`);
      k.add(`proj:${s.ref}`);
    } else if (s.kind === "boss") {
      k.add(`boss:${s.ref}`);
      k.add(`proj:${s.ref}`);
    } else if (s.kind === "npc") k.add(`npc:${s.ref}`);
    else if (s.kind === "pickup") k.add(`item:${s.props?.item ?? s.ref}`);
    else if (s.kind === "object") {
      k.add(`object:${s.ref}`);
      const type = spec.objects.find((o) => o.id === s.ref)?.type ?? s.objectType ?? s.ref;
      k.add(`objtype:${type}:${b}`);
      if (s.props?.item) k.add(`item:${s.props.item}`);
    }
  }
  for (const e of spec.enemies) if (e.minion) k.add(`enemy:${e.minion}`);
  if (area.open) for (const key of openSlotKeys(spec, area)) k.add(key);
  return k;
}

export class Renderer2D implements Renderer {
  private r!: PixiRenderer;
  private canvas!: HTMLCanvasElement;
  private spec!: GameSpec;
  private world!: BuiltWorld;
  private assets!: ResolvedAssets;
  private quality: "low" | "high" = "high";
  private lib!: AssetLibrary;
  private tex!: SharedTextures;

  private stage = new Container();
  private scene = new Container();
  private skyRoot = new Container();
  private worldRoot = new Container();
  private overlayRoot = new Container();
  private litRoot = new Container();
  private skyDim = new Sprite();
  private lightApply = new LightApplyFilter();
  private fade!: Sprite;
  private post: PostFilter | null = null;
  private bloom: BloomFilter | null = null;

  private cam = new Camera("side");
  private feelTop = 1;
  private particles!: Particles;
  private fx!: Fx;
  private lights!: LightLayer;
  private weather!: Weather;
  private telegraphs!: TelegraphLayer;
  private readonly sight = new SightLayer();
  private entities!: EntityLayer;
  private cur: AreaScene | null = null;

  private cssW = 960;
  private cssH = 540;
  private dpr = 1;
  private time = 0;
  private fadeAmt = 1;
  private fadeTarget = 0;
  private loading: Promise<void> | null = null;
  private lighting = "";
  private weatherId = "";
  private roomId = "";
  private needSnap = true;
  private treatment = "painted";
  private readonly mood = new PowerMood(reducedMotion);
  private power: PowerFilter | null = null;
  private passed: readonly string[] = [];
  private worldTime = 0;
  private lastView: ViewRect = { x0: -1e9, y0: -1e9, x1: 1e9, y1: 1e9 };
  private destroyed = false;
  lost = false;
  private onLost: ((e: Event) => void) | null = null;
  private onRestored: (() => void) | null = null;

  async init(init: RendererInit): Promise<void> {
    this.canvas = init.canvas;
    this.spec = init.spec;
    this.world = init.world;
    this.assets = init.assets;
    this.quality = init.quality;
    this.treatment = isDrawn(init.spec) ? artFamilyOf(init.spec) : init.spec.look.treatment;
    const rect = init.canvas.getBoundingClientRect();
    this.cssW = Math.max(1, Math.round(rect.width || init.canvas.width || 960));
    this.cssH = Math.max(1, Math.round(rect.height || init.canvas.height || 540));
    this.dpr = typeof window !== "undefined" ? Math.min(MAX_DPR, window.devicePixelRatio || 1) : 1;
    const r = await autoDetectRenderer({
      canvas: init.canvas,
      preference: "webgl",
      width: this.cssW,
      height: this.cssH,
      resolution: this.dpr,
      autoDensity: false,
      antialias: true,
      background: 0x000000,
      backgroundAlpha: 1,
      preserveDrawingBuffer: false,
      powerPreference: "high-performance",
    });
    if (this.destroyed) {
      r.destroy({ removeView: false });
      throw new Error("renderer destroyed during init");
    }
    this.r = r;
    if (this.r.type !== RendererType.WEBGL) throw new Error("WebGL is not available");
    this.onLost = (e: Event) => {
      e.preventDefault();
      this.lost = true;
    };
    init.canvas.addEventListener("webglcontextlost", this.onLost);
    this.onRestored = () => {
      this.lost = false;
    };
    init.canvas.addEventListener("webglcontextrestored", this.onRestored);
    this.lib = makeLibrary(init.spec, init.assets);
    this.lib.setRenderer(this.r);
    this.tex = makeSharedTextures(this.lib);

    const start = init.world.areas[init.world.startArea];
    if (!start) throw new Error(`start area ${init.world.startArea} missing`);
    this.lib.enter(start);
    const palette = areaPalette(this.spec, start);
    const look = areaLook(this.spec, { ...start, layout: "" as never });
    this.cam = new Camera(start.view);
    this.particles = new Particles(this.quality === "low" ? 350 : 1400);
    this.fx = new Fx(this.particles, this.tex, palette, look, this.cam, start.view);
    this.lights = new LightLayer(this.r, this.tex, palette, start.lighting, this.quality, isDrawn(this.spec) ? artFamilyOf(this.spec) : null, lumaOf(areaTones(this.spec, start).ground));
    this.weather = new Weather(this.tex, palette, look, this.quality, !!this.spec.open, isDrawn(this.spec));
    this.weather.onLightning = () => {
      this.fx.flash(0xeef6ff, 0.55, 6);
      this.cam.addTrauma(0.15);
    };
    this.telegraphs = new TelegraphLayer(hex(palette.accent), isDrawn(this.spec) ? artFamilyOf(this.spec) : undefined);
    this.entities = new EntityLayer(this.entityEnv(palette, look, start));
    this.fx.onBreak = (x, y) => {
      if (this.cur?.live) this.broken.push([x, y]);
      this.cur?.terrain.breakAt(x, y);
    };

    this.fade = new Sprite(this.tex.white);
    this.fade.tint = 0x000000;
    this.stage.addChild(this.scene, this.fade);
    this.litRoot.addChild(this.worldRoot, this.weather.under);
    this.litRoot.filters = [this.lightApply];
    this.skyDim = new Sprite(this.tex.white);
    this.skyDim.blendMode = "multiply";
    this.scene.addChild(this.skyRoot, this.skyDim, this.litRoot, this.weather.over, this.overlayRoot);
    this.overlayRoot.addChild(this.telegraphs.g, this.entities.overlay, this.fx.numbers);

    if (this.quality === "high") {
      this.post = new PostFilter();
      this.bloom = new BloomFilter();
    }
    if (init.spec.signature) this.power = new PowerFilter();
    this.resize(this.cssW, this.cssH, this.dpr);
    await this.lib.preload(areaSlotKeys(this.spec, start));
    if (this.destroyed) throw new Error("renderer destroyed during init");
    this.build(start);
    this.fadeAmt = 1;
    this.fadeTarget = 0;
  }

  private entityEnv(palette: Palette, look: BiomeLook, area: Area): EntityEnv {
    return {
      spec: this.spec,
      lib: this.lib,
      tex: this.tex,
      palette,
      look,
      biome: area.biome,
      room: isRoom(area),
      view: area.view,
      fx: this.fx,
      lights: this.lights,
      telegraphs: this.telegraphs,
      sight: this.sight,
      cam: this.cam,
      quality: this.quality,
      tones: areaTones(this.spec, area),
    };
  }

  private broken: [number, number][] = [];

  private build(area: Area): void {
    this.broken = [];
    this.teardownArea();
    this.entities.casts = null;
    const scars = scarScene(this.spec, area, this.world.areas[area.id]);
    this.lib.scars = scars?.art ?? null;
    const shown = scars?.area ?? area;
    const plan = !area.open && hasStuff(area) ? new StuffPlan(shown) : null;
    const live = !area.open && (isPlaced(area) || plan) ? new LiveGround(shown, this.passed, plan) : undefined;
    const ctx = makeSceneCtx({ renderer: this.r, lib: this.lib, spec: this.spec, quality: this.quality, tex: this.tex }, live ? { ...shown, tiles: live.tiles } : shown);
    const view = area.view;
    this.cam.setView(view);
    const feel = area.open ? null : cameraFeelFor(this.spec, view);
    if (feel || this.cam.feel) this.cam.setZoom(feel ? feel.zoom : 1);
    this.cam.feel = feel;
    this.fx.feel = feel;
    this.feelTop = view === "side" ? t5(SIDE.runSpeed, this.spec.player.speed) : topWalkSpeed(this.spec);
    this.cam.resize(this.cssW, this.cssH);
    const drawn = isDrawn(this.spec);
    const sky = drawn ? new DrawnSky(ctx) : new SkyLayer(ctx, area.lighting);
    this.skyRoot.addChild(sky.container);
    const decor = area.open ? emptyDecor() : buildDecor(ctx);
    const containers: Container[] = [];
    this.entities.setEnv(this.entityEnv(ctx.palette, ctx.look, area));
    let terrain: AreaScene["terrain"];
    let open: OpenScene | undefined;
    let cover: AreaScene["cover"];
    const powers = this.spec.signature && !area.open ? new PowerLayer2(ctx, shown, areaTones(this.spec, area), ctx.area.tiles, this.mood) : undefined;
    const stuff = plan ? new StuffLayer2(ctx, shown, areaTones(this.spec, area), plan, this.entities.layer) : undefined;
    if (area.open) {
      open = buildOpenScene(ctx, this.world, this.entities.layer, { fx: this.fx, overlay: this.entities.overlay }, scars?.open);
      terrain = open;
      containers.push(open.ground, this.entities.layer, this.particles.normal, this.particles.add);
    } else if (view === "side") {
      const t = drawn ? buildDrawnSide(ctx) : buildSideTerrain(ctx);
      terrain = t;
      if (scars?.ground) t.main.addChild(marked(scarSprite(scars.ground)));
      containers.push(decor.far, t.back, decor.back, t.main, ...(powers ? [powers.under] : []), ...(stuff ? [stuff.under] : []), decor.mid);
      containers.push(this.sight.g, this.entities.layer, this.particles.normal, this.particles.add, ...(stuff ? [stuff.smoke] : []), t.front, decor.front);
    } else {
      const dt = drawn ? buildDrawnTop(ctx) : null;
      const t = dt ?? buildTopTerrain(ctx);
      terrain = t;
      if (dt) for (const it of decor.items) if (it.d.layer === "mid") dt.casts.of(it.sprite);
      this.entities.casts = dt?.casts ?? null;
      for (const s of t.sorted) this.entities.layer.addChild(s);
      for (const s of decor.sorted) this.entities.layer.addChild(s);
      if (scars?.ground) t.ground.addChild(marked(scarSprite(scars.ground)));
      if (powers) for (const s of powers.sorted) this.entities.layer.addChild(s);
      containers.push(t.ground, decor.far, ...(powers ? [powers.under] : []), ...(stuff ? [stuff.under] : []), decor.back, decor.mid, this.sight.g, this.entities.layer, this.particles.normal, this.particles.add, ...(stuff ? [stuff.smoke] : []), decor.front);
      cover = { fader: new CoverFader([...t.cover, ...(decor.cover ?? [])]), wall: (b) => t.wallCover(b) };
      decor.coverManaged = !this.debugOff.has("cover");
    }
    for (const c of containers) this.worldRoot.addChild(c);
    if (powers) this.overlayRoot.addChildAt(powers.add, 0), this.overlayRoot.addChildAt(powers.over, 1);
    if (stuff) this.overlayRoot.addChildAt(stuff.glow, 0);
    this.cur = { area, ctx, sky, terrain, decor, containers, open, cover, ...(powers ? { powers } : {}), ...(stuff ? { stuff } : {}), ...(live ? { live } : {}), ...(scars?.smoke.length ? { smoke: this.smoke(scars.smoke) } : {}) };
    this.fx.setScene(ctx.palette, ctx.look, view);
    this.telegraphs.setAccent(treatmentAccent(ctx.palette, this.treatment));

    this.lights.glow.parent?.removeChild(this.lights.glow);
    this.lights.destroy();
    this.lights = new LightLayer(this.r, this.tex, ctx.palette, area.lighting, this.quality, isDrawn(this.spec) ? artFamilyOf(this.spec) : null, lumaOf(areaTones(this.spec, area).ground));
    this.lights.resize(this.cssW, this.cssH);
    this.lightApply.setLight(this.lights.rt);
    this.worldRoot.addChild(this.lights.glow);
    this.entities.setEnv(this.entityEnv(ctx.palette, ctx.look, area));
    this.lighting = area.lighting;
    this.weather.set(area.weather, ctx.palette, ctx.look);
    this.weatherId = area.weather;
    this.particles.clear();
    this.fx.clear();
    this.configurePost(ctx);
    this.needSnap = true;
  }

  private smoke(spots: ScarScene["smoke"]): (dt: number, x: number, y: number) => void {
    return scarSmoke(spots, (p) => {
      const o = this.particles.reset();
      Object.assign(o, { tex: this.tex.particle.smoke, x: p.x, y: p.y, vx: p.drift, vy: -0.9 - p.shade * 0.5, life: p.life, size: p.size, size1: p.size * 3, color: mix(0x4a4440, 0x8f867e, p.shade), alpha: 0.42, alpha1: 0, rot: p.shade * 6, vr: 0.3 });
      this.particles.emit(o);
    });
  }

  private configurePost(ctx: SceneCtx): void {
    this.lights.setSilhouette(this.treatment === "silhouette");
    const first = this.power ? [this.power] : [];
    if (this.power) {
      const t = areaTones(this.spec, ctx.area);
      this.power.tone(powerTone(this.mood.view ?? this.spec.signature!, t), t.dark, t.light);
    }
    if (!this.post || this.debugOff.has("post")) {
      this.scene.filters = first;
      return;
    }
    this.post.configure(ctx.palette, this.treatment);
    const b = this.treatment === "painted" && this.dpr > 1.5 ? null : bloomFor(this.treatment);
    if (b && this.bloom && !this.debugOff.has("bloom")) {
      this.bloom.set(b[0], b[1], b[2]);
      this.scene.filters = [...first, this.bloom, this.post];
    } else this.scene.filters = [...first, this.post];
  }

  private teardownArea(): void {
    if (!this.cur) return;
    this.entities.clear();
    for (const c of this.cur.containers) c.parent?.removeChild(c);
    for (const ch of [...this.entities.layer.children]) ch.destroy({ children: true });
    this.cur.powers?.destroy();
    this.cur.stuff?.destroy();
    this.cur.terrain.destroy();
    this.cur.decor.destroy();
    this.cur.sky.destroy();
    this.cur = null;
  }

  private async darkened(): Promise<void> {
    const t0 = performance.now();
    while (this.fadeAmt < 0.98 && performance.now() - t0 < 400) await new Promise((r) => setTimeout(r, 16));
  }

  async setArea(area: Area): Promise<void> {
    if (this.cur?.area === area) return;
    this.fadeTarget = 1;
    const job = (async () => {
      if (isDrawn(this.spec)) await this.darkened();
      this.lib.enter(area);
      const load = this.lib.preload(areaSlotKeys(this.spec, area));
      await this.darkened();
      await load;
      if (this.destroyed) return;
      this.build(area);
      const keep = areaSlotKeys(this.spec, area);
      const parent = area.parent ? this.world.areas[area.parent] : undefined;
      if (parent?.open) for (const k of areaSlotKeys(this.spec, parent)) keep.add(k);
      this.lib.retainOnly(keep);
      this.fadeTarget = 0;
    })();
    this.loading = job;
    try {
      await job;
    } finally {
      if (this.loading === job) this.loading = null;
    }
  }

  frame(state: SimState, events: readonly SimEvent[], alpha: number, dt: number): void {
    if (!this.cur || this.destroyed || this.lost) return;
    dt = Math.min(0.1, Math.max(0, dt));
    this.time += dt;
    const ts = state.timeScale ?? 1;
    const animDt = dt * Math.max(0.08, Math.min(1, ts));
    const area = this.cur.area;
    const playerId = state.player?.entity ?? -1;

    this.fx.playerId = playerId;
    for (const ev of events) {
      this.fx.handle(ev);
      switch (ev.t) {
        case "attack":
          this.entities.onAttack(ev.id, ev.weapon, ev.kind, ev.dir, ev.combo);
          break;
        case "move_fx":
          if (ev.fx === "land" && ev.id === playerId) this.fx.landed(ev.x, ev.y);
          if (ev.fx === "land" || ev.fx === "ground_pound") this.entities.onLand(ev.id);
          else if (ev.fx === "jump" || ev.fx === "double_jump" || ev.fx === "wall_jump" || ev.fx === "bounce") this.entities.onJump(ev.id);
          break;
        case "death":
          this.entities.onDeath(ev.id);
          break;
        case "hit":
          this.entities.onHit(ev.target);
          break;
      }
    }
    if (state.lighting && state.lighting !== this.lighting) {
      this.lighting = state.lighting;
      this.lights.setLighting(state.lighting);
    }
    if (state.weather !== undefined && state.weather !== this.weatherId) {
      this.weatherId = state.weather;
      this.weather.set(state.weather);
    }

    const was = this.mood.power;
    this.mood.step(state, events, dt);
    this.passed = state.power?.passed ?? this.passed;
    if (this.mood.power !== was) this.configurePost(this.cur.ctx);
    const moving = 1 - 0.94 * this.mood.still, wdt = dt * (1 - this.mood.still);
    this.worldTime += wdt;
    this.lights.begin(wdt);
    this.telegraphs.begin(dt);
    this.sight.begin();
    this.entities.view = this.lastView;
    this.entities.playerScale = this.mood.power === "size_shift" ? this.mood.heroScale : 1;
    if (state.areaId === area.id || !state.areaId) this.entities.sync(state.entities, state.tick, alpha, animDt, playerId);

    const pe = state.entities.find((e) => e.id === playerId);
    const pp = this.entities.pos(playerId, alpha) ?? { x: state.camera.x, y: state.camera.y };
    const target = pe ? pp : { x: state.camera.x, y: state.camera.y };
    const bounds = state.camera.bounds ?? { x: 0, y: 0, w: area.w, h: area.h };
    this.cam.limit = { x: 0, y: 0, w: area.w, h: area.h };
    if (this.needSnap) {
      this.cam.snap(target.x, target.y - (area.view === "side" ? this.cam.viewH * 0.22 : 0.4), bounds);
      this.needSnap = false;
      this.roomId = state.roomId;
    } else if (state.roomId !== this.roomId) {
      this.roomId = state.roomId;
      const room = area.rooms.find((r) => r.id === state.roomId);
      if (room?.lock) this.cam.roomChanged();
    }
    if (area.view === "side") {
      const span = Math.ceil(this.cam.viewH * 0.3);
      let solid = 0, n = 0;
      for (const dx of [-4, -2, 0, 2, 4]) {
        const cx = Math.floor(target.x + dx);
        for (let dy = 1; dy <= span; dy++) {
          n++;
          const t = tileAt(area, cx, Math.floor(target.y) + dy);
          if (t === Tile.Solid || t === Tile.Breakable) solid++;
        }
      }
      const want = n ? solid / n : 1;
      this.cam.solidBelow += (want - this.cam.solidBelow) * Math.min(1, dt * 2);
    }
    this.cam.weight = 1 - 2 * this.mood.turn;
    this.cam.roll = this.mood.roll;
    if (this.spec.signature) this.cam.setZoom((this.cam.feel?.zoom ?? 1) * (1 - MOOD.zoom * this.mood.size));
    this.cam.update(dt, target, { x: pe?.vx ?? 0, y: pe?.vy ?? 0 }, pe?.facing ?? 1, !!pe && (pe.flags & 2) !== 0, bounds, pe?.dir ?? 0);
    if (pe && this.fx.feel && ts > 0) this.fx.motion(animDt, { x: pp.x, y: pp.y, vx: pe.vx, vy: pe.vy, facing: pe.facing, grounded: (pe.flags & 2) !== 0 }, this.feelTop);
    const ppt = this.cam.ppt;
    const k = ppt / T;
    for (const root of [this.worldRoot, this.overlayRoot]) {
      root.scale.set(k);
      root.rotation = this.cam.rot;
      root.pivot.set((this.cam.x + this.cam.sx) * T, (this.cam.y + this.cam.sy) * T);
      root.position.set(this.cssW / 2, this.cssH / 2);
    }

    const view = this.lastView;
    view.x0 = this.cam.left - 2;
    view.y0 = this.cam.top - 2;
    view.x1 = this.cam.left + this.cam.viewW + 2;
    view.y1 = this.cam.top + this.cam.viewH + 6;
    this.cur.decor.update(this.worldTime, view, pe ? pp : null);
    this.cur.terrain.update(this.worldTime, view);
    this.updateCover(state, dt);

    const preset = this.lights.preset;
    if (pe && preset.player > 0) {
      this.lights.add(this.cam, pp.x, pp.y - 0.8, preset.player, 0xffe6c0, 1, 1, 0.5);
      this.lights.add(this.cam, pp.x, pp.y - 0.8, preset.player * 0.45, 0xffffff, 0.6, 0, 0);
      this.lights.add(this.cam, pp.x, pp.y - 0.8, preset.player * 1.6, 0xffd9a8, 0.35, 0, 0);
    }
    if (this.cur.stuff && state.stuff && state.areaId === area.id && state.stuff.w === area.w) this.cur.stuff.frame(state.stuff, { view, time: this.worldTime, dt: wdt, calm: reducedMotion(), hero: pe ? pp : null }, this.fx, this.lights, this.cam);
    if (this.cur.powers && (state.areaId === area.id || !state.areaId)) this.framePowers(this.cur, state, pp, pe?.h ?? 1.4, dt);
    this.cur.open?.frame(state, alpha, animDt, this.cam, this.lights, events);
    for (const l of this.cur.decor.lights) this.lights.add(this.cam, l.x, l.y, l.r, l.color, 1, 1);
    for (const l of this.cur.terrain.lights) this.lights.add(this.cam, l.x, l.y, l.r, l.color, 0.85, 1, 0.6);
    for (const l of this.fx.lights) this.lights.add(this.cam, l.x, l.y, l.r, l.color, 1 - l.life / l.max, 0, 1);
    this.lights.end(this.cam, this.cssW, this.cssH);
    this.skyDim.tint = mix(this.lights.ambient, 0xffffff, 0.45);
    this.skyDim.visible = this.lights.active && !this.lights.silhouette;
    this.lightApply.setLift(this.lights.lift);
    this.lightApply.enabled = this.lights.active && !this.debugOff.has("lights");

    this.cur.smoke?.(animDt, this.cam.x, this.cam.y);
    this.particles.update(animDt * moving);
    this.fx.update(dt);
    this.weather.update(wdt, this.cam.x, this.cam.y, ppt, this.cssW, this.cssH);
    this.cur.sky.update(this.cam, this.cssW, this.cssH, wdt);

    const fk = 1 - Math.exp(-dt * 9);
    this.fadeAmt += (this.fadeTarget - this.fadeAmt) * fk;
    if (Math.abs(this.fadeAmt - this.fadeTarget) < 0.01) this.fadeAmt = this.fadeTarget;
    if (this.fx.flashAmt > 0.01 && this.fadeAmt < 0.5) {
      this.fade.tint = this.fx.flashColor;
      this.fade.alpha = this.fx.flashAmt;
      this.fade.blendMode = "add";
    } else {
      this.fade.tint = 0x000000;
      this.fade.alpha = this.fadeAmt;
      this.fade.blendMode = "normal";
    }
    this.fade.visible = this.fade.alpha > 0.005;
    if (this.post) {
      const u = this.post.u;
      u.uTime = this.time;
      u.uPixel = Math.max(2, Math.round((this.cssH * this.dpr) / 180));
    }
    this.r.render(this.stage);
  }

  private framePowers(cur: AreaScene, state: SimState, pp: { x: number; y: number }, h: number, dt: number): void {
    const g = this.entities.get(state.player.entity);
    cur.powers!.frame(state, {
      hero: g?.e && g.root.visible ? { x: pp.x, y: pp.y, h, tall: Math.max(h, (g.visual?.tiles ?? h) * (g.visual?.scale ?? 1) * this.entities.playerScale), up: g.turn > 0.5 ? -1 : 1, facing: g.e.facing, sprite: g.sprite, body: g.body } : null, passed: this.passed, time: this.worldTime + (this.time - this.worldTime) * 0.25, dt, view: this.lastView,
    }, this.fx, this.lights, this.cam);
    const changed = cur.live?.follow(state.power);
    if (changed?.length) this.regrow(cur, changed);
    const at = this.worldToScreen(pp.x, pp.y - (cur.area.view === "side" ? h / 2 : 0.5));
    this.power?.set(this.mood, at.x / this.cssW, at.y / this.cssH, this.cssW / Math.max(1, this.cssH), reducedMotion());
  }

  private rebuildGround(cur: AreaScene): void {
    const old = cur.terrain, ctx: SceneCtx = { ...cur.ctx, area: { ...cur.ctx.area, tiles: cur.live!.tiles } };
    const swap = (from: Container, to: Container) => {
      this.worldRoot.addChildAt(to, this.worldRoot.getChildIndex(from));
      cur.containers[cur.containers.indexOf(from)] = to;
      const mark = from.getChildByLabel(SCAR_MARK);
      if (mark) to.addChild(mark);
    };
    if (cur.area.view === "side") {
      const a = old as ReturnType<typeof buildSideTerrain>, b = buildSideTerrain(ctx);
      swap(a.back, b.back), swap(a.main, b.main), swap(a.front, b.front);
      cur.terrain = b;
    } else {
      const a = old as ReturnType<typeof buildTopTerrain>, b = buildTopTerrain(ctx);
      swap(a.ground, b.ground);
      for (const s of b.sorted) this.entities.layer.addChild(s);
      cur.cover = { fader: new CoverFader([...b.cover, ...(cur.decor.cover ?? [])]), wall: (box) => b.wallCover(box) };
      cur.terrain = b;
    }
    old.destroy();
    for (const [x, y] of this.broken) cur.terrain.breakAt(x, y);
  }

  private regrow(cur: AreaScene, changed: readonly CellChange[]): void {
    const field = (cur.terrain as Partial<{ field: CellField }>).field;
    if (field) for (const c of changed) field.setCell(c.x, c.y, { tile: c.tile });
    else this.rebuildGround(cur);
  }

  resize(cssWidth: number, cssHeight: number, devicePixelRatio: number): void {
    this.cssW = Math.max(1, Math.round(cssWidth));
    this.cssH = Math.max(1, Math.round(cssHeight));
    const dprChanged = this.dpr !== Math.min(MAX_DPR, devicePixelRatio || 1);
    this.dpr = Math.min(MAX_DPR, devicePixelRatio || 1);
    if (!this.r || this.destroyed || this.lost) return;
    if (dprChanged && this.cur) this.configurePost(this.cur.ctx);
    this.r.resize(this.cssW, this.cssH, this.dpr);
    this.cam.resize(this.cssW, this.cssH);
    this.lights?.resize(this.cssW, this.cssH);
    this.fade.width = this.cssW;
    this.fade.height = this.cssH;
    this.scene.filterArea = new Rectangle(0, 0, this.cssW, this.cssH);
    this.litRoot.filterArea = new Rectangle(0, 0, this.cssW, this.cssH);
    this.skyDim.width = this.cssW;
    this.skyDim.height = this.cssH;
  }

  private coverSubjects: CoverBox[] = [];

  private updateCover(state: SimState, dt: number): void {
    const c = this.cur?.cover;
    if (!c) return this.entities.setGhostCover(null);
    const on = !this.debugOff.has("cover");
    this.cur!.decor.coverManaged = on;
    const subjects = this.entities.coverSubjects(state.guide?.target?.entity, this.coverSubjects);
    c.fader.update(dt, subjects, on);
    if (!on || !subjects.length) return this.entities.setGhostCover(on ? { wall: 0, faded: 0, under: 0 } : null);
    const wall = c.wall(subjects[0]!);
    const look = this.cur!.ctx.look;
    const under = luma(wall > c.fader.playerCover ? look.wallTop : look.foliage) * this.lights.preset.level;
    this.entities.setGhostCover({ wall, faded: c.fader.playerCover, under });
  }

  drawnTop(entity: number): number | null {
    return this.entities?.drawnTop(entity) ?? null;
  }

  screenToWorld(sx: number, sy: number): { x: number; y: number } {
    return { x: this.cam.left + sx / this.cam.ppt, y: this.cam.top + sy / this.cam.ppt };
  }

  worldToScreen(wx: number, wy: number): { x: number; y: number } {
    return { x: (wx - this.cam.left) * this.cam.ppt, y: (wy - this.cam.top) * this.cam.ppt };
  }

  async capture(maxWidth = 1280): Promise<Blob> {
    if (!this.destroyed && !this.lost) this.r.render(this.stage);
    const src = this.r.canvas as HTMLCanvasElement;
    const scale = Math.min(1, maxWidth / src.width);
    const out = document.createElement("canvas");
    out.width = Math.round(src.width * scale);
    out.height = Math.round(src.height * scale);
    const g = out.getContext("2d")!;
    g.imageSmoothingQuality = "high";
    g.drawImage(src, 0, 0, out.width, out.height);
    return new Promise((resolve, reject) => out.toBlob((b) => (b ? resolve(b) : reject(new Error("capture failed"))), "image/png"));
  }

  get stats(): { particles: number; area: string; ppt: number; open?: OpenScene["stats"] } {
    return { particles: this.particles.count, area: this.cur?.area.id ?? "", ppt: this.cam.ppt, open: this.cur?.open?.stats };
  }

  debugOff = new Set<string>();

  setTreatment(id: string): void {
    this.treatment = id;
    if (this.cur) {
      this.configurePost(this.cur.ctx);
      this.telegraphs.setAccent(treatmentAccent(this.cur.ctx.palette, id));
    }
  }

  destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    if (this.onLost) this.canvas?.removeEventListener("webglcontextlost", this.onLost);
    if (this.onRestored) this.canvas?.removeEventListener("webglcontextrestored", this.onRestored);
    try {
      this.teardownArea();
      this.entities?.destroy();
      this.particles?.destroy();
      this.fx?.destroy();
      this.weather?.destroy();
      this.lights?.destroy();
      this.lib?.destroy();
    } finally {
      this.r?.destroy({ removeView: false });
    }
    void this.world;
    void this.assets;
  }
}
