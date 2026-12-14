/**
 * Vehicle destruction harness (scripts/wreck-shots.mjs): an open-world bundle on the real sim, with
 * one vehicle of the game's own put in front of the camera and driven through its damage stages.
 *
 * The sim has no way to set a vehicle's health from outside (Injection has none), so the vehicle is
 * added to the state on its way to the renderer only (never to the sim), with the hp, flags and anim
 * of each stage (destruction.ts): intact, dented, smoking, burning (Flag.Wrecking), then the blast
 * with the events the sim fires for it (`explosion` with `source`, `destruct` "wreck") and the husk
 * it leaves (Flag.Wrecked, `anim: "dead"`, hp 0, same heading). `old=1` plays the blast as the sim
 * did before the husks: the explosion alone and the vehicle gone. Everything else (the world,
 * traffic, the clock) is the real sim.
 *
 *   bundle=<path under dev/, e.g. dist/open3d/open_saltmarrow.json>   veh=<vehicle id>
 *   camera=overhead|chase|first   quality=low|high   hour=<0..24>   dist=<tiles in front>
 * The page exposes window.__wreck = { stage(name), run(frames), perf(frames), info() }, and for the
 * open3d rest (feedback.ts): vflags(bits) on the vehicle (Flag.Owned), pflags(bits) on the player
 * (statuses, Flag.Sneaking), drive(frames) moves the vehicle along its heading with a skid event
 * every few frames, place(block, dx, dy) shows a block placed beside the player (renderer-side
 * edits), event(ev) feeds one event to the renderer.
 */
import { Flag, NO_INPUT, type BuiltWorld, type EntityView, type GameSpec, type ResolvedAssets, type SimEvent, type SimState } from "@gen/spec";
import { Renderer3D } from "../src/render3d";
import { resolveBuildWorld, resolveCreateSim } from "../src/player/deps";

type Stage = "intact" | "dented" | "smoking" | "burning" | "blast" | "wreck";

declare global {
  interface Window {
    __ready?: boolean;
    __error?: string;
    __r3?: Renderer3D;
    __wreck?: {
      stage(s: Stage): void;
      run(frames: number): void;
      vflags(f: number): void;
      pflags(f: number): void;
      drive(frames: number): void;
      place(block: string, dx: number, dy: number): void;
      event(ev: SimEvent): void;
      perf(frames: number): Record<string, number>;
      info(): Record<string, unknown>;
    };
  }
}

const q = new URLSearchParams(location.search);
const num = (k: string, d: number) => (q.has(k) ? Number(q.get(k)) : d);
const FAKE = 987654;

