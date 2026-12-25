import { NO_INPUT, type GameSpec, type InputFrame, type ResolvedAssets, type SimEvent } from "@gen/spec";
import { Renderer2D } from "../src/render2d/Renderer2D";
import { Renderer3D } from "../src/render3d";
import { resolveBuildWorld, resolveCreateSim } from "../src/player/deps";
import type * as THREE from "three";
import { drawnArt } from "./drawnArt";
import { SitePlay } from "./sitePlay";
import { measure, screen2d, screen3d } from "./readable";

interface Taped {
  spec: GameSpec;
  seed: number;
  assets: ResolvedAssets;
  tape?: [InputFrame, number][];
}

type Win = { __measure?: (png: string) => Promise<unknown>; __ready?: boolean; __error?: string; __to?: (tick: number, still?: number) => Promise<unknown>; __perf?: (n: number) => unknown; __r?: unknown; __sim?: unknown };
const win = window as unknown as Win;
const q = new URLSearchParams(location.search);

async function main(): Promise<void> {
  const b = (await (await fetch(`./dist/games/${q.get("bundle")}.json`)).json()) as Taped;
  const deep = q.get("render") === "3d";
  if (deep) b.spec.meta.render = "3d";
  Object.assign(b.spec.look, drawnArt(q));
  const tape = b.tape ?? [];
  const world = resolveBuildWorld()!(b.spec, b.seed);
  const light = q.get("lighting");
  if (light) for (const a of Object.values(world.areas)) a.lighting = light as never;
  const start = q.get("area");
  if (start && world.areas[start]) world.startArea = start;
  const sim = resolveCreateSim()!({ spec: b.spec, world, seed: 1 });
  const canvas = document.getElementById("c") as HTMLCanvasElement;
  const r = deep ? new Renderer3D() : new Renderer2D();
  await r.init({ canvas, spec: b.spec, world, assets: b.assets, quality: (q.get("quality") as "high" | "low") ?? "high" });
  r.resize(canvas.clientWidth, canvas.clientHeight, window.devicePixelRatio || 1);
  const play = q.get("site") ? new SitePlay(sim, world, q.get("site")!) : null;
  let tick = 0, left = 0, row = -1, shown = sim.state.areaId;
  let input: InputFrame = NO_INPUT;
  const step = () => {
    while (left <= 0 && row < tape.length - 1) [input, left] = tape[++row]!;
    left--;
    sim.step(play ? play.input(tick) : row < tape.length ? input : NO_INPUT);
    tick++;
  };
  if (shown !== world.startArea) await r.setArea(world.areas[shown]!);
  const at = async () => {
    if (sim.state.areaId === shown) return;
    shown = sim.state.areaId;
    await r.setArea(world.areas[shown]!);
  };
  const frame = (ev: readonly SimEvent[]) => r.frame(sim.state, ev, 1, 1 / 60);
  win.__to = async (to, still = 0) => {
    const from = Math.max(tick, to - 150);
    while (tick < from) step();
    sim.drainEvents();
    await at();
    if (tick === from && to - from >= 150) for (let i = 0; i < 40; i++) frame([]);
    while (tick < to) {
      step();
      const ev = sim.drainEvents();
      if (sim.state.areaId !== shown) await at();
      frame(ev);
    }
    for (let i = 0; i < still; i++) frame([]);
    const p = sim.state.power, me = sim.state.entities.find((e) => e.id === sim.state.player.entity);
    return { tick, area: shown, x: me?.x, y: me?.y, stuff: sim.state.stuff && { fire: Array.from(sim.state.stuff.fire).filter((n) => n > 0).length, charge: Array.from(sim.state.stuff.charge).filter((n) => n > 0).length, smoke: Array.from(sim.state.stuff.smoke).filter((n) => n > 5).length }, power: p && { on: p.on, fill: p.fill, ready: p.ready, site: p.site, mark: p.mark, front: p.front } };
  };
  win.__perf = (n) => {
    const t: number[] = [];
    for (let i = 0; i < n; i++) {
      step();
      const ev = sim.drainEvents(), t0 = performance.now();
      frame(ev);
      t.push(performance.now() - t0);
    }
    t.sort((x, y) => x - y);
    return { avg: +(t.reduce((s, x) => s + x, 0) / n).toFixed(2), p95: +t[Math.floor(n * 0.95)]!.toFixed(2), max: +t[n - 1]!.toFixed(1) };
  };
  win.__measure = async (png) => {
    const bmp = await createImageBitmap(await (await fetch(`data:image/png;base64,${png}`)).blob()), c = new OffscreenCanvas(bmp.width, bmp.height), g = c.getContext("2d")!;
    g.drawImage(bmp, 0, 0);
    const area = sim.state.areaId, a = world.areas[area]!, me = sim.state.entities.find((e) => e.id === sim.state.player.entity)!, live = sim.state.stuff?.tiles;
    const cam = (r as unknown as { cam: never }).cam, to = deep ? screen3d((cam as { cam: THREE.Camera }).cam, canvas.clientWidth, canvas.clientHeight) : screen2d(cam);
    return measure(g.getImageData(0, 0, bmp.width, bmp.height), bmp.width / canvas.clientWidth, live ? { ...a, tiles: Array.from(live) } : a, me, to, deep ? 1.5 : 0);
  };
  win.__r = r;
  win.__sim = sim;
  win.__ready = true;
}

main().catch((e: unknown) => {
  console.error(e);
  win.__error = String((e as Error)?.stack ?? e);
});
