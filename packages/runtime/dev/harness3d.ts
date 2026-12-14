/**
 * 3D renderer harness: runs a real game (spec, world from @gen/worldgen,
 * library assets) through the real simulation with scripted input and draws
 * it with Renderer3D.
 *
 *   game=<bundle in dist/games3d>  area=<area id>  t=<seconds of play first>
 *   palette= lighting= weather=   override the area's ambience
 *   boss=1     jump to the boss, god mode, wait for a telegraph
 *   quality=low|high   perf=<frames> (measure frame cost)   freeze=1 (stop after pre-roll)
 */
import type { Area, BuiltWorld, GameSpec, ResolvedAssets, Sim, SimEvent } from "@gen/spec";
import { Renderer3D } from "../src/render3d";
import { replaceRetiredFiles } from "../src/assets/retired";
import { resolveCreateSim } from "../src/player/deps";
import { scriptedInput } from "../src/player/shots";

declare global {
  interface Window {
    __ready?: boolean;
    __error?: string;
    __r3?: Renderer3D;
    __perf3?: Record<string, number>;
  }
}

const q = new URLSearchParams(location.search);

async function main(): Promise<void> {
  const name = q.get("game") ?? "town_day";
  const bundle = (await (await fetch(`./dist/games3d/${name}.json`)).json()) as { spec: GameSpec; world: BuiltWorld; assets: ResolvedAssets };
  const { spec, world, assets } = bundle;
  const boss = q.get("boss") === "1";
  let areaId = q.get("area") ?? world.startArea;
  if (boss) areaId = Object.values(world.areas).find((a) => a.spawns.some((s) => s.kind === "boss"))?.id ?? areaId;
  const area: Area = world.areas[areaId]!;
  for (const k of ["palette", "lighting", "weather"] as const) {
    const v = q.get(k);
    if (v) area[k] = v;
  }
  world.startArea = areaId;
  const canvas = document.getElementById("c") as HTMLCanvasElement;
  const r = new Renderer3D();
  window.__r3 = r;
  await r.init({ canvas, spec, world, assets: replaceRetiredFiles(assets), quality: (q.get("quality") as "high" | "low") ?? "high" });
  const createSim = resolveCreateSim();
  if (!createSim) throw new Error("createSim is not available");
  const sim: Sim = createSim({ spec, world, seed: Number(q.get("seed") ?? "1"), autostart: true });
  if (sim.state.areaId !== areaId) {
    // A landmark anchor, not an arrival point beside an exit the scripted walk would step straight back through.
    const keys = Object.keys(area.anchors);
    const anchor = keys.find((k) => !/^(from|to|secret):/.test(k)) ?? keys.find((k) => k.startsWith("from:")) ?? keys[0];
    sim.inject({ area: areaId, anchor });
  }
  if (boss) {
    const bs = area.spawns.find((s) => s.kind === "boss")!;
    sim.inject({ pos: { x: bs.x, y: bs.y + 5 }, godMode: true });
  }
  let tick = 0;
  // Boss mode: walk toward the boss and fight it, so its attacks (and their telegraphs) come.
  const bossInput = () => {
    const s = sim.state;
    const p = s.entities.find((e) => e.id === s.player.entity);
    const b = s.entities.find((e) => e.kind === "boss");
    const base = scriptedInput(tick, s, false);
    if (!p || !b || s.mode !== "playing") return base;
    const dx = b.x - p.x, dy = b.y - p.y, d = Math.hypot(dx, dy) || 1;
    const far = d > 3.5;
    return { ...base, moveX: far ? dx / d : 0, moveY: far ? dy / d : 0, aimX: dx, aimY: dy, buttons: tick % 24 < 4 ? 2 : 0 };
  };
  const step = () => {
    sim.step(boss ? bossInput() : scriptedInput(tick, sim.state, false));
    tick++;
  };
  const resize = () => r.resize(canvas.clientWidth, canvas.clientHeight, window.devicePixelRatio || 1);
  resize();
  window.addEventListener("resize", resize);
  const t = Number(q.get("t") ?? "3");
  for (let i = Math.round(Math.max(0, t - 1) * 60); i > 0; i--) step();
  if (boss) {
    // Wait (up to 20 s of play) for a telegraph to be on screen.
    // Prefer one of the boss's own telegraphs; fall back to any.
    let any = -1;
    for (let i = 0; i < 1500; i++) {
      step();
      const tells = sim.state.entities.filter((e) => e.telegraphs.some((g) => g.t > 0.3));
      if (tells.some((e) => e.kind === "boss")) break;
      if (tells.length && any < 0) any = i;
      if (any >= 0 && i - any > 600) break;
    }
  }
  sim.drainEvents();
  const pre = Number(q.get("pre") ?? "50");
  // If play carried the sim into another area, follow it.
  if (sim.state.areaId !== areaId && world.areas[sim.state.areaId]) await r.setArea(world.areas[sim.state.areaId]!);
  for (let i = 0; i < pre; i++) {
    // Boss shots freeze the sim right at the telegraph and let the camera and effects settle.
    if (!boss || i < 2) step();
    r.frame(sim.state, sim.drainEvents(), 1, 1 / 60);
  }
  if (q.get("perf")) {
    const n = Number(q.get("perf")) || 240;
    const times: number[] = [];
    for (let i = 0; i < n; i++) {
      step();
      const ev = sim.drainEvents();
      const t0 = performance.now();
      r.frame(sim.state, ev, 1, 1 / 60);
      times.push(performance.now() - t0);
    }
    // One synchronous readback makes the GPU finish, giving a rough whole-frame cost.
    const gl = (canvas.getContext("webgl2") as WebGL2RenderingContext | null);
    const g0 = performance.now();
    for (let i = 0; i < 20; i++) {
      r.frame(sim.state, [], 1, 1 / 60);
      gl?.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
    }
    const gpu = (performance.now() - g0) / 20;
    times.sort((a, b) => a - b);
    window.__perf3 = {
      cpuAvg: +(times.reduce((s, x) => s + x, 0) / n).toFixed(2),
      cpuP95: +times[Math.floor(n * 0.95)]!.toFixed(2),
      syncedFrame: +gpu.toFixed(1),
      calls: r.info.calls,
      tris: r.info.triangles,
      textures: r.info.textures,
      particles: r.stats.particles,
    };
  }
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
      events.push(...sim.drainEvents());
      acc -= 1 / 60;
    }
    for (const e of events) if (e.t === "area" && world.areas[e.to]) void r.setArea(world.areas[e.to]!);
    r.frame(sim.state, events, acc * 60, dt);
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