async function main(): Promise<void> {
  const bundle = (await (await fetch(`./${q.get("bundle") ?? "dist/open3d/open_saltmarrow.json"}`)).json()) as { spec: GameSpec; world?: BuiltWorld; assets: ResolvedAssets };
  const spec = { ...bundle.spec, meta: { ...bundle.spec.meta, render: "3d" as const } };
  const seed = spec.meta.seed ?? 1;
  const world = bundle.world ?? resolveBuildWorld()!(spec, seed);
  const canvas = document.getElementById("c") as HTMLCanvasElement;
  const r = new Renderer3D();
  window.__r3 = r;
  const quality = (q.get("quality") as "high" | "low") ?? "high";
  await r.init({ canvas, spec, world, assets: bundle.assets, quality });
  r.resize(canvas.clientWidth, canvas.clientHeight, 1);
  const sim = resolveCreateSim()!({ spec, world, seed, autostart: true });
  sim.inject({ noTutorial: true, godMode: true, hour: num("hour", 13) });
  const camera = q.get("camera");
  if (camera === "overhead" || camera === "chase" || camera === "first") r.setCamera(camera);
  if (r.open) await Promise.race([r.open.artReady, new Promise((res) => setTimeout(res, 20000))]);

  const cars = (spec.vehicles ?? []).filter((v) => v.kind !== "mount" && v.kind !== "boat");
  const def = cars.find((v) => v.id === q.get("veh")) ?? cars.find((v) => v.kind === "car") ?? cars[0]!;
  // Settle the world, then put the vehicle in front of the camera, side-on to it so the heading reads.
  for (let i = 0; i < 30; i++) {
    sim.step(NO_INPUT);
    r.frame(sim.state, sim.drainEvents(), 1, 1 / 60);
  }
  const pe = sim.state.entities.find((e) => e.id === sim.state.player.entity)!;
  const start = { x: pe.x, y: pe.y };
  // A clear spot near the player (open ground for a few tiles all round), nearest first.
  const over = camera !== "chase" && camera !== "first";
  const d0 = num("dist", over ? 3.5 : camera === "first" ? 6 : 5.5);
  const clear = (x: number, y: number) => {
    for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) if (sim.solidAt(x + i * 1.1, y + j * 1.1)) return false;
    return true;
  };
  let at = { x: pe.x + d0, y: pe.y };
  search: for (const rad of [d0, d0 + 1, d0 + 2, d0 + 3.5, d0 + 5]) {
    for (let k = 0; k < 16; k++) {
      const a = (k * Math.PI) / 8;
      const c = { x: pe.x + Math.cos(a) * rad, y: pe.y + Math.sin(a) * rad };
      if (clear(c.x, c.y)) {
        at = c;
        break search;
      }
    }
  }
  // Turn the camera so the vehicle is ahead (chase, first person) or to the right of the player (overhead).
  const dx = at.x - pe.x, dy = at.y - pe.y;
  const want = over ? Math.atan2(dy, dx) : Math.atan2(dx, -dy);
  r.turnCameraBy(Math.atan2(Math.sin(want - r.open!.cam.yaw), Math.cos(want - r.open!.cam.yaw)));
  for (let i = 0; i < 20; i++) {
    sim.step(NO_INPUT);
    r.frame(sim.state, sim.drainEvents(), 1, 1 / 60);
  }
  const yaw = r.open!.cam.yaw;
  const fwd = { x: Math.sin(yaw), y: -Math.cos(yaw) };
  const heading = Math.atan2(fwd.y, fwd.x) + Math.PI / 2 + num("turn", 0.5);
  const old = q.get("old") === "1";

  let stage: Stage = "intact";
  let vflags = 0, pflags = 0;
  const placed: number[] = [];
  let pending: SimEvent[] = [];
  const maxHp = 100;
  const fake = (): EntityView | null => {
    if ((stage === "blast" && old) || !def) return null;
    const dead = stage === "blast" || stage === "wreck";
    const hp = stage === "intact" ? 100 : stage === "dented" ? 50 : stage === "smoking" ? 20 : 0;
    const flags = (stage === "burning" ? Flag.Wrecking : dead ? Flag.Wrecked : 0) | vflags;
    return {
      id: FAKE, kind: "vehicle", ref: def.id, x: at.x, y: at.y, z: 0, vx: 0, vy: 0, w: 2, h: 1, facing: 1, dir: heading,
      anim: dead ? "dead" : "idle", animT: 0, hp, maxHp, flags, hurtT: -1, scale: 1, telegraphs: [], variant: "", light: 0,
    };
  };
  const state = (): SimState => {
    let s = sim.state;
    if (pflags) s = { ...s, entities: s.entities.map((e) => (e.id === s.player.entity ? { ...e, flags: e.flags | pflags } : e)) };
    if (placed.length && s.open) {
      const ed = s.open.edits ?? { rev: 0, cells: [] };
      s = { ...s, open: { ...s.open, edits: { rev: ed.rev + 1000 + placed.length, cells: [...ed.cells, ...placed] } } };
    }
    const f = fake();
    return f ? { ...s, entities: [...s.entities, f] } : s;
  };
  const frame = () => {
    sim.step(NO_INPUT);
    const ev = [...sim.drainEvents(), ...pending];
    pending = [];
    r.frame(state(), ev, 1, 1 / 60);
  };
  window.__wreck = {
    stage(s) {
      // The events the sim fires at each change (destruction.ts), so the renderer's event paths run too.
      const ev = (st: "dented" | "smoking" | "burning" | "wreck", from: "intact" | "dented" | "smoking" | "burning") =>
        pending.push({ t: "destruct", id: FAKE, kind: "vehicle", ref: def.id, stage: st, from, x: at.x, y: at.y, dir: heading, cause: "shot" });
      if (s === "dented") ev("dented", "intact");
      if (s === "smoking") ev("smoking", "dented");
      if (s === "burning") ev("burning", "smoking");
      if (s === "blast" && stage === "burning") {
        pending.push({ t: "explosion", x: at.x, y: at.y, r: 2.5, element: "fire", ...(old ? {} : { source: FAKE }) });
        if (!old) ev("wreck", "burning");
      }
      stage = s;
    },
    run(n) {
      for (let i = 0; i < n; i++) frame();
    },
    vflags(f) {
      vflags = f;
    },
    pflags(f) {
      pflags = f;
    },
    drive(n) {
      for (let i = 0; i < n; i++) {
        at = { x: at.x + Math.cos(heading) * (10 / 60), y: at.y + Math.sin(heading) * (10 / 60) };
        if (i % 6 === 0) pending.push({ t: "vehicle", id: FAKE, ref: def.id, state: "skid", x: at.x, y: at.y });
        frame();
      }
    },
    place(block, dx, dy) {
      const area = world.areas.open ?? Object.values(world.areas)[0]!;
      const bi = (world.blocks ?? []).indexOf(block);
      const x = Math.floor(start.x + dx), y = Math.floor(start.y + dy), i = y * area.w + x;
      placed.push(i, area.tiles[i]!, bi);
    },
    event(ev) {
      pending.push(ev);
    },
    perf(n) {
      const times: number[] = [];
      for (let i = 0; i < n; i++) {
        const t0 = performance.now();
        frame();
        times.push(performance.now() - t0);
      }
      times.sort((a, b) => a - b);
      return { cpuP50: +times[n >> 1]!.toFixed(2), calls: r.info.calls, tris: r.info.triangles, textures: r.info.textures, ents: state().entities.length };
    },
    info: () => {
      const sc = (r.open as unknown as { scorch?: { pool: { items: { cur: number; life: number; r: number }[] }; mesh: { visible: boolean } } } | null)?.scorch;
      return { veh: def.id, kind: def.kind, at, heading, camera: camera ?? "default", scorch: sc ? { n: sc.pool.items.length, visible: sc.mesh.visible, a: sc.pool.items.map((i) => +i.cur.toFixed(2)) } : null };
    },
  };
  // Streaming done around the camera before the first shot.
  for (let i = 0; i < 400 && r.open && r.open.pending(r.open.cam.fx, r.open.cam.fy) > 0; i++) frame();
  window.__ready = true;
}

main().catch((e: unknown) => {
  console.error(e);
  window.__error = String((e as Error)?.stack ?? e);
});
