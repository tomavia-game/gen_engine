/**
 * Fog harness (scripts/fog-check.mjs, issue #143): an open-world bundle on the real sim and renderer,
 * the sim stepped a little and then held, so the same view can be drawn with and without fog. The
 * weather and lighting the renderer sees are overridden on the state handed to it (never in the sim),
 * which is how the sim's own `ambience` changes reach the renderer.
 *
 *   bundle=<path under dev/>   camera=overhead|chase|first   quality=low|high   hour=<0..24>   r2d=1
 *
 * window.__fog = {
 *   set(weather, lighting)   what the renderer is told (null: the sim's own)
 *   settle(frames, dt)       draw that many frames, dt apart (default 1/60 s), the sim held
 *   grab(w)                  the canvas scaled to w wide, RGBA as base64, right after a frame
 *   shot(w)                  the same as a webp data url
 *   project(x, y, h)         a world point (h tiles above the ground) to canvas pixels, null off screen
 *   player()                 the player's position
 *   facing()                 the direction the camera was turned to (the longest clear stretch from the
 *                            player: up the screen overhead, ahead in chase and first person) and how far it is clear
 *   cover()                  the largest share of the view one weather particle covers (3D)
 *   fogColor()               the haze colour the 3D renderer clears to (hex)
 * }
 */
import * as THREE from "three";
import { NO_INPUT, type BuiltWorld, type GameSpec, type ResolvedAssets, type SimState } from "@gen/spec";
import { Renderer3D } from "../src/render3d";
import { Renderer2D } from "../src/render2d";
import { replaceRetiredFiles } from "../src/assets/retired";
import { resolveBuildWorld, resolveCreateSim } from "../src/player/deps";

declare global {
  interface Window {
    __ready?: boolean;
    __error?: string;
    __fog?: {
      set(weather: string | null, lighting: string | null): void;
      settle(frames: number, dt?: number): void;
      grab(w: number): { w: number; h: number; data: string };
      shot(w: number): string;
      project(x: number, y: number, h?: number): { x: number; y: number } | null;
      player(): { x: number; y: number };
      facing(): { dx: number; dy: number; clear: number } | null;
      cover(): { share: number; alpha: number };
      fogColor(): number;
    };
  }
}

const q = new URLSearchParams(location.search);
const num = (k: string, d: number) => (q.has(k) ? Number(q.get(k)) : d);

