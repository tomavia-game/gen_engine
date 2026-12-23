import { NO_INPUT, type BuiltWorld, type GameSpec, type ResolvedAssets, type SimEvent } from "@gen/spec";
import { Renderer3D } from "../src/render3d";
import { Renderer2D } from "../src/render2d";
import { replaceRetiredFiles } from "../src/assets/retired";
import { resolveBuildWorld, resolveCreateSim } from "../src/player/deps";
import { FixedStep } from "../src/player/loop";

interface Row {
  wall: number;
  tick: number;
  area: string;
  shown: string;
  lit: number;
  ev?: string;
}

declare global {
  interface Window {
    __ready?: boolean;
    __error?: string;
    __door?: {
      door(id: string): void;
      leave(): void;
      log(): Row[];
      clear(): void;
      shot(width: number): Promise<string>;
      shotAfter(area: string, ticks: number, width: number): Promise<string>;
      info(): Record<string, unknown>;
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
  const use2d = q.get("r2d") === "1";
  const r = use2d ? new Renderer2D() : new Renderer3D();
  const quality = (q.get("quality") as "high" | "low") ?? "low";
  await r.init({ canvas, spec, world, assets: replaceRetiredFiles(bundle.assets), quality });
  r.resize(canvas.clientWidth, canvas.clientHeight, 1);
  const sim = resolveCreateSim()!({ spec, world, seed, balance: bundle.balance, autostart: true });
  sim.inject({ noTutorial: true, godMode: true, hour: num("hour", 13) });
  const camera = q.get("camera");
  if (camera === "overhead" || camera === "chase" || camera === "first") (r as { setCamera?(m: string): void }).setCamera?.(camera);
  const r3 = r instanceof Renderer3D ? r : null;
  if (r3?.open) await Promise.race([r3.open.artReady, new Promise((res) => setTimeout(res, 20000))]);

  const cv = document.createElement("canvas");
  cv.width = 96;
  cv.height = 54;
  const g = cv.getContext("2d", { willReadFrequently: true })!;
  const lit = (): number => {
    g.drawImage(canvas, 0, 0, cv.width, cv.height);
    const d = g.getImageData(0, 0, cv.width, cv.height).data;
    let n = 0;
    for (let i = 0; i < d.length; i += 4) if (Math.max(d[i]!, d[i + 1]!, d[i + 2]!) > 14) n++;
    return n / (cv.width * cv.height);
  };

  const clock = new FixedStep();
  let walk: { x: number; y: number; from: string } | null = null;
  const rows: Row[] = [];
  let last = performance.now();
  let pendingShot: ((s: string) => void) | null = null;
  let shotW = 320;
  let armed: { area: string; ticks: number; from: number; done: (s: string) => void } | null = null;
  const shown = (): string => r.stats.area;
  const tick = (now: number): void => {
    requestAnimationFrame(tick);
    const dt = Math.min(0.25, Math.max(0, (now - last) / 1000));
    last = now;
    const step = clock.advance(dt);
    const events: SimEvent[] = [];
    for (let i = 0; i < step.steps; i++) {
      sim.step(walk ? { ...NO_INPUT, moveX: walk.x, moveY: walk.y } : NO_INPUT);
      if (walk && sim.state.areaId !== walk.from) walk = null;
      for (const e of sim.drainEvents()) events.push(e);
    }
    let ev: string | undefined;
    for (const e of events) if (e.t === "area" && world.areas[e.to]) {
      ev = e.to;
      void r.setArea(world.areas[e.to]!);
    }
    r.frame(sim.state, events, step.alpha, dt);
    rows.push({ wall: now, tick: sim.state.tick, area: sim.state.areaId, shown: shown(), lit: lit(), ev });
    if (armed) {
      if (armed.from < 0 && sim.state.areaId === armed.area) armed.from = sim.state.tick;
      if (armed.from >= 0 && sim.state.tick >= armed.from + armed.ticks) {
        pendingShot = armed.done;
        armed = null;
      }
    }
    if (pendingShot) {
      const c2 = document.createElement("canvas");
      c2.width = shotW;
      c2.height = Math.round((canvas.height * shotW) / canvas.width);
      c2.getContext("2d")!.drawImage(canvas, 0, 0, c2.width, c2.height);
      const done = pendingShot;
      pendingShot = null;
      done(c2.toDataURL("image/webp", 0.72));
    }
  };

  const walkInto = (exit: { rect: { x: number; y: number; w: number; h: number } }) => {
    const c = { x: exit.rect.x + exit.rect.w / 2, y: exit.rect.y + exit.rect.h / 2 };
    for (const [dx, dy] of [[0, 1], [0, -1], [1, 0], [-1, 0]] as const) {
      const p = { x: c.x + dx * 2.2, y: c.y + dy * 2.2 };
      if (sim.solidAt(p.x, p.y)) continue;
      sim.inject({ pos: p });
      walk = { x: -dx, y: -dy, from: sim.state.areaId };
      return;
    }
    throw new Error("no open ground in front of the exit");
  };
  window.__door = {
    door(id: string) {
      const exit = world.areas[sim.state.areaId]!.exits.find((e) => e.toArea === id);
      if (!exit) throw new Error(`no exit into ${id}`);
      walkInto(exit);
    },
    leave() {
      const a = world.areas[sim.state.areaId]!;
      const exit = a.exits.find((e) => e.toArea === a.parent) ?? a.exits[0];
      if (!exit) throw new Error(`no exit out of ${a.id}`);
      walkInto(exit);
    },
    log: () => rows.slice(),
    clear: () => void (rows.length = 0),
    shot(width: number) {
      shotW = width;
      return new Promise<string>((res) => (pendingShot = res));
    },
    shotAfter(area: string, ticks: number, width: number) {
      shotW = width;
      return new Promise<string>((res) => (armed = { area, ticks, from: -1, done: res }));
    },
    info: () => ({
      area: sim.state.areaId, shown: shown(), tick: sim.state.tick,
      heapMB: +(((performance as unknown as { memory?: { usedJSHeapSize: number } }).memory?.usedJSHeapSize ?? 0) / 1048576).toFixed(1),
      ...(r3 ? { info: r3.info, chunks: r3.open?.stats.chunks ?? 0 } : {}),
    }),
  };
  requestAnimationFrame(tick);
  window.__ready = true;
}

main().catch((e) => {
  window.__error = String((e as Error)?.stack ?? e);
});
