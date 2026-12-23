/**
 * The game loop behind <GamePlayer>, kept free of React so it can be driven
 * and tested on its own:
 *
 *   input.read() -> sim.step() (fixed 60 Hz) -> renderer.frame() + audio.handle() + hud store
 *
 * Wires `createInput`, `createAudio` and the HUD store exactly as
 * contracts.ts describes, pauses when asked or when the tab is hidden, swaps
 * areas on `area` events and cleans everything up on destroy.
 */
import type { BuiltWorld, CameraMode, ControlsSummary, GameSpec, ResolvedAssets, ResolvedControls, Sim, SimEvent, SimState } from "@gen/spec";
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
import { SlowFrameWatch, initialRenderer, loadRendererPref, resolveBuildWorld, resolveCreateSim, saveRendererPref, type RendererKind } from "./deps";
import { createFallbackInput } from "./fallbackInput";
import { runShots } from "./shots";
import { createSaves, type GameSaves } from "./saves";
import { runAfterRestart, seedOfRun } from "./runs";
import { browserSaysNo, createCollector, resolveCreateRecorder, setTelemetryPref, telemetryAllowed, type Collector } from "../telemetry";

export type PlayerStatus = "loading" | "ready" | "nowebgl" | "error" | "lost";

export interface PlayerCallbacks {
  onStatus(status: PlayerStatus, message?: string): void;
  /** The HUD kit is ready (or gone, with null). */
  onHud(kit: { store: HudStoreImpl; input: InputSource } | null): void;
  onPaused(paused: boolean): void;
  /**
   * The renderer changed: "slow" when the first frames of 3D were too slow and the shell
   * fell back to 2D, "failed" when 3D could not start, "choice" when the player picked it.
   */
  onRenderer?(kind: RendererKind, reason: "slow" | "failed" | "choice"): void;
}

export class PlayerController {
  private renderer: Renderer | null = null;
  private sim: Sim | null = null;
  private world: BuiltWorld | null = null;
  private input: InputSource | null = null;
  private audio: AudioEngine | null = null;
  private store: HudStoreImpl | null = null;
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
  /** #220: the run being played (0 first); its world and sim seed is seedOfRun(spec, run, seed). */
  private run = 0;
  /** Host size and the canvas offset inside it, in CSS pixels; refreshed on resize. */
  private box = { w: 0, h: 0, ox: 0, oy: 0 };

  private canvas: HTMLCanvasElement;
  /** Open world: the browser save slot (null for games that do not save). */
  saves: GameSaves | null = null;
  /** Which renderer draws now. */
  kind: RendererKind = "2d";
  /** The first frames of an automatically chosen 3D open world, for the fallback to 2D. */
  private watch: SlowFrameWatch | null = null;
  /** A renderer switch is loading: the sim waits and nothing draws. */
  private switching = false;
  private unwatchContext: (() => void) | null = null;
  /** The first renderer is mounted. */
  private ready = false;
  /** The area the renderer was last told to show. */
  private areaShown = "";
  /** Play telemetry (telemetry/collector.ts): null when off, which is all the frame loop checks. */
  private tel: Collector | null = null;
  /** The pause menu's telemetry row; null when the host sends no telemetry (or in verification). */
  telemetry: TelemetryChoice | null = null;

  constructor(private host: HTMLElement, private props: GamePlayerProps, private cb: PlayerCallbacks) {
    this.seed = props.seed ?? props.spec.meta.seed;
    this.cameraMode = initialCamera(props.spec, loadCameraPref(props.spec, props.gameId));
    this.canvas = this.newCanvas();
  }

  /** F1: the camera mode of a 3D open world (player/camera.ts). */
  private cameraMode: CameraMode;

  /** F1: the camera choice for the pause menu and the cycle key. */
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

  /** True when the renderer in use has a camera choice (a 3D open world). */
  get hasCamera(): boolean {
    return !!this.spec.open && typeof this.renderer?.setCamera === "function";
  }

  /** Tell the renderer and the control labels which camera is in use. */
  private applyCamera(): void {
    const r = this.renderer;
    const on = !!this.spec.open && typeof r?.setCamera === "function";
    if (on) r!.setCamera!(this.cameraMode);
    setLookLabels(on && this.cameraMode !== "overhead");
  }

  private cycleCamera = (): void => {
    if (this.hasCamera) this.camera.set(nextCamera(this.cameraMode));
  };