async function main(): Promise<void> {
  const bundle = (await (await fetch(`./${q.get("bundle")}`)).json()) as { spec: GameSpec; world?: BuiltWorld; assets: ResolvedAssets; balance?: Record<string, number> };
  const spec = { ...bundle.spec, meta: { ...bundle.spec.meta, render: "3d" as const } };
  const seed = spec.meta.seed ?? 1;
  const world = bundle.world ?? resolveBuildWorld()!(spec, seed);
  const canvas = document.getElementById("c") as HTMLCanvasElement;
  const r = q.get("r2d") === "1" ? new Renderer2D() : new Renderer3D();
  const r3 = r instanceof Renderer3D ? r : null;
  await r.init({ canvas, spec, world, assets: replaceRetiredFiles(bundle.assets), quality: (q.get("quality") as "high" | "low") ?? "low" });
  r.resize(canvas.clientWidth, canvas.clientHeight, 1);
  const sim = resolveCreateSim()!({ spec, world, seed, balance: bundle.balance, autostart: true });
  sim.inject({ noTutorial: true, godMode: true, clearEnemies: true, hour: num("hour", 13) });
  const camera = q.get("camera");
  if (camera === "overhead" || camera === "chase" || camera === "first") (r as { setCamera?(m: string): void }).setCamera?.(camera);
  if (r3?.open) await Promise.race([r3.open.artReady, new Promise((res) => setTimeout(res, 20000))]);

  let weather: string | null = null, lighting: string | null = null;
  const view = (): SimState => ({ ...sim.state, weather: weather ?? sim.state.weather, lighting: lighting ?? sim.state.lighting });
  // The world comes to rest: a second of sim with frames, then the sim is held.
  for (let i = 0; i < 60; i++) {
    sim.step(NO_INPUT);
    r.frame(view(), sim.drainEvents(), 1, 1 / 60);
  }
  for (let i = 0; i < 400 && r3?.open && r3.open.pending(r3.open.cam.fx, r3.open.cam.fy) > 0; i++) r.frame(view(), [], 1, 1 / 60);
  // The camera looks down the longest clear stretch from the player (a wall a tile ahead shows no
  // distance at all). Forward for a yaw is (sin yaw, -cos yaw), as dev/wreck.ts (rig.ts `forward`).
  let facing: { dx: number; dy: number; clear: number } | null = null;
  if (r3?.open && (camera === "chase" || camera === "first" || camera === "overhead")) {
    const p0 = sim.state.entities.find((e) => e.id === sim.state.player.entity)!;
    let best = 0, bestYaw = r3.open.cam.yaw;
    for (let k = 0; k < 32; k++) {
      const yaw = (k / 32) * Math.PI * 2;
      let d = 1;
      while (d < 60 && !sim.solidAt(p0.x + Math.sin(yaw) * d, p0.y - Math.cos(yaw) * d)) d += 0.5;
      if (d > best) (best = d), (bestYaw = yaw);
    }
    facing = { dx: Math.sin(bestYaw), dy: -Math.cos(bestYaw), clear: best };
    r3.turnCameraBy(Math.atan2(Math.sin(bestYaw - r3.open.cam.yaw), Math.cos(bestYaw - r3.open.cam.yaw)));
    for (let i = 0; i < 60; i++) r.frame(view(), [], 1, 1 / 60);
  }
  const frame = () => r.frame(view(), [], 1, 1 / 60);
  const pe = () => sim.state.entities.find((e) => e.id === sim.state.player.entity)!;
  const copy = (w: number) => {
    const cv = document.createElement("canvas");
    cv.width = w;
    cv.height = Math.round((canvas.height * w) / canvas.width);
    const g = cv.getContext("2d", { willReadFrequently: true })!;
    frame();
    g.drawImage(canvas, 0, 0, cv.width, cv.height);
    return { cv, g };
  };
  window.__fog = {
    set(w, l) {
      weather = w;
      lighting = l;
    },
    settle(n, dt = 1 / 60) {
      for (let i = 0; i < n; i++) r.frame(view(), [], 1, dt);
    },
    grab(w) {
      const { cv, g } = copy(w);
      const d = g.getImageData(0, 0, cv.width, cv.height).data;
      let s = "";
      for (let i = 0; i < d.length; i += 8192) s += String.fromCharCode(...d.subarray(i, i + 8192));
      return { w: cv.width, h: cv.height, data: btoa(s) };
    },
    shot(w) {
      return copy(w).cv.toDataURL("image/webp", 0.75);
    },
    project(x, y, h = 0) {
      if (!r3) {
        const p = r.worldToScreen(x, y);
        return { x: p.x, y: p.y - h * (r as Renderer2D).stats.ppt };
      }
      const cam = (r3 as unknown as { cam: { cam: THREE.PerspectiveCamera } }).cam.cam;
      const g = r3.open ? r3.open.stand(x, y) : 0;
      const v = new THREE.Vector3(x, g + h, y).applyMatrix4(cam.matrixWorldInverse);
      if (-v.z < cam.near) return null;
      v.applyMatrix4(cam.projectionMatrix);
      if (Math.abs(v.x) > 1 || Math.abs(v.y) > 1) return null;
      return { x: ((v.x + 1) / 2) * canvas.width, y: ((1 - v.y) / 2) * canvas.height };
    },
    player: () => ({ x: pe().x, y: pe().y }),
    facing: () => facing,
    cover: () => r3?.weatherCover() ?? { share: 0, alpha: 0 },
    fogColor: () => (r3?.open ? r3.open.fogObj.color.getHex() : 0),
  };
  window.__ready = true;
}

main().catch((e) => {
  window.__error = String((e as Error)?.stack ?? e);
});
