/**
 * Vehicle destruction harness (scripts/wreck-shots.mjs): an open-world bundle on the real sim, with
 * one vehicle of the game's own put in front of the camera and driven through its damage stages.
 *
 * The sim has no way to set a vehicle's health from outside, so the vehicle is added to the state
 * on its way to the renderer only (never to the sim), with the hp, flags and anim of each stage:
 * intact, damaged, critical, burning (Flag.Wrecking), then the blast as today's sim makes it (an
 * `explosion` event and the vehicle gone in the same frame), then the hulk stream C's sim will
 * leave (`anim: "dead"`, hp 0). Everything else (the world, traffic, the clock) is the real sim.
 *
 *   bundle=<path under dev/, e.g. dist/open3d/open_saltmarrow.json>   veh=<vehicle id>
 *   camera=overhead|chase|first   quality=low|high   hour=<0..24>   dist=<tiles in front>
 * The page exposes window.__wreck = { stage(name), run(frames), perf(frames), info() }.
 */
import { Flag, NO_INPUT, type BuiltWorld, type EntityView, type GameSpec, type ResolvedAssets, type SimEvent, type SimState } from "@gen/spec";
import { Renderer3D } from "../src/render3d";
import { resolveBuildWorld, resolveCreateSim } from "../src/player/deps";

type Stage = "intact" | "damaged" | "critical" | "burning" | "blast" | "wreck";

declare global {
  interface Window {
    __ready?: boolean;
    __error?: string;
    __r3?: Renderer3D;
    __wreck?: {
      stage(s: Stage): void;
      run(frames: number): void;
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
  const yaw = r.open!.cam.yaw;
  const fwd = { x: Math.sin(yaw), y: -Math.cos(yaw) };
  const d0 = num("dist", camera === "first" ? 6 : 5);
  let at = { x: pe.x + fwd.x * d0, y: pe.y + fwd.y * d0 };
  // Step sideways off anything solid.
  for (let k = 0; k < 12 && sim.solidAt(at.x, at.y); k++) at = { x: at.x + fwd.y * (k % 2 ? k : -k) * 0.7, y: at.y - fwd.x * (k % 2 ? k : -k) * 0.7 };
  const heading = Math.atan2(fwd.y, fwd.x) + Math.PI / 2 + num("turn", 0.5);

  let stage: Stage = "intact";
  let pending: SimEvent[] = [];
  const maxHp = 100;
  const fake = (): EntityView | null => {
    if (stage === "blast") return null;
    const hp = stage === "intact" ? 100 : stage === "damaged" ? 40 : stage === "critical" ? 15 : 0;
    const flags = stage === "burning" ? Flag.Wrecking : 0;
    return {
      id: FAKE, kind: "vehicle", ref: def.id, x: at.x, y: at.y, z: 0, vx: 0, vy: 0, w: 2, h: 1, facing: 1, dir: heading,
      anim: stage === "wreck" ? "dead" : "idle", animT: 0, hp, maxHp, flags, hurtT: -1, scale: 1, telegraphs: [], variant: "", light: 0,
    };
  };
  const state = (): SimState => {
    const s = sim.state;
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
      if (s === "blast" && stage === "burning") pending.push({ t: "explosion", x: at.x, y: at.y, r: 2.5, element: "fire" });
      stage = s;
    },
    run(n) {
      for (let i = 0; i < n; i++) frame();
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
    info: () => ({ veh: def.id, kind: def.kind, at, heading, camera: camera ?? "default", art: r.open ? undefined : null }),
  };
  // Streaming done around the camera before the first shot.
  for (let i = 0; i < 400 && r.open && r.open.pending(r.open.cam.fx, r.open.cam.fy) > 0; i++) frame();
  window.__ready = true;
}

main().catch((e: unknown) => {
  console.error(e);
  window.__error = String((e as Error)?.stack ?? e);
});
