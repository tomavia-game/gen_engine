import { loadClassOf, screenClassOf, type BuiltWorld, type CameraMode, type ControlsSummary, type FaultWord, type GameSpec, type ResolvedAssets, type ResolvedControls, type ScreenClass, type Sim, type SimEvent, type SimState } from "@gen/spec";
import type { AudioEngine, CameraChoice, ControlsChoice, GamePlayerProps, GraphicsChoice, InputSource, Renderer, TelemetryChoice } from "../contracts";
import { createRenderer2D } from "../render2d";
import { createRenderer3D } from "../render3d";
import { createInput, readFrame } from "../input";
import { isGameInput } from "../input/dom";
import type { CrosshairStatus } from "../ui/camera/Crosshair";
import { setLookLabels } from "../input/openBindings";
import { bindingsInForce, setBindingsInForce } from "../input/inForce";
import { PlayerControls } from "./controls";
import { cameraModes, initialCamera, loadCameraPref, nextCamera, saveCameraPref } from "./camera";
import { createAudio } from "../audio";
import { FixedStep } from "./loop";
import { HudStoreImpl } from "./hudStore";
import { RouteVeil } from "../ui/veil";
import { SlowFrameWatch, initialRenderer, loadRendererPref, resolveBuildWorld, resolveCreateSim, saveRendererPref, type RendererKind } from "./deps";
import { createFallbackInput } from "./fallbackInput";
import { runShots } from "./shots";
import { createSaves, type GameSaves } from "./saves";
import { runAfterRestart, seedOfRun } from "./runs";
import { feelCue } from "../feel";
import { browserAskedFirst, createCollector, gameVersion, resolveCreateRecorder, setTelemetryPref, telemetryAllowed, whyNotAllowed, type Collector } from "../telemetry";

export type PlayerStatus = "loading" | "ready" | "nowebgl" | "error" | "lost";

export interface PlayerCallbacks {
  onStatus(status: PlayerStatus, message?: string): void;
  onHud(kit: { store: HudStoreImpl; input: InputSource } | null): void;
  onPaused(paused: boolean): void;
  onRenderer?(kind: RendererKind, reason: "slow" | "failed" | "choice"): void;
}

export class PlayerController {
  private renderer: Renderer | null = null;
  private sim: Sim | null = null;
  private world: BuiltWorld | null = null;
  private input: InputSource | null = null;
  private audio: AudioEngine | null = null;
  private store: HudStoreImpl | null = null;
  private readonly veil: RouteVeil;
  private clock = new FixedStep();
  private raf = 0;
  private last = 0;
  private paused = false;
  private hidden = false;
  private destroyed = false;
  private ended = false;
  private frameEvents: SimEvent[] = [];
  private cleanups: (() => void)[] = [];
  private seed: number;
  private run = 0;
  private box = { w: 0, h: 0, ox: 0, oy: 0 };

  private canvas: HTMLCanvasElement;
  saves: GameSaves | null = null;
  kind: RendererKind = "2d";
  private watch: SlowFrameWatch | null = null;
  private switching = false;
  private unwatchContext: (() => void) | null = null;
  private ready = false;
  private areaShown = "";
  private tel: Collector | null = null;
  private startedAt = 0;
  private loadSeconds: number | undefined;
  private screen: ScreenClass | null = null;
  private startFault: FaultWord | null = null;
  telemetry: TelemetryChoice | null = null;

  constructor(private host: HTMLElement, private props: GamePlayerProps, private cb: PlayerCallbacks) {
    this.seed = props.seed ?? props.spec.meta.seed;
    this.veil = new RouteVeil(props.spec);
    this.cameraMode = initialCamera(props.spec, loadCameraPref(props.spec, props.gameId));
    this.canvas = this.newCanvas();
  }

  private cameraMode: CameraMode;

  readonly camera: CameraChoice = {
    current: () => this.cameraMode,
    modes: () => cameraModes(),
    set: (mode) => {
      this.cameraMode = mode;
      saveCameraPref(mode, this.spec, this.props.gameId);
      this.applyCamera();
      this.tel?.signal({ t: "device", cam: mode });
    },
  };

