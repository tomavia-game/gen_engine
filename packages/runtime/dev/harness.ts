/**
 * Renderer dev harness. Drives the 2D renderer with a hand-built world and the
 * scripted sim (or, once available, the real sim) so the look can be studied
 * in a browser and in headless screenshots.
 *
 * Query parameters:
 *   scene=pinewood|summit|town|crypt   palette=<id>  lighting=<id>  weather=<id>
 *   treatment=<id>  t=<seconds to fast-forward>  assets=spike|none  quality=high|low
 *   freeze=1 (stop after the pre-roll, for screenshots)
 *   floorfix=0 (the side-view camera without its floor margin in short rooms, as before, for before shots)
 * With the real sim, window.__sim and window.__noInput let a script step it (scripts/bossroom-shots.mjs).
 */
import { FIXTURES } from "@gen/spec/fixtures";
import type { Area, BuiltWorld, GameSpec, ResolvedAssets } from "@gen/spec";
import { Renderer2D } from "../src/render2d/Renderer2D";
import { replaceRetiredFiles } from "../src/assets/retired";
import * as decorModule from "../src/render2d/decor";
import { worldFor } from "./worlds";
import { resolveBuildWorld, resolveCreateSim } from "../src/player/deps";
import { inFight, scriptedInput } from "../src/player/shots";
import { NO_INPUT, type SimEvent, type SimState } from "@gen/spec";
import { FLOOR_FIX } from "../src/render2d/camera";
import { PIN_CLEAR, pinAnchorY } from "../src/ui/waypoint";

/** What the harness steps: the scripted stand-in or the real sim with scripted input. */
interface Driver {
  readonly state: SimState;
  step(): void;
  drainEvents(): SimEvent[];
}
import { ScriptedSim } from "./scriptedSim";
import { spikeAssets } from "./spikeAssets";

declare global {
  interface Window {
    __ready?: boolean;
    __error?: string;
    __renderer?: Renderer2D;
    __frames?: number;
    __perf?: { avg: number; p50: number; p95: number; max: number; particles: number; draws: number; texMB: number };
  }
}

const q = new URLSearchParams(location.search);
const scene = q.get("scene") ?? "pinewood";

