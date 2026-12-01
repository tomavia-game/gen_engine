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
import type { BuiltWorld, GameSpec, ResolvedAssets, Sim, SimEvent, SimState } from "@gen/spec";
import type { AudioEngine, GamePlayerProps, InputSource, Renderer } from "../contracts";
import { createRenderer2D } from "../render2d";
import { createRenderer3D } from "../render3d";
import { createInput, readFrame } from "../input";
import { createAudio } from "../audio";
import { FixedStep } from "./loop";
import { HudStoreImpl } from "./hudStore";
import { resolveBuildWorld, resolveCreateSim } from "./deps";
import { createFallbackInput } from "./fallbackInput";
import { runShots } from "./shots";
import { createSaves, type GameSaves } from "./saves";

export type PlayerStatus = "loading" | "ready" | "nowebgl" | "error" | "lost";

export interface PlayerCallbacks {
  onStatus(status: PlayerStatus, message?: string): void;
  /** The HUD kit is ready (or gone, with null). */
  onHud(kit: { store: HudStoreImpl; input: InputSource } | null): void;
  onPaused(paused: boolean): void;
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
  /** Host size and the canvas offset inside it, in CSS pixels; refreshed on resize. */
  private box = { w: 0, h: 0, ox: 0, oy: 0 };

  private canvas: HTMLCanvasElement;
  /** Open world: the browser save slot (null for games that do not save). */
  saves: GameSaves | null = null;

  constructor(private host: HTMLElement, private props: GamePlayerProps, private cb: PlayerCallbacks) {
    this.seed = props.seed ?? props.spec.meta.seed;
    // Every run gets its own canvas: destroying a Pixi renderer loses its WebGL context for good,
    // so reusing one canvas (React StrictMode mounts, unmounts and mounts again) would draw nothing.
    this.canvas = document.createElement("canvas");
    this.canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%;display:block";
    host.insertBefore(this.canvas, host.firstChild);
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
    // "3d" is only valid with the top view (the spec enforces it); anything else draws in 2D.
    const renderer = spec.meta.render === "3d" && spec.meta.view === "top" ? createRenderer3D() : createRenderer2D();
    this.renderer = renderer;
    try {
      await renderer.init({ canvas: this.canvas, spec, world, assets, quality: guessQuality() });
    } catch (e) {
      renderer.destroy();
      if (this.destroyed) return;
      const msg = (e as Error).message || "";
      this.cb.onStatus(/webgl|context/i.test(msg) ? "nowebgl" : "error", msg);
      return;
    }
    if (this.destroyed) return renderer.destroy();
    this.observeSize();
    this.watchContext();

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
    this.audio = createAudio(spec);
    this.store = new HudStoreImpl(this.sim.state);
    this.watchPage();
    this.cb.onHud({ store: this.store, input: this.input });
    this.cb.onStatus("ready");
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.frame);
  }

  /** Live sim state, for tests and debugging tools. */
  get state(): SimState | null {
    return this.sim?.state ?? null;
  }

  private frame = (now: number): void => {
    if (this.destroyed) return;
    this.raf = requestAnimationFrame(this.frame);
    const sim = this.sim!, renderer = this.renderer!, input = this.input!;
    const dt = Math.min(0.25, Math.max(0, (now - this.last) / 1000));
    this.last = now;
    if (input.consumePause()) this.setPaused(!this.paused);
    const events = this.frameEvents;
    events.length = 0;
    let alpha = 1;
    if (!this.paused && !this.hidden) {
      const step = this.clock.advance(dt);
      for (let i = 0; i < step.steps; i++) {
        sim.step(readFrame(input, { renderer, state: sim.state, spec: this.spec, aimFrom: this.aimFrom(sim.state) }));
        for (const e of sim.drainEvents()) events.push(e);
      }
      alpha = step.alpha;
    }
    for (const e of events) {
      if (e.t === "area") {
        const area = this.world!.areas[e.to];
        if (area) void renderer.setArea(area);
      } else if (e.t === "end" && !this.ended) {
        this.ended = true;
        this.props.onEnd?.(e.result, sim.state);
      }
    }
    this.saves?.handle(events);
    this.audio!.handle(events, sim.state);
    this.store!.publish(sim.state, events, false);
    renderer.frame(sim.state, events, alpha, this.paused || this.hidden ? 0 : dt);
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
    this.sim = createSim({ spec: this.spec, world: this.world, seed: this.seed, balance: this.props.balance });
    this.ended = false;
    this.clock.reset();
    const start = this.world.areas[this.sim.state.areaId || this.world.startArea];
    if (start) void this.renderer.setArea(start);
    this.store?.publish(this.sim.state, [], true);
    this.setPaused(false);
  };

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

  /** The camera heading, for the HUD's minimap. */
  view = (): { yaw: number } => this.renderer?.view?.() ?? { yaw: 0 };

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

  private observeSize(): void {
    const apply = () => {
      const r = this.host.getBoundingClientRect();
      const c = this.canvas.getBoundingClientRect();
      // The HUD root fills the host; the renderer works in canvas pixels.
      this.box = { w: r.width, h: r.height, ox: c.left - r.left, oy: c.top - r.top };
      if (r.width > 0 && r.height > 0) this.renderer?.resize(r.width, r.height, window.devicePixelRatio || 1);
    };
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
  private watchContext(): void {
    const lost = () => this.cb.onStatus("lost");
    const restored = () => this.cb.onStatus("ready");
    this.canvas.addEventListener("webglcontextlost", lost);
    this.canvas.addEventListener("webglcontextrestored", restored);
    this.cleanups.push(() => {
      this.canvas.removeEventListener("webglcontextlost", lost);
      this.canvas.removeEventListener("webglcontextrestored", restored);
    });
  }

  /** UI sounds from the HUD. */
  sound = (name: string): void => this.audio?.ui(name);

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
    for (const c of this.cleanups) c();
    this.cleanups = [];
    this.cb.onHud(null);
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