  get hasCamera(): boolean {
    return !!this.spec.open && typeof this.renderer?.setCamera === "function";
  }

  private applyCamera(): void {
    const r = this.renderer;
    const on = !!this.spec.open && typeof r?.setCamera === "function";
    if (on) r!.setCamera!(this.cameraMode);
    setLookLabels(on && this.cameraMode !== "overhead");
  }

  private cycleCamera = (): void => {
    if (this.hasCamera) this.camera.set(nextCamera(this.cameraMode));
  };

  private newCanvas(): HTMLCanvasElement {
    const c = document.createElement("canvas");
    c.style.cssText = "position:absolute;inset:0;width:100%;height:100%;display:block";
    this.host.insertBefore(c, this.host.firstChild);
    return c;
  }

  private async mount(kind: RendererKind): Promise<Renderer> {
    const { spec, assets } = this.props;
    const world = this.world!;
    const prev = this.canvas;
    const canvas = prev.dataset.used ? this.newCanvas() : prev;
    canvas.dataset.used = "1";
    const renderer = kind === "3d" ? createRenderer3D() : createRenderer2D();
    try {
      await renderer.init({ canvas, spec, world, assets, quality: this.props.quality ?? guessQuality() });
      const areaId = this.sim?.state.areaId;
      const here = areaId ? this.sim!.world.areas[areaId] : undefined;
      if (here && here !== world.areas[world.startArea]) await renderer.setArea(here);
    } catch (e) {
      renderer.destroy();
      if (canvas !== prev) canvas.remove();
      throw e;
    }
    if (canvas !== prev) prev.remove();
    this.canvas = canvas;
    return renderer;
  }

  readonly graphics: GraphicsChoice = {
    current: () => this.kind,
    set: (kind) => {
      saveRendererPref(kind);
      this.watch = null;
      void this.switchTo(kind, "choice");
    },
  };

  async switchTo(kind: RendererKind, reason: "slow" | "failed" | "choice"): Promise<void> {
    if (this.switching || this.destroyed || !this.ready || (kind === this.kind && this.renderer)) return;
    this.switching = true;
    const old = this.renderer;
    this.renderer = null;
    this.unwatchContext?.();
    this.unwatchContext = null;
    old?.destroy();
    let next: Renderer | null = null;
    let got = kind;
    try {
      next = await this.mount(kind);
    } catch {
      if (kind === "3d") {
        got = "2d";
        reason = "failed";
        this.fault("renderer_failed");
        try {
          next = await this.mount("2d");
        } catch {
          next = null;
        }
      }
    }
    if (this.destroyed) {
      next?.destroy();
      return;
    }
    this.switching = false;
    if (!next) {
      this.cb.onStatus("error", "The game could not draw on this device.");
      return;
    }
    this.renderer = next;
    this.kind = got;
    this.applyCamera();
    this.bindContext();
    this.applySize();
    this.clock.reset();
    this.last = performance.now();
    this.tel?.signal({ t: "device", r: got, cam: got === "3d" && this.spec.open ? this.cameraMode : undefined });
    this.cb.onRenderer?.(got, reason);
  }

  get spec(): GameSpec {
    return this.props.spec;
  }

  get assets(): ResolvedAssets {
    return this.props.assets;
  }