  /**
   * Every renderer gets its own canvas: destroying a Pixi or three renderer loses its WebGL
   * context for good, so reusing one canvas (React StrictMode remounts, a switch between 3D
   * and 2D) would draw nothing.
   */
  private newCanvas(): HTMLCanvasElement {
    const c = document.createElement("canvas");
    c.style.cssText = "position:absolute;inset:0;width:100%;height:100%;display:block";
    this.host.insertBefore(c, this.host.firstChild);
    return c;
  }

  /** Create and start a renderer of a kind on a fresh canvas, showing the area the sim is in. */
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
      if (areaId && areaId !== world.startArea && world.areas[areaId]) await renderer.setArea(world.areas[areaId]!);
    } catch (e) {
      renderer.destroy();
      if (canvas !== prev) canvas.remove();
      throw e;
    }
    // The previous renderer (if any) is already gone; its canvas goes too.
    if (canvas !== prev) prev.remove();
    this.canvas = canvas;
    return renderer;
  }

  /** The 3D or 2D choice for the pause menu (open worlds only). */
  readonly graphics: GraphicsChoice = {
    current: () => this.kind,
    set: (kind) => {
      saveRendererPref(kind);
      this.watch = null;
      void this.switchTo(kind, "choice");
    },
  };

  /**
   * Swap renderers mid-game. The sim, input, audio and HUD stay; only the canvas and the
   * renderer change, so the game state is untouched. A 3D renderer that fails to start
   * leaves the game in 2D.
   */
  async switchTo(kind: RendererKind, reason: "slow" | "failed" | "choice"): Promise<void> {
    // Only once the first renderer is up (start() owns the first mount), and never two at once.
    if (this.switching || this.destroyed || !this.ready || (kind === this.kind && this.renderer)) return;
    this.switching = true;
    const old = this.renderer;
    this.renderer = null;
    // The old renderer's context is released on purpose: not a "graphics device was reset".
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
    // "3d" is only valid with the top view; open worlds are 3D on capable devices (player/deps.ts),
    // unless the host forces one or the player chose 2D in the pause menu.
    const first = initialRenderer(spec, this.props.renderer, this.props.renderer && this.props.renderer !== "auto" ? null : loadRendererPref());
    let renderer: Renderer;
    try {
      renderer = await this.mount(first.kind);
      this.kind = first.kind;
    } catch (e) {
      if (this.destroyed) return;
      // An open world that cannot start 3D plays in 2D instead.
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
      // Verification mode: no audio, no input, no HUD; capture and hand back.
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
    this.store = new HudStoreImpl(this.sim.state);
    this.watchPage();
    this.startTelemetry();
    this.cb.onHud({ store: this.store, input: this.input });
    this.cb.onStatus("ready");
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.frame);
  }

  /** The game's and the player's controls (player/controls.ts); null before the input exists. */
  private playerControls: PlayerControls | null = null;
  /** The bindings this player last put in force for the labels, to take them back on destroy. */
  private bindingsShown: ResolvedControls | null = null;

  /**
   * The controls of this game on this device, and the bindings in force applied to the
   * input and the labels before the first frame. The input is created once per run;
   * a renderer switch or a restart keeps it and its bindings.
   */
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
    // The keyboard-only fallback input keeps its fixed keys, so its labels stay the defaults.
    if (!isGameInput(input)) return;
    input.setBindings(resolved);
    setBindingsInForce(resolved);
    this.bindingsShown = resolved;
  }

  /** The controls choice for the HUD (`HudProps.controls`), once the input exists. */
  get controls(): ControlsChoice | undefined {
    return isGameInput(this.input) ? this.playerControls?.choice : undefined;
  }

  /** Which actions the game and this player rebound, without key names (play tracking). Null before the input exists. */
  controlsSummary(): ControlsSummary | null {
    return this.playerControls?.summary() ?? null;
  }

  /** Live sim state, for tests and debugging tools. */
  get state(): SimState | null {
    return this.sim?.state ?? null;
  }

  private started = false;

  private frame = (now: number): void => {
    if (this.destroyed) return;
    this.raf = requestAnimationFrame(this.frame);
    // While a renderer switch loads, the game waits.
    if (this.switching || !this.renderer) return;
    const sim = this.sim!, renderer = this.renderer, input = this.input!;
    const gap = now - this.last;
    const dt = Math.min(0.25, Math.max(0, gap / 1000));
    this.last = now;
    // The first frames of an automatic 3D choice decide whether this device plays in 2D instead.
    if (this.watch && !this.paused && !this.hidden && this.watch.add(gap)) {
      this.watch = null;
      // The switch drops the renderer now; this frame is skipped and the sim waits for the 2D one.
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
      if (e.t === "area") {
        const area = this.world!.areas[e.to];
        if (area) void renderer.setArea(area);
      } else if (e.t === "end" && !this.ended) {
        this.ended = true;
        this.props.onEnd?.(e.result, sim.state);
      }
    }
    // An area change without its event (a save loaded, a test or verification injection) still shows.
    const shown = sim.state.areaId;
    if (shown && shown !== this.areaShown) {
      const area = this.world!.areas[shown];
      if (area && this.areaShown && !events.some((e) => e.t === "area")) void renderer.setArea(area);
      this.areaShown = shown;
    }
    if (!this.started && sim.state.mode !== "title") {
      this.started = true;
      this.props.onStart?.();
    }
    this.saves?.handle(events);
    this.audio!.handle(events, sim.state);
    this.store!.publish(sim.state, events, false);
    renderer.frame(sim.state, events, alpha, this.paused || this.hidden ? 0 : dt);
  };

  /** The player's last landed hit (performance.now ms), for the crosshair's hit marker. */
  private lastHit = { at: Number.NEGATIVE_INFINITY, kill: false };

  /** F1: what the crosshair overlay draws now (polled by `ui/camera/Crosshair.tsx` each frame). */
  crosshair = (): CrosshairStatus => {
    const input = this.input;
    const mode = this.hasCamera ? this.renderer?.view?.().mode : undefined;
    const play = !!input && !this.paused && !this.ended && (!isGameInput(input) || input.mode === "game");
    const show = play && !!mode && mode !== "overhead" && !this.sim?.state.open?.vehicle;
    const hint = show && !!input && input.kind === "keyboard" && isGameInput(input) && !input.lookLocked;
    return { show, hint, hitAge: (performance.now() - this.lastHit.at) / 1000, kill: this.lastHit.kill };
  };

  /** Player's screen position, for mouse aiming. */
  private aimFrom(state: SimState): { x: number; y: number } | undefined {
    const pe = state.entities.find((e) => e.id === state.player.entity);
    return pe ? this.renderer!.worldToScreen(pe.x, pe.y - (this.spec.meta.view === "side" ? 0.75 : 0.5)) : undefined;
  }

  setPaused(p: boolean): void {
    if (this.paused === p) return;
    this.paused = p;
    this.clock.reset();
    this.audio?.setPaused(p || this.hidden);
    this.audio?.ui("pause");
    if (this.sim && this.store) this.store.publish(this.sim.state, [], true);
    this.cb.onPaused(p);
  }

  togglePause = (): void => this.setPaused(!this.paused);

  restart = (): void => {
    const createSim = resolveCreateSim();
    if (!createSim || !this.world || !this.renderer) return;
    // Before the new sim: the recorder closes the run it was watching.
    this.tel?.signal({ t: "restart" });
    // #220: after a fall in a game with run worlds, the next run is played in the next proven world.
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
        // A world that cannot be built: the run is played again in the world it had.
      }
    }
    const world = this.world;
    this.sim = createSim({ spec: this.spec, world, seed: seedOfRun(this.spec, this.run, this.seed), balance: this.props.balance });
    this.ended = false;
    this.clock.reset();
    if (fresh) void this.remount();
    else {
      const start = world.areas[this.sim.state.areaId || world.startArea];
      if (start) void this.renderer.setArea(start);
    }
    this.store?.publish(this.sim.state, [], true);
    this.setPaused(false);
  };

  /** #220: the renderer of the kind in use built again on the new run's world (a renderer draws one world). */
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

  /** A save was loaded into the sim (Continue): show its area and state. */
  private loaded = (): void => {
    const sim = this.sim;
    if (!sim || !this.world || !this.renderer) return;
    this.ended = false;
    this.clock.reset();
    const area = this.world.areas[sim.state.areaId || this.world.startArea];
    if (area) void this.renderer.setArea(area);
    this.store?.publish(sim.state, [], true);
  };

  /** The built world, for the HUD's minimap and map (open worlds). */
  get builtWorld(): BuiltWorld | null {
    return this.world;
  }

  /** The camera heading, for the HUD's minimap (F1: and its tilt and mode, for the crosshair). */
  view = (): { yaw: number; pitch?: number; mode?: CameraMode } => this.renderer?.view?.() ?? { yaw: 0 };

  setVolume = (music: number, sfx: number): void => this.audio?.setVolume(music, sfx);

  /**
   * World point to HUD coordinates (`HudProps.project`) through whichever renderer is
   * active, with visibility judged against the HUD's bounds.
   */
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

  /** The drawn top of an entity through the active renderer (`HudProps.drawnTop`), null when it does not say. */
  drawnTop = (entity: number): number | null => this.renderer?.drawnTop?.(entity) ?? null;

  private applySize = (): void => {
    const r = this.host.getBoundingClientRect();
    const c = this.canvas.getBoundingClientRect();
    // The HUD root fills the host; the renderer works in canvas pixels.
    this.box = { w: r.width, h: r.height, ox: c.left - r.left, oy: c.top - r.top };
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

  /** Pixi restores a lost context by itself; show a notice meanwhile instead of a frozen frame. */
  private bindContext(): void {
    this.unwatchContext?.();
    const canvas = this.canvas;
    const lost = () => this.cb.onStatus("lost");
    const restored = () => this.cb.onStatus("ready");
    canvas.addEventListener("webglcontextlost", lost);
    canvas.addEventListener("webglcontextrestored", restored);
    this.unwatchContext = () => {
      canvas.removeEventListener("webglcontextlost", lost);
      canvas.removeEventListener("webglcontextrestored", restored);
    };
  }

  /** UI sounds from the HUD. */
  sound = (name: string): void => this.audio?.ui(name);

  /** The HUD opened "What now?" (`HudProps.onHelp`). */
  help = (): void => this.tel?.signal({ t: "help" });

  /**
   * Play telemetry: only on the normal path (never with `onShots`) and only when the host gave
   * an endpoint. The pause menu's row gets a choice whenever the host asked for telemetry, so
   * a player who switched it off can switch it back on; the collector exists only while it is on.
   * Rebound actions come from the controls summary (action ids only, never key names): the
   * whole list of actions this player bound away from the game's own, at start and on each change.
   */
  private startTelemetry(): void {
    const t = this.props.telemetry;
    if (!t || this.props.onShots || !this.props.gameId) return;
    /** A switch-off this page remembers even when storage is blocked. */
    let offHere = false;
    this.telemetry = {
      enabled: () => !offHere && telemetryAllowed(),
      blocked: () => browserSaysNo(),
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
    const input = this.input;
    if (input) this.cleanups.push(input.onKindChange((inp) => this.tel?.signal({ t: "device", inp })));
    const unsub = this.playerControls?.choice.subscribe(() => this.tellRebound());
    if (unsub) this.cleanups.push(unsub);
  }

  /** Tell the collector which actions this player has rebound (nothing when none ever were). */
  private tellRebound(): void {
    const sum = this.controlsSummary();
    if (!sum || !this.tel) return;
    this.tel.signal({ t: "rebound", actions: [...new Set([...sum.player.keyboard, ...sum.player.gamepad])].sort() });
  }

  /** A collector with a fresh session id, or null when telemetry is not allowed. */
  private newCollector(): Collector | null {
    if (!this.world || !this.input || this.destroyed) return null;
    const tel = createCollector({
      spec: this.spec, world: this.world, props: this.props, createRecorder: resolveCreateRecorder(),
      inp: this.input.kind, r: this.kind, cam: this.hasCamera ? this.cameraMode : undefined,
    });
    // Bindings changed in an earlier visit are in force from the start.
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
    // Audio can only start from a user gesture.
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

/** Low quality on small or weak devices: fewer particles and no post-processing. */
function guessQuality(): "low" | "high" {
  if (typeof navigator === "undefined") return "high";
  const cores = navigator.hardwareConcurrency || 4;
  const mem = (navigator as { deviceMemory?: number }).deviceMemory ?? 8;
  const small = typeof window !== "undefined" && Math.min(window.innerWidth, window.innerHeight) < 500;
  return cores <= 2 || mem <= 2 || (small && cores <= 4) ? "low" : "high";
}