async function main(): Promise<void> {
  const over: Partial<Area> = {};
  for (const k of ["palette", "lighting", "weather"] as const) {
    const v = q.get(k);
    if (v) over[k] = v;
  }
  // bundle=<name>: a game built by scripts/build-games.ts (spec, world, library assets), run on the real sim.
  // world=real: generate the fixture's world with @gen/worldgen; area=<region id> picks the area.
  const bundleName = q.get("bundle");
  const bundle = bundleName ? ((await (await fetch(`./dist/games/${bundleName}.json`)).json()) as { spec: GameSpec; world: BuiltWorld; assets: ResolvedAssets }) : null;
  const realSim = q.get("sim") === "real" || !!bundle;
  const real = q.get("world") === "real" || realSim;
  const game = q.get("game") ?? "side_emberwake";
  let world = worldFor(scene, over);
  if (bundle) {
    // A stored game bundle without its world (a published game's spec, assets and balance): build it.
    if (!bundle.world) {
      const build = resolveBuildWorld();
      if (!build) throw new Error("buildWorld is not available");
      bundle.world = build(bundle.spec, Number(q.get("seed") ?? bundle.spec.meta.seed ?? 1));
    }
    world = bundle.world;
    const id = q.get("area") ?? world.startArea;
    world.startArea = id;
    Object.assign(world.areas[id]!, over);
  } else if (real) {
    const build = resolveBuildWorld();
    if (!build) throw new Error("buildWorld is not available");
    world = build(FIXTURES[game]!, Number(q.get("seed") ?? "1"));
    const id = q.get("area") ?? world.startArea;
    world.startArea = id;
    Object.assign(world.areas[id]!, over);
  }
  const area = world.areas[world.startArea]!;
  (window as unknown as { __world: unknown }).__world = world;
  const base: GameSpec = bundle ? bundle.spec : real ? FIXTURES[game]! : area.view === "side" ? FIXTURES.side_emberwake! : FIXTURES.top_lanternfox!;
  const spec: GameSpec = { ...base, look: { ...base.look, treatment: (q.get("treatment") ?? base.look.treatment) as GameSpec["look"]["treatment"] } };
  const assets: ResolvedAssets = q.get("assets") === "none" ? { base: "/library/", slots: {}, assets: {} } : bundle ? bundle.assets : spikeAssets("/library/");
  const canvas = document.getElementById("c") as HTMLCanvasElement;
  if (q.get("floorfix") === "0") FLOOR_FIX.on = false;
  const r = new Renderer2D();
  window.__renderer = r;
  // Debug helper: list sprites drawn in solid black (NaN tints, failed bakes).
  (window as unknown as { __black: () => unknown[] }).__black = () => {
    const out: unknown[] = [];
    const walk = (o: { children?: unknown[]; tint?: number; texture?: { label?: string; source?: { label?: string; resource?: { src?: string } } }; x?: number; y?: number; visible?: boolean }) => {
      if (typeof o.tint === "number" && o.tint === 0 && o.visible !== false) out.push({ x: o.x, y: o.y, tex: o.texture?.source?.label ?? o.texture?.source?.resource?.src });
      for (const c of (o.children ?? []) as (typeof o)[]) walk(c);
    };
    walk((r as unknown as { stage: never }).stage);
    return out;
  };
  for (const f of (q.get("off") ?? "").split(",")) if (f) r.debugOff.add(f);
  if (r.debugOff.size) r.setTreatment(spec.look.treatment);
  await r.init({ canvas, spec, world, assets: replaceRetiredFiles(assets), quality: (q.get("quality") as "high" | "low") ?? "high" });
  let sim: Driver;
  if (realSim) {
    const createSim = resolveCreateSim();
    if (!createSim) throw new Error("createSim is not available");
    const s = createSim({ spec, world, seed: Number(q.get("seed") ?? "1"), autostart: true });
    if (q.get("area") && s.state.areaId !== area.id) s.inject({ area: area.id, anchor: q.get("anchor") ?? Object.keys(area.anchors)[0] });
    else if (q.get("anchor")) s.inject({ anchor: q.get("anchor")! });
    if (q.get("god")) s.inject({ godMode: true });
    const pos = q.get("pos")?.split(",").map(Number);
    if (pos) s.inject({ pos: { x: pos[0]!, y: pos[1]! } });
    // The HUD's pin anchor, for scripts that check where the objective pin goes (scripts/cover-shots.mjs).
    Object.assign(window, { __sim: s, __noInput: NO_INPUT, __pin: { pinAnchorY, PIN_CLEAR } });
    let tick = 0;
    const side = area.view === "side";
    sim = { get state() { return s.state; }, step: () => s.step(scriptedInput(tick++, s.state, side)), drainEvents: () => s.drainEvents() };
  } else sim = new ScriptedSim(area);
  const t = Number(q.get("t") ?? "3");
  for (let i = Math.round(Math.max(0, t - 1.5) * 60); i > 0; i--) sim.step();
  // until=fight: keep playing (up to 60 s more) until a fight is on screen.
  if (q.get("until") === "fight") for (let i = 0; i < 3600 && !inFight(sim.state); i++) sim.step();
  sim.drainEvents();
  const resize = () => r.resize(canvas.clientWidth, canvas.clientHeight, window.devicePixelRatio || 1);
  resize();
  window.addEventListener("resize", resize);
  // Pre-roll with rendering so camera smoothing, particles and fades settle.
  const pre = Number(q.get("pre") ?? "40");
  for (let i = 0; i < pre; i++) {
    sim.step();
    r.frame(sim.state, sim.drainEvents(), 1, 1 / 60);
  }
  window.__frames = pre;
  if (q.get("perf")) {
    // CPU time of the renderer per frame (JS side; GPU work is asynchronous).
    const n = Number(q.get("perf")) || 240;
    const times: number[] = [];
    for (let i = 0; i < n; i++) {
      sim.step();
      const ev = sim.drainEvents();
      const t0 = performance.now();
      r.frame(sim.state, ev, 1, 1 / 60);
      times.push(performance.now() - t0);
    }
    times.sort((a, b) => a - b);
    // Draw calls of one frame, counted at the GL boundary; library texture memory as RGBA.
    const gl = (canvas.getContext("webgl2") ?? canvas.getContext("webgl")) as WebGLRenderingContext | null;
    let draws = 0;
    if (gl) {
      const de = gl.drawElements.bind(gl), da = gl.drawArrays.bind(gl);
      gl.drawElements = (...a: Parameters<typeof de>) => (draws++, de(...a));
      gl.drawArrays = (...a: Parameters<typeof da>) => (draws++, da(...a));
      sim.step();
      r.frame(sim.state, sim.drainEvents(), 1, 1 / 60);
      gl.drawElements = de;
      gl.drawArrays = da;
    }
    let texMB = 0;
    for (const t of (r as unknown as { lib: { textures: Map<string, { source: { pixelWidth: number; pixelHeight: number } }> } }).lib.textures.values()) texMB += (t.source.pixelWidth * t.source.pixelHeight * 4) / 1048576;
    window.__perf = { avg: times.reduce((s, x) => s + x, 0) / n, p50: times[n >> 1]!, p95: times[Math.floor(n * 0.95)]!, max: times[n - 1]!, particles: r.stats.particles, draws, texMB: Math.round(texMB) };
  }
  (window as unknown as { __decor: unknown }).__decor = decorModule.lastPlanStats;
  window.__ready = true;
  if (q.get("freeze") === "1") return;
  let last = performance.now();
  let acc = 0;
  const loop = (now: number) => {
    const dt = Math.min(0.25, (now - last) / 1000);
    last = now;
    acc += dt;
    const events: SimEvent[] = [];
    while (acc >= 1 / 60) {
      sim.step();
      events.push(...sim.drainEvents());
      acc -= 1 / 60;
    }
    r.frame(sim.state, events, acc * 60, dt);
    window.__frames = (window.__frames ?? 0) + 1;
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}

main().catch((e: unknown) => {
  console.error(e);
  window.__error = String((e as Error)?.stack ?? e);
  const pre = document.createElement("pre");
  pre.textContent = window.__error;
  pre.style.cssText = "position:fixed;inset:0;color:#f88;background:#111;padding:16px;white-space:pre-wrap";
  document.body.appendChild(pre);
});
