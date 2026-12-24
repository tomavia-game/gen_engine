import { Button, FeelSpec, type BuiltWorld, type EntityView, type FeelView, type GameSpec, type InputFrame, type ResolvedAssets, type Sim, type SimEvent, type SimState } from "@gen/spec";
import { lookCursor, lookHeading, rotateByYaw } from "../src/input/camera";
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
    __play?: (frames: number, input?: PlayInput) => PlayOut;
  }
}

interface PlayInput {
  forward?: number;
  strafe?: number;
  buttons?: number;
  turn?: number;
  tilt?: number;
  every?: number;
}

interface PlayOut {
  x: number;
  y: number;
  speed: number;
  fov: number;
  eye: number;
  pitch: number;
  roll: number;
  weapon: string;
  feel: FeelView | null;
  events: string[];
}

function feelFromQuery(text: string): unknown {
  const [model, ...rest] = text.split(",");
  const out: Record<string, unknown> = { model };
  for (const part of rest) {
    const [k, v] = part.split(":");
    if (k && v !== undefined) out[k] = /^\d+$/.test(v) ? Number(v) : v;
  }
  return out;
}

const q = new URLSearchParams(location.search);
const num = (k: string, d: number) => (q.has(k) ? Number(q.get(k)) : d);

async function main(): Promise<void> {
  const name = q.get("game") ?? "open_saltmarrow";
  const file = q.get("flesh") === "1" ? `${name}_flesh` : name;
  const bundle = (await (await fetch(`./dist/open3d/${file}.json`)).json()) as { spec: GameSpec; world: BuiltWorld; assets: ResolvedAssets };
  const { spec, world, assets } = bundle;
  if (q.has("feel")) {
    const feel = FeelSpec.safeParse(feelFromQuery(q.get("feel")!));
    if (!feel.success) throw new Error(`unknown handling model: ${q.get("feel")}`);
    spec.feel = feel.data;
  }
  if (q.get("nosky") === "1") for (const a of Object.values(world.areas)) for (const m of a.materials) if (m?.key.endsWith(":sky")) m.key = m.key.replace(/:sky$/, ":floor");
  if (q.get("labelfit") === "0") LABEL_FIT.on = false;
  if (q.get("signover") === "0") SIGN_OVER.on = false;
  if (q.get("hudreserve") === "0") HUD_RESERVE.on = false;
  if (q.get("signbody") === "0") SIGN_BODY.on = false;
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
    if (q.has("at")) {
      const [ax, ay] = q.get("at")!.split(",").map(Number);
      sim.inject({ pos: { x: ax!, y: ay! } });
    }
    if (q.has("veh")) sim.inject({ vehicle: q.get("veh")! });
    if (q.has("items")) {
      const items: Record<string, number> = {};
      for (const part of q.get("items")!.split(",")) {
        const [id, n] = part.split(":");
        if (id) items[id] = Number(n ?? 1);
      }
      sim.inject({ items, noTutorial: true });
    }
    (window as unknown as { __sim: Sim }).__sim = sim;
    (window as unknown as { __buttons: Record<string, number> }).__buttons = {
      attack: Button.Attack, secondary: Button.Secondary, dash: Button.Dash, jump: Button.Jump, next: Button.Next, prev: Button.Prev, sneak: Button.Sneak, reload: Button.Reload,
    };
    window.__play = (frames, input = {}) => {
      const seen: string[] = [];
      const every = Math.max(1, input.every ?? 1);
      let held: SimEvent[] = [];
      for (let i = 0; i < frames; i++) {
        if (input.turn || input.tilt) r.lookBy((input.turn ?? 0) / 60, (input.tilt ?? 0) / 60);
        const yaw = r.view().yaw ?? 0;
        const m = rotateByYaw(input.strafe ?? 0, -(input.forward ?? 0), yaw);
        const look = lookHeading(yaw);
        const pe = sim.state.entities.find((e) => e.id === sim.state.player.entity);
        const frame: InputFrame = { moveX: m.x, moveY: m.y, aimX: 0, aimY: 0, buttons: input.buttons ?? 0, look };
        if (pe) frame.cursor = lookCursor(pe.x, pe.y, look, null);
        sim.step(frame);
        const ev = sim.drainEvents();
        for (const e of ev) if (e.t === "feel" || e.t === "weapon" || e.t === "attack") seen.push(e.t === "feel" ? `feel:${e.fx}` : e.t === "weapon" ? `weapon:${e.state}` : "attack");
        held.push(...ev);
        if ((i + 1) % every === 0 || i === frames - 1) {
          r.frame(sim.state, held, 1, (((i % every) + 1) || every) / 60);
          held = [];
        }
      }
      const pe = sim.state.entities.find((e) => e.id === sim.state.player.entity);
      const cam = r.open?.cam.cam;
      const m = cam?.matrixWorld.elements;
      const ars = sim.state.open?.arsenal;
      return {
        x: pe?.x ?? 0, y: pe?.y ?? 0, speed: pe ? Math.hypot(pe.vx, pe.vy) : 0, fov: cam?.fov ?? 0,
        eye: cam && r.open && pe ? cam.position.y - r.open.ground(pe.x, pe.y) : 0,
        pitch: m ? (Math.asin(Math.max(-1, Math.min(1, -m[9]!))) * 180) / Math.PI : 0,
        roll: m ? (Math.asin(Math.max(-1, Math.min(1, m[1]!))) * 180) / Math.PI : 0,
        weapon: ars ? ars.weapons[ars.current] ?? "" : "",
        feel: sim.state.feel ?? null, events: seen,
      };
    };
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
  if (r.open) await Promise.race([r.open.artReady, new Promise((res) => setTimeout(res, 20000))]);

  const t = num("t", 2);
  for (let i = Math.round(t * 60); i > 0; i--) step();
  const pre = num("pre", 40);
  for (let i = 0; i < pre; i++) {
    step();
    r.frame(state(), drain(), 1, 1 / 60);
  }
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
