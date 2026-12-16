/**
 * Open-world 3D harness: an open-world game bundle (spec, world, library
 * assets from scripts/build-open3d.ts) drawn by Renderer3D from the scripted
 * state in dev/openState.ts, or from the real sim with `sim=1` once the open
 * core can play the world.
 *
 *   game=open_saltmarrow|open_sundered_vale
 *   flesh=1       the dev variant with every fleshing-out system on (bundle <game>_flesh.json, built by
 *                 scripts/build-open3d.ts --flesh)
 *   camera=overhead|chase|first   the camera mode (F1)
 *   at=<x,y>      sim=1 only: put the player at a tile (also works with flesh=1)
 *   hour=<0..24>  sweep=<hours per second>  drive=1  chase=1  build=1
 *   yaw=<degrees> turn the camera   t=<seconds of play first>   quality=low|high
 *   perf=<frames> measure frame cost and the renderer's counters   freeze=1 stop after pre-roll
 *   at=<x,y> veh=<id>  sim=1 only: put the player at a tile, in a vehicle
 *   nearfade=0    draw scenery cards whole at the lens (as before #194, ../src/render3d/billboard.ts CARD_NEAR)
 *   labelfit=0    draw world labels unfitted (as before ../src/render3d/open/flesh/labelFit.ts), for before shots
 *   signover=0    signs depth tested unless the fit moved them (as before #193)   hudreserve=0  labels may cover the HUD's corners
 *   crowd=<n>     add n pedestrians and cars (the game's own looks) around the player to the state the
 *                 renderer draws, never to the sim, so draw calls can be measured at the sim's 200-odd cap
 */
import type { BuiltWorld, EntityView, GameSpec, ResolvedAssets, Sim, SimEvent, SimState } from "@gen/spec";
import { Renderer3D } from "../src/render3d";
import { replaceRetiredFiles } from "../src/assets/retired";
import { resolveCreateSim } from "../src/player/deps";
import { scriptedInput } from "../src/player/shots";
import { HUD_RESERVE, LABEL_FIT, SIGN_BODY, SIGN_OVER, hudReservedNow } from "../src/render3d/open/flesh/labelFit";
import { CARD_NEAR } from "../src/render3d/billboard";
import { SEAT_VIEW } from "../src/render3d/viewmodel";
import { CHASE_SETTLE } from "../src/render3d/open/rig";
import { MockOpenSim } from "./openState";

declare global {
  interface Window {
    __ready?: boolean;
    __error?: string;
    __r3?: Renderer3D;
    __perf3?: Record<string, number>;
  }
}

const q = new URLSearchParams(location.search);
const num = (k: string, d: number) => (q.has(k) ? Number(q.get(k)) : d);

