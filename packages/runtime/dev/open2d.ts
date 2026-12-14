/**
 * Open-world 2D harness: the 2D renderer on an open-world fixture, with the
 * hand-built world and state from render2d/open/mock.ts (or the real world
 * generator with world=real once it builds open worlds). For looking at the
 * renderer in a browser and for headless screenshots (scripts/open2d-shots.mjs).
 *
 * Query: game=open_saltmarrow|open_sundered_vale  bundle=<open3d bundle name>  hour=0..24  drive=1  at=x,y
 *        assets=none  quality=low  world=real  edits=1  frames=<n>
 *        flesh=1 (companions, bubbles, cones, pets, crops, fishing, and one of each event near the end)
 *        sneak=1  roof=1
 *        stage=intact|dented|smoking|burning|wreck|all (three vehicles in a damage stage beside the start, or one of each)
 *        blast=<n> (the middle burning vehicle blows up n frames before the shot)  crash=1 (a crash and a skid near the end)
 *        wreckart=derived (drop the class wreck slots: the husk is the vehicle's own top frame charred)
 *        fireart=none (drop the painted fire and smoke slots: the procedural stand-ins draw them)
 */
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import { Tile, type BuiltWorld, type GameSpec, type ResolvedAssets } from "@gen/spec";
import { Renderer2D } from "../src/render2d/Renderer2D";
import { replaceRetiredFiles } from "../src/assets/retired";
import { mockOpenState, mockOpenWorld } from "../src/render2d/open";
import { MOCK_STAGES, mockBlastEvents, mockCrashEvents, mockVehicleStages, type MockStage } from "../src/render2d/open/mock";
import { addFleshMock, mockFleshEvents } from "../src/render2d/open/flesh2d/mock";
import { resolveBuildWorld } from "../src/player/deps";

declare global {
  interface Window {
    __ready?: boolean;
    __error?: string;
    __open?: unknown;
  }
}

const q = new URLSearchParams(location.search);

async function main(): Promise<void> {
  const game = q.get("game") ?? "open_saltmarrow";
  // bundle=<name>: a 3D harness bundle (scripts/build-open3d.ts, dev/dist/open3d/<name>.json) with its
  // own spec, real world and resolved art, e.g. a probe spec built with --spec.
  const bundled = q.get("bundle")
    ? ((await (await fetch(`./dist/open3d/${q.get("bundle")}.json`)).json()) as { spec: GameSpec; world: BuiltWorld; assets: ResolvedAssets })
    : null;
  const spec = bundled?.spec ?? OPEN_FIXTURES[game];
  if (!spec) throw new Error(`no open fixture ${game}`);
  let world: BuiltWorld = bundled?.world ?? mockOpenWorld(spec);
  if (!bundled && q.get("world") === "real") {
    const build = resolveBuildWorld();
    if (!build) throw new Error("buildWorld is not available");
    world = build(spec, Number(q.get("seed") ?? "1"));
  }
  // nosky=1: open sky drawn as before it existed, as water (the negative control, see dev/harnessOpen.ts).
  if (q.get("nosky") === "1") for (const a of Object.values(world.areas)) for (const m of a.materials) if (m?.key.endsWith(":sky")) m.key = m.key.replace(/:sky$/, ":floor");
  const area = world.areas[world.startArea]!;
  if (!area.open) throw new Error(`start area ${area.id} is not an open area`);
  let assets: ResolvedAssets = { base: "/library/", slots: {}, assets: {} };
  if (bundled && q.get("assets") !== "none") assets = bundled.assets;
  else if (q.get("assets") !== "none") {
    const res = await fetch(`./dist/open/${game}.json`);
    if (res.ok) assets = (await res.json()) as ResolvedAssets;
  }
  if (q.get("wreckart") === "derived") for (const k of Object.keys(assets.slots)) if (k.startsWith("vehicle:_wreck_")) delete assets.slots[k];
  if (q.get("fireart") === "none") for (const k of ["fx:fire", "fx:smoke"]) delete assets.slots[k];
  const at = q.get("at")?.split(",").map(Number);
  if (at && at.length === 2) area.anchors.start = { x: at[0]!, y: at[1]! };
  const hour = Number(q.get("hour") ?? "12");
  const state = mockOpenState(spec, world, hour, { drive: q.get("drive") === "1" });
  if (q.get("edits") === "1") {
    // Fell every tree within six tiles of the start, as the survival sim's edits would.
    const cells: number[] = [];
    const s = area.anchors.start!;
    for (let y = Math.floor(s.y) - 6; y <= s.y + 6; y++) for (let x = Math.floor(s.x) - 6; x <= s.x + 6; x++) {
      const i = y * area.w + x;
      if (area.open.block[i]) cells.push(i, Tile.Empty, 0);
    }
    state.open!.edits = { rev: 1, cells };
  }
  const flesh = q.get("flesh") === "1";
  if (flesh) addFleshMock(spec, world, state, { sneak: q.get("sneak") === "1", roof: q.get("roof") === "1" });
  const stage = q.get("stage") as MockStage | "all" | null;
  const blast = Number(q.get("blast") ?? "0");
  const staged = stage && (stage === "all" || MOCK_STAGES.includes(stage)) ? mockVehicleStages(spec, state, blast && stage !== "all" ? "burning" : stage) : [];
  const crash = q.get("crash") === "1";
  const canvas = document.getElementById("c") as HTMLCanvasElement;
  const r = new Renderer2D();
  await r.init({ canvas, spec, world, assets: replaceRetiredFiles(assets), quality: q.get("quality") === "low" ? "low" : "high" });
  r.resize(innerWidth, innerHeight, Math.min(2, devicePixelRatio || 1));
  const frames = Number(q.get("frames") ?? "90");
  const times: number[] = [];
  for (let i = 0; i < frames; i++) {
    state.tick++;
    for (const e of state.entities) {
      if (e.kind !== "vehicle" || !(e.vx || e.vy)) continue;
      e.x += e.vx / 60;
      e.y += e.vy / 60;
    }
    // The driver rides with the car.
    const ve = state.open?.vehicle ? state.entities.find((e) => e.id === state.open!.vehicle!.entity) : undefined;
    if (ve) Object.assign(state.entities[0]!, { x: ve.x, y: ve.y });
    const t0 = performance.now();
    const events = flesh && i === frames - 5 ? mockFleshEvents(spec, world, state) : [];
    if (blast && i === frames - blast && staged.length) events.push(...mockBlastEvents(state, staged[Math.floor(staged.length / 2)]!));
    if (crash && i % 6 === 0 && i > frames - 40) events.push(...mockCrashEvents(state).filter((e) => e.t === "vehicle" || i === frames - 6));
    r.frame(state, events, 1, 1 / 60);
    times.push(performance.now() - t0);
    if (i % 10 === 0) await new Promise((res) => requestAnimationFrame(() => res(null)));
  }
  times.sort((a, b) => a - b);
  window.__open = { p50: +times[Math.floor(times.length / 2)]!.toFixed(2), max: +times[times.length - 1]!.toFixed(2), ...r.stats.open };
  window.__ready = true;
}

main().catch((e) => {
  window.__error = String((e as Error).stack ?? e);
  console.error(e);
});