  async start(): Promise<void> {
    this.startedAt = performance.now();
    const { spec, assets, balance, onShots } = this.props;
    const buildWorld = resolveBuildWorld();
    const createSim = resolveCreateSim();
    if (!buildWorld || !createSim) {
      this.cb.onStatus("error", "The game engine is not available in this build.");
      return;
    }
    let world: BuiltWorld;
    try {
      world = buildWorld(spec, this.seed);
      this.world = world;
      this.sim = createSim({ spec, world, seed: this.seed, balance });
      this.saves = createSaves({ spec, seed: this.seed, gameId: this.props.gameId, version: this.props.version, sim: () => this.sim, loaded: this.loaded });
    } catch (e) {
      this.cb.onStatus("error", `This game could not be built: ${(e as Error).message}`);
      return;
    }
    const first = initialRenderer(spec, this.props.renderer, this.props.renderer && this.props.renderer !== "auto" ? null : loadRendererPref());
    let renderer: Renderer;
    try {
      renderer = await this.mount(first.kind);
      this.kind = first.kind;
    } catch (e) {
      if (this.destroyed) return;
      let fallback: Renderer | null = null;
      if (spec.open && first.kind === "3d") {
        try {
          fallback = await this.mount("2d");
        } catch {
          fallback = null;
        }
      }
      if (!fallback) {
        const msg = (e as Error).message || "";
        this.cb.onStatus(/webgl|context/i.test(msg) ? "nowebgl" : "error", msg);
        return;
      }
      renderer = fallback;
      this.kind = "2d";
      this.startFault = "renderer_failed";
      this.cb.onRenderer?.("2d", "failed");
    }
    this.renderer = renderer;
    if (this.destroyed) return renderer.destroy();
    this.ready = true;
    this.applyCamera();
    if (first.watch && this.kind === "3d" && !onShots) this.watch = new SlowFrameWatch();
    this.observeSize();
    this.bindContext();

    if (onShots) {
      this.cb.onStatus("ready");
      const shots = await runShots({ sim: this.sim, world, renderer });
      if (!this.destroyed) onShots(shots);
      return;
    }

    try {
      this.input = createInput({ target: this.host, view: spec.meta.view, twinStick: spec.player.aim === "twin_stick" });
    } catch {
      this.input = createFallbackInput(this.host);
    }
    this.setupControls();
    this.audio = createAudio(spec);
    this.store = new HudStoreImpl(this.veil.view(this.sim.state), undefined, this.veil.ask);
    this.watchPage();
    this.startTelemetry();
    this.cb.onHud({ store: this.store, input: this.input });
    this.cb.onStatus("ready");
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.frame);
  }

  private playerControls: PlayerControls | null = null;
  private bindingsShown: ResolvedControls | null = null;

  private setupControls(): void {
    const input = this.input;
    const save = this.props.onSaveControls;
    this.playerControls = new PlayerControls({
      spec: this.spec,
      gameId: this.props.gameId,
      apply: (resolved) => this.applyBindings(resolved),
      capture: (device, fn) => (isGameInput(this.input) ? this.input.capture(device, fn) : () => {}),
      onSaveControls: save ? (c) => save(c) : undefined,
    });
    if (isGameInput(input)) this.playerControls.apply();
  }

  private applyBindings(resolved: ResolvedControls): void {
    const input = this.input;
    if (!isGameInput(input)) return;
    input.setBindings(resolved);
    setBindingsInForce(resolved);
    this.bindingsShown = resolved;
  }

  get controls(): ControlsChoice | undefined {
    return isGameInput(this.input) ? this.playerControls?.choice : undefined;
  }

  controlsSummary(): ControlsSummary | null {
    return this.playerControls?.summary() ?? null;
  }

  get state(): SimState | null {
    return this.sim?.state ?? null;
  }

  private started = false;

  private frame = (now: number): void => {
    if (this.destroyed) return;
    this.raf = requestAnimationFrame(this.frame);
    if (this.switching || !this.renderer) return;
    const sim = this.sim!, renderer = this.renderer, input = this.input!;
    const gap = now - this.last;
    const dt = Math.min(0.25, Math.max(0, gap / 1000));
    this.last = now;
    if (this.watch && !this.paused && !this.hidden && this.watch.add(gap)) {
      this.watch = null;
      this.fault("renderer_fallback");
      void this.switchTo("2d", "slow");
      return;
    }
    if (input.consumePause()) this.setPaused(!this.paused);
    const events = this.frameEvents;
    events.length = 0;
    let alpha = 1;
    if (!this.paused && !this.hidden) {
      const step = this.clock.advance(dt);
      const tel = this.tel;
      for (let i = 0; i < step.steps; i++) {
        const f = readFrame(input, {
          renderer, state: sim.state, spec: this.spec, aimFrom: this.aimFrom(sim.state),
          onCycleCamera: this.cycleCamera, viewSize: { w: this.box.w, h: this.box.h },
        });
        sim.step(f);
        if (tel) tel.input(f);
        for (const e of sim.drainEvents()) events.push(e);
      }
      alpha = step.alpha;
      if (tel) tel.frame(sim.state, events, gap);
    }
    for (const e of events) {
      if (e.t === "hit" && e.source === sim.state.player.entity) this.lastHit = { at: now, kill: e.killed };
      if (e.t === "area" || e.t === "scar") {
        const area = sim.world.areas[e.t === "area" ? e.to : sim.state.areaId];
        if (area) void renderer.setArea(area);
      } else if (e.t === "end" && !this.ended) {
        this.ended = true;
        this.props.onEnd?.(e.result, sim.state);
      }
    }
    const shown = sim.state.areaId;
    if (shown && shown !== this.areaShown) {
      const area = sim.world.areas[shown];
      if (area && this.areaShown && !events.some((e) => e.t === "area")) void renderer.setArea(area);
      this.areaShown = shown;
    }
    if (!this.started && sim.state.mode !== "title") {
      this.started = true;
      this.props.onStart?.();
    }
    this.saves?.handle(events);
    this.audio!.handle(events, sim.state);
    this.veil.step(sim.state, events);
    const seen = this.veil.view(sim.state);
    this.store!.publish(seen, this.veil.events(sim.state, events), false);
    renderer.frame(seen, events, alpha, this.paused || this.hidden ? 0 : dt);
    if (this.loadSeconds === undefined) this.tellLoaded();
  };

  private lastHit = { at: Number.NEGATIVE_INFINITY, kill: false };

  crosshair = (): CrosshairStatus => {
    const input = this.input;
    const mode = this.hasCamera ? this.renderer?.view?.().mode : undefined;
    const play = !!input && !this.paused && !this.ended && (!isGameInput(input) || input.mode === "game");
    const show = play && !!mode && mode !== "overhead" && !this.sim?.state.open?.vehicle;
    const hint = show && !!input && input.kind === "keyboard" && isGameInput(input) && !input.lookLocked;
    const state = show ? this.sim?.state : undefined;
    return {
      show,
      hint,
      hitAge: (performance.now() - this.lastHit.at) / 1000,
      kill: this.lastHit.kill,
      feel: state ? feelCue(this.spec, state) : null,
      reload: state?.open?.arsenal?.reload,
    };
  };

  private aimFrom(state: SimState): { x: number; y: number } | undefined {
    const pe = state.entities.find((e) => e.id === state.player.entity);
    return pe ? this.renderer!.worldToScreen(pe.x, pe.y - (this.spec.meta.view === "side" ? 0.75 : 0.5)) : undefined;
  }

  setPaused(p: boolean): void {
    if (this.paused === p) return;
    this.paused = p;
    this.tel?.signal({ t: "paused", on: p });
    this.clock.reset();
    this.audio?.setPaused(p || this.hidden);
    this.audio?.ui("pause");
    if (this.sim && this.store) this.store.publish(this.veil.view(this.sim.state), [], true);
    this.cb.onPaused(p);
  }

  togglePause = (): void => this.setPaused(!this.paused);

  restart = (): void => {
    const createSim = resolveCreateSim();
    if (!createSim || !this.world || !this.renderer) return;
    this.tel?.signal({ t: "restart" });
    const run = runAfterRestart(this.spec, this.run, this.sim?.state.mode ?? "");
    let fresh = false;
    if (run !== this.run) {
      const buildWorld = resolveBuildWorld();
      try {
        if (buildWorld) {
          this.world = buildWorld(this.spec, seedOfRun(this.spec, run, this.seed));
          this.run = run;
          fresh = true;
        }
      } catch {
      }
    }
    const world = this.world;
    this.sim = createSim({ spec: this.spec, world, seed: seedOfRun(this.spec, this.run, this.seed), balance: this.props.balance });
    this.ended = false;
    this.clock.reset();
    if (fresh) void this.remount();
    else {
      const start = this.sim.world.areas[this.sim.state.areaId || world.startArea];
      if (start) void this.renderer.setArea(start);
    }
    this.store?.publish(this.veil.view(this.sim.state), [], true);
    this.setPaused(false);
  };

  private async remount(): Promise<void> {
    if (this.switching || this.destroyed) return;
    this.switching = true;
    const old = this.renderer;
    this.renderer = null;
    this.unwatchContext?.();
    this.unwatchContext = null;
    old?.destroy();
    let next: Renderer | null = null;
    try {
      next = await this.mount(this.kind);
    } catch {
      next = null;
      if (this.kind === "3d") this.fault("renderer_failed");
    }
    this.switching = false;
    if (this.destroyed) {
      next?.destroy();
      return;
    }
    if (!next) {
      this.cb.onStatus("error", "The game could not draw on this device.");
      return;
    }
    this.renderer = next;
    this.areaShown = this.sim?.state.areaId ?? "";
    this.applyCamera();
    this.bindContext();
    this.applySize();
    this.clock.reset();
    this.last = performance.now();
  }

  private loaded = (): void => {
    const sim = this.sim;
    if (!sim || !this.world || !this.renderer) return;
    this.ended = false;
    this.clock.reset();
    const area = sim.world.areas[sim.state.areaId || this.world.startArea];
    if (area) void this.renderer.setArea(area);
    this.store?.publish(this.veil.view(sim.state), [], true);
  };

  get builtWorld(): BuiltWorld | null {
    return this.world;
  }

  view = (): { yaw: number; pitch?: number; mode?: CameraMode } => this.renderer?.view?.() ?? { yaw: 0 };

  setVolume = (music: number, sfx: number): void => this.audio?.setVolume(music, sfx);

  project = (wx: number, wy: number): { x: number; y: number; visible: boolean } => {
    const r = this.renderer;
    const { w, h, ox, oy } = this.box;
    if (!r || w <= 0 || h <= 0) return { x: 0, y: 0, visible: false };
    const p = r.worldToScreen(wx, wy);
    const x = p.x + ox;
    const y = p.y + oy;
    const ok = Number.isFinite(x) && Number.isFinite(y);
    return { x: ok ? x : 0, y: ok ? y : 0, visible: ok && x >= 0 && x <= w && y >= 0 && y <= h };
  };

  drawnTop = (entity: number): number | null => this.renderer?.drawnTop?.(entity) ?? null;

  private applySize = (): void => {
    const r = this.host.getBoundingClientRect();
    const c = this.canvas.getBoundingClientRect();
    this.box = { w: r.width, h: r.height, ox: c.left - r.left, oy: c.top - r.top };
    this.tellScreen();
    if (r.width > 0 && r.height > 0) this.renderer?.resize(r.width, r.height, window.devicePixelRatio || 1);
  };

  private observeSize(): void {
    const apply = this.applySize;
    apply();
    if (typeof ResizeObserver !== "undefined") {
      const ro = new ResizeObserver(apply);
      ro.observe(this.host);
      this.cleanups.push(() => ro.disconnect());
    } else {
      window.addEventListener("resize", apply);
      this.cleanups.push(() => window.removeEventListener("resize", apply));
    }
  }

  private bindContext(): void {
    this.unwatchContext?.();
    const canvas = this.canvas;
    const lost = () => {
      this.fault("webgl_lost");
      this.cb.onStatus("lost");
    };
    const restored = () => {
      this.fault("webgl_restored");
      this.cb.onStatus("ready");
    };
    canvas.addEventListener("webglcontextlost", lost);
    canvas.addEventListener("webglcontextrestored", restored);
    this.unwatchContext = () => {
      canvas.removeEventListener("webglcontextlost", lost);
      canvas.removeEventListener("webglcontextrestored", restored);
    };
  }

  sound = (name: string): void => this.audio?.ui(name);

  help = (): void => this.tel?.signal({ t: "help" });

  private fault(why: FaultWord): void {
    this.tel?.signal({ t: "fault", why });
  }

  private tellLoaded(): void {
    this.loadSeconds = (performance.now() - this.startedAt) / 1000;
    this.tel?.signal({ t: "device", load: loadClassOf(this.loadSeconds) });
  }

  private tellScreen(): void {
    const scr = this.box.w > 0 ? screenClassOf(this.box.w) : null;
    if (!scr || scr === this.screen) return;
    this.screen = scr;
    this.tel?.signal({ t: "device", scr });
  }

  private tellNotRecording(): void {
    const t = this.props.telemetry;
    if (!t) return;
    const why = whyNotAllowed() ?? (gameVersion(this.props.version) < 1 ? "draft" : undefined);
    t.onStatus?.({ state: "stopped", sent: 0, queued: 0, lost: 0, ...(why ? { why } : {}) });
  }

  private startTelemetry(): void {
    const t = this.props.telemetry;
    if (!t || this.props.onShots || !this.props.gameId) return;
    let offHere = false;
    this.telemetry = {
      enabled: () => !offHere && telemetryAllowed(),
      blocked: () => browserAskedFirst(),
      set: (on) => {
        setTelemetryPref(on);
        offHere = !on;
        if (!on) {
          this.tel?.stop();
          this.tel = null;
        } else if (!this.tel || !this.tel.active) {
          this.tel = this.newCollector();
        }
      },
    };
    this.tel = this.newCollector();
    if (this.startFault) this.fault(this.startFault);
    const input = this.input;
    if (input) this.cleanups.push(input.onKindChange((inp) => this.tel?.signal({ t: "device", inp })));
    const unsub = this.playerControls?.choice.subscribe(() => this.tellRebound());
    if (unsub) this.cleanups.push(unsub);
  }

  private tellRebound(): void {
    const sum = this.controlsSummary();
    if (!sum || !this.tel) return;
    this.tel.signal({ t: "rebound", actions: [...new Set([...sum.player.keyboard, ...sum.player.gamepad])].sort() });
  }

  private newCollector(): Collector | null {
    if (!this.world || !this.input || this.destroyed) return null;
    const tel = createCollector({
      spec: this.spec, world: this.world, props: this.props, createRecorder: resolveCreateRecorder(),
      inp: this.input.kind, r: this.kind, cam: this.hasCamera ? this.cameraMode : undefined,
      width: this.box.w, loadSeconds: this.loadSeconds,
    });
    if (!tel) this.tellNotRecording();
    if (tel && this.paused) tel.signal({ t: "paused", on: true });
    const sum = this.controlsSummary();
    const rebound = sum ? [...new Set([...sum.player.keyboard, ...sum.player.gamepad])].sort() : [];
    if (tel && rebound.length) tel.signal({ t: "rebound", actions: rebound });
    return tel;
  }

  private watchPage(): void {
    const vis = () => {
      this.hidden = document.visibilityState === "hidden";
      this.clock.reset();
      this.audio?.setPaused(this.hidden || this.paused);
    };
    const gesture = () => {
      void this.audio?.resume();
      window.removeEventListener("pointerdown", gesture);
      window.removeEventListener("keydown", gesture);
    };
    document.addEventListener("visibilitychange", vis);
    window.addEventListener("pointerdown", gesture);
    window.addEventListener("keydown", gesture);
    this.cleanups.push(() => {
      document.removeEventListener("visibilitychange", vis);
      window.removeEventListener("pointerdown", gesture);
      window.removeEventListener("keydown", gesture);
    });
  }

  destroy(): void {
    this.destroyed = true;
    cancelAnimationFrame(this.raf);
    this.tel?.destroy();
    this.tel = null;
    for (const c of this.cleanups) c();
    this.cleanups = [];
    this.unwatchContext?.();
    this.unwatchContext = null;
    this.cb.onHud(null);
    if (this.bindingsShown && bindingsInForce() === this.bindingsShown) setBindingsInForce(null);
    this.bindingsShown = null;
    this.playerControls = null;
    this.input?.destroy();
    this.audio?.destroy();
    this.renderer?.destroy();
    this.input = null;
    this.audio = null;
    this.renderer = null;
    this.sim = null;
    this.canvas.remove();
  }
}

function guessQuality(): "low" | "high" {
  if (typeof navigator === "undefined") return "high";
  const cores = navigator.hardwareConcurrency || 4;
  const mem = (navigator as { deviceMemory?: number }).deviceMemory ?? 8;
  const small = typeof window !== "undefined" && Math.min(window.innerWidth, window.innerHeight) < 500;
  return cores <= 2 || mem <= 2 || (small && cores <= 4) ? "low" : "high";
}