async function main(): Promise<void> {
  const name = q.get("game") ?? "open_saltmarrow";
  const file = q.get("flesh") === "1" ? `${name}_flesh` : name;
  const bundle = (await (await fetch(`./dist/open3d/${file}.json`)).json()) as { spec: GameSpec; world: BuiltWorld; assets: ResolvedAssets };
  const { spec, world, assets } = bundle;
  // nosky=1: the negative control for open sky (scripts/sky-check.mjs): every `terrain:<biome>:sky`
  // floor becomes a plain floor, which is exactly what the renderers drew before open sky existed.
  if (q.get("nosky") === "1") for (const a of Object.values(world.areas)) for (const m of a.materials) if (m?.key.endsWith(":sky")) m.key = m.key.replace(/:sky$/, ":floor");
  if (q.get("labelfit") === "0") LABEL_FIT.on = false;
  if (q.get("signover") === "0") SIGN_OVER.on = false;
  if (q.get("hudreserve") === "0") HUD_RESERVE.on = false;
  if (q.get("signbody") === "0") SIGN_BODY.on = false;
  // The reserved corners the renderer uses now (from the canvas's CSS size once it is known).
  (window as unknown as { __hudReserved: typeof hudReservedNow }).__hudReserved = hudReservedNow;
  if (q.get("nearfade") === "0") CARD_NEAR.on = false;
  if (q.get("seatview") === "0") SEAT_VIEW.on = false;
  if (q.get("chasesettle") === "0") CHASE_SETTLE.on = false;
  const canvas = document.getElementById("c") as HTMLCanvasElement;
  const r = new Renderer3D();
  window.__r3 = r;
  const quality = (q.get("quality") as "high" | "low") ?? "high";
  await r.init({ canvas, spec, world, assets: replaceRetiredFiles(assets), quality });
  const resize = () => r.resize(canvas.clientWidth, canvas.clientHeight, window.devicePixelRatio || 1);
  resize();
  window.addEventListener("resize", resize);

  let step: () => void;
  let state: () => SimState;
  let drain: () => SimEvent[];
  if (q.get("sim") === "1") {
    const createSim = resolveCreateSim();
    if (!createSim) throw new Error("createSim is not available");
    const sim: Sim = createSim({ spec, world, seed: num("seed", 1), autostart: true });
    // at=x,y puts the player there (and veh=<id> in a vehicle of the game's own).
    if (q.has("at")) {
      const [ax, ay] = q.get("at")!.split(",").map(Number);
      sim.inject({ pos: { x: ax!, y: ay! } });
    }
    if (q.has("veh")) sim.inject({ vehicle: q.get("veh")! });
    (window as unknown as { __sim: Sim }).__sim = sim;
    let tick = 0;
    step = () => sim.step(scriptedInput(tick++, sim.state, false));
    state = () => sim.state;
    drain = () => sim.drainEvents();
  } else {
    const mock = new MockOpenSim(spec, world, {
      hour: num("hour", spec.open?.clock.startHour ?? 12),
      sweep: num("sweep", 0),
      drive: q.get("drive") === "1",
      chase: q.get("chase") === "1",
      build: q.get("build") === "1",
      seed: num("seed", 1),
    });
    step = () => mock.step();
    state = () => mock.state;
    drain = () => mock.drainEvents();
  }
  const crowd = num("crowd", 0);
  if (crowd > 0) {
    // Renderer stress only: the sim's state is copied with extra entities walking and driving in circles.
    const base = state;
    const peds = (spec.peds ?? []).map((p) => p.id);
    const cars = (spec.vehicles ?? []).filter((v) => v.kind === "car" || v.kind === "bike" || v.kind === "heavy").map((v) => v.id);
    state = () => {
      const s = base();
      const pe = s.entities.find((e) => e.id === s.player.entity);
      if (!pe) return s;
      const extra: EntityView[] = [];
      for (let i = 0; i < crowd; i++) {
        const car = i % 3 === 0 && cars.length > 0;
        const ang = i * 2.399 + s.tick * (car ? 0.004 : 0.0015) * (i % 2 ? 1 : -1);
        const rad = 4 + ((i * 7.3) % 26);
        const x = pe.x + Math.cos(ang) * rad, y = pe.y + Math.sin(ang) * rad;
        const dir = ang + (i % 2 ? Math.PI / 2 : -Math.PI / 2);
        extra.push({
          id: 900000 + i, kind: car ? "vehicle" : "ped", ref: car ? cars[i % cars.length]! : peds[i % Math.max(1, peds.length)] ?? "ped", x, y, z: 0,
          vx: Math.cos(dir) * (car ? 6 : 1.2), vy: Math.sin(dir) * (car ? 6 : 1.2), w: 1, h: 1, facing: Math.cos(dir) < 0 ? -1 : 1, dir,
          anim: "move", animT: s.tick, hp: 10, maxHp: 10, flags: 0, hurtT: -1, scale: 1, telegraphs: [], variant: "", light: 0,
        });
      }
      return { ...s, entities: [...s.entities, ...extra] };
    };
  }
  const camera = q.get("camera");
  if (camera === "overhead" || camera === "chase" || camera === "first") r.setCamera(camera);
  if (q.has("yaw")) r.turnCameraBy((num("yaw", 0) * Math.PI) / 180);
  // The pre-roll below never yields, so let the open world's art load first (as it would during play).
  if (r.open) await Promise.race([r.open.artReady, new Promise((res) => setTimeout(res, 20000))]);

  const t = num("t", 2);
  for (let i = Math.round(t * 60); i > 0; i--) step();
  const pre = num("pre", 40);
  for (let i = 0; i < pre; i++) {
    step();
    r.frame(state(), drain(), 1, 1 / 60);
  }
  // Screenshots wait for streaming to finish around the camera.
  for (let i = 0; i < 400 && r.open && r.open.pending(r.open.cam.fx, r.open.cam.fy) > 0; i++) r.frame(state(), [], 1, 1 / 60);
  for (let i = 0; i < 4; i++) r.frame(state(), drain(), 1, 1 / 60);

  if (q.get("perf")) {
    const n = Number(q.get("perf")) || 240;
    const times: number[] = [];
    for (let i = 0; i < n; i++) {
      step();
      const ev = drain();
      const t0 = performance.now();
      r.frame(state(), ev, 1, 1 / 60);
      times.push(performance.now() - t0);
    }
    const gl = canvas.getContext("webgl2") as WebGL2RenderingContext | null;
    const g0 = performance.now();
    for (let i = 0; i < 20; i++) {
      r.frame(state(), [], 1, 1 / 60);
      gl?.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
    }
    const synced = (performance.now() - g0) / 20;
    times.sort((a, b) => a - b);
    const os = r.open?.stats;
    window.__perf3 = {
      cpuAvg: +(times.reduce((s, x) => s + x, 0) / n).toFixed(2),
      cpuP95: +times[Math.floor(n * 0.95)]!.toFixed(2),
      syncedFrame: +synced.toFixed(1),
      calls: r.info.calls,
      tris: r.info.triangles,
      textures: r.info.textures,
      texMB: r.info.texMB,
      chunks: os?.chunks ?? 0,
      ents: state().entities.length,
      crowdDraws: os?.crowdDraws ?? 0,
      chunkTris: os?.chunkTris ?? 0,
      layers: os?.layers ?? 0,
      layerArt: os?.layerArt ?? 0,
    };
  }
  // Render n more frames without stepping the sim (water, clouds and the clock's effects move; the
  // world does not): the noise floor of scripts/sky-check.mjs.
  (window as unknown as { __frames: (n: number) => void }).__frames = (n) => {
    for (let i = 0; i < n; i++) r.frame(state(), [], 1, 1 / 60);
  };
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
      step();
      events.push(...drain());
      acc -= 1 / 60;
    }
    r.frame(state(), events, acc * 60, dt);
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
  // Z and X turn the camera in the harness (the game's input layer routes its own bindings).
  window.addEventListener("keydown", (e) => {
    if (e.key === "z") r.turnCameraBy(-0.15);
    if (e.key === "x") r.turnCameraBy(0.15);
  });
}

main().catch((e: unknown) => {
  console.error(e);
  window.__error = String((e as Error)?.stack ?? e);
  const pre = document.createElement("pre");
  pre.textContent = window.__error;
  pre.style.cssText = "position:fixed;inset:0;color:#f88;background:#111;padding:16px;white-space:pre-wrap";
  document.body.appendChild(pre);
});
