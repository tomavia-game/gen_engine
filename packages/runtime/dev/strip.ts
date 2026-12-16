/**
 * Wreck strip harness (scripts/wreck-strip.mjs): one car destroyed by the real sim, drawn by the real 3D
 * renderer. Unlike dev/wreck.ts, nothing is forced on the way to the renderer: the car is spawned into the
 * sim (`spawnVehicle`) and damaged there (`damageVehicle`, cause "shot"), so every stage, the fuse, the
 * blast, the husk and its removal are the sim's own, with the sim's own `destruct` events.
 *
 *   bundle=<path under dev/>   veh=<vehicle id>   camera=overhead|chase|first   quality=low|high
 *   hour=<0..24>   dist=<tiles from the player>   spot=any|dark|lamp|lampold (dark: away from every street
 *   lamp's light; lamp: in the pool of light under one, the car's whole body clear of solids and of the post;
 *   lampold: the pool's middle as picked before, for the record of why that husk moved; the player is moved next to the spot)
 *   at=<x>,<y>   the car's spot, as another camera's run picked it (else picked by `spot`)
 *   r2d=1   the 2D fallback renderer (Renderer2D) instead: no camera to turn, no lamps to look for (spot=any),
 *           no pair (the script takes the car's mask against `ground()`, the canvas before the car was spawned)
 *
 * window.__strip = { hit(stage), blast(maxFrames, after), advance(steps, every), run(n), freeze(on),
 *   shot(), pair(), body(), where(), screen(), info(), near() }. Images are the whole canvas as RGBA base64 copied right after a render.
 */
import { NO_INPUT, VEHICLE, type BuiltWorld, type GameSpec, type ResolvedAssets, type SimEvent } from "@gen/spec";
import type { Game } from "@gen/sim";
import { damageVehicle, spawnVehicle } from "@gen/sim/open/vehicles/index";
import { Renderer3D } from "../src/render3d";
import { Renderer2D } from "../src/render2d/Renderer2D";
import { resolveBuildWorld, resolveCreateSim } from "../src/player/deps";

type Img = { w: number; h: number; data: string };
type Lamp = { x: number; y: number; h: number; r: number };

declare global {
  interface Window {
    __ready?: boolean;
    __error?: string;
    __strip?: Record<string, (...a: never[]) => unknown>;
  }
}

const q = new URLSearchParams(location.search);
const num = (k: string, d: number) => (q.has(k) ? Number(q.get(k)) : d);

async function main(): Promise<void> {
  const bundle = (await (await fetch(`./${q.get("bundle")}`)).json()) as { spec: GameSpec; world?: BuiltWorld; assets: ResolvedAssets };
  const spec = { ...bundle.spec, meta: { ...bundle.spec.meta, render: "3d" as const } };
  const seed = spec.meta.seed ?? 1;
  const world = bundle.world ?? resolveBuildWorld()!(spec, seed);
  const canvas = document.getElementById("c") as HTMLCanvasElement;
  const r2d = q.get("r2d") === "1";
  if (r2d) return main2d(spec, world, canvas);
  const r = new Renderer3D();
  const quality = (q.get("quality") as "high" | "low") ?? "low";
  await r.init({ canvas, spec, world, assets: bundle.assets, quality });
  r.resize(canvas.clientWidth, canvas.clientHeight, 1);
  const sim = resolveCreateSim()!({ spec, world, seed, autostart: true }) as unknown as Game;
  sim.inject({ noTutorial: true, godMode: true, hour: num("hour", 13) });
  const camera = q.get("camera") ?? "overhead";
  if (camera === "overhead" || camera === "chase" || camera === "first") r.setCamera(camera);
  if (r.open) await Promise.race([r.open.artReady, new Promise((res) => setTimeout(res, 20000))]);
  const open = r.open!;

  let frozen = false;
  let extra = 0;
  const seen: SimEvent[] = [];
  const state = () => ({ ...sim.state, tick: sim.state.tick + extra });
  const frame = (dt = 1 / 60) => {
    if (frozen) extra++;
    else sim.step(NO_INPUT);
    const ev = sim.drainEvents();
    seen.push(...ev);
    r.frame(state(), ev, 1, dt);
    return ev;
  };
  const stream = () => {
    for (let i = 0; i < 400 && open.pending(open.cam.fx, open.cam.fy) > 0; i++) frame();
  };
  for (let i = 0; i < 30; i++) frame();
  stream();

  const player = () => sim.state.entities.find((e) => e.id === sim.state.player.entity)!;
  const clear = (x: number, y: number, k = 2) => {
    for (let i = -k; i <= k; i++) for (let j = -k; j <= k; j++) if (sim.solidAt(x + i * 1.1, y + j * 1.1)) return false;
    return true;
  };
  const lamps = (): Lamp[] => {
    const out: Lamp[] = [];
    for (const c of (open as unknown as { chunks: Map<number, { lamps: Lamp[] }> }).chunks.values()) out.push(...c.lamps);
    return out;
  };
  // Where the car stands. `dark`: further than 1.5 light radii from every lamp; `lamp`: in a lamp's pool
  // (OpenWorld3D draws it 0.45 r beside the post). The player is moved beside a lamp spot.
  const spot = q.get("spot") ?? "any";
  const over = camera === "overhead";
  const d0 = num("dist", over ? 5 : camera === "first" ? 6.5 : 6);
  let pe = player();
  let at: { x: number; y: number } | null = null;
  let lampPost: { x: number; y: number } | null = null;
  const lightAt = (x: number, y: number) => lamps().reduce((m, l) => Math.max(m, 1 - Math.hypot(l.x - l.r * 0.45 - x, l.y - y) / (l.r * 1.5)), 0);
  // The car's whole body must be clear of solids (a lamp post, a wall, a parked prop) and of the post itself,
  // or the sim shoves it out after the spawn and the husk is measured where it is not (docs/feedback/streams/
  // b-visuals/strip/README.md, "the husk is not where it blew up"). `carClear` samples a disc of the car's
  // half length plus a margin on a 0.3-tile grid with the sim's own solid test.
  // The vehicle of the game asked for (`veh`, any kind), else its first car.
  const ref = (spec.vehicles ?? []).find((v) => v.id === q.get("veh"))?.id ?? (spec.vehicles ?? []).find((v) => v.kind === "car")!.id;
  const kind = (spec.vehicles ?? []).find((d) => d.id === ref)?.kind ?? "car";
  const kindSize = VEHICLE.kind[kind as keyof typeof VEHICLE.kind] ?? VEHICLE.kind.car;
  const reach = Math.max(kindSize.w, kindSize.h) / 2 + 0.6;
  const carClear = (x: number, y: number) => {
    for (let i = -reach; i <= reach + 1e-6; i += 0.3)
      for (let j = -reach; j <= reach + 1e-6; j += 0.3) if (i * i + j * j <= reach * reach && sim.solidAt(x + i, y + j)) return false;
    return true;
  };
  // Off the carriageway: traffic shoves a husk that lies in its lane (the earlier lamp spot's husk was rammed by a passing
  // sedan 11 s after the blast and pushed 3.3 tiles; a day spot's at 34 s, 1.5 tiles), so the car's centre stays
  // `kerb` tiles beyond the edge of every street and avenue the sim's traffic drives.
  const roads = (sim as unknown as { area: { open?: { roads: { nodes: { x: number; y: number }[]; edges: { a: number; b: number; kind: string; w: number }[] } } } }).area.open?.roads;
  const kerb = 1.2;
  const offRoad = (x: number, y: number) => {
    for (const e of roads?.edges ?? []) {
      if (e.kind !== "street" && e.kind !== "avenue") continue;
      const p = roads!.nodes[e.a], q = roads!.nodes[e.b];
      if (!p || !q) continue;
      const vx = q.x - p.x, vy = q.y - p.y, t = Math.max(0, Math.min(1, ((x - p.x) * vx + (y - p.y) * vy) / Math.max(1e-6, vx * vx + vy * vy)));
      if (Math.hypot(x - p.x - vx * t, y - p.y - vy * t) < e.w / 2 + kerb) return false;
    }
    return true;
  };
  // Tall cards (trees, lamp posts, cafe tables: no solid in the sim) of the loaded chunks: kept away from the car's
  // spot and from the line the camera looks along.
  const tall: { x: number; y: number }[] = [];
  for (const c of (open as unknown as { chunks: Map<number, { cards: Map<unknown, { x: number; y: number; h: number }[]> }> }).chunks.values())
    for (const list of c.cards.values()) for (const k of list) if (k.h > 1.2) tall.push({ x: k.x, y: k.y });
  const tallNear = (x: number, y: number) => tall.filter((t) => Math.hypot(t.x - x, t.y - y) < 2.5).length;
  // `at=x,y`: the spot another camera's run of the same game and light used (scripts/wreck-strip.mjs), so every
  // camera shows the same car in the same place; it must still keep the car's body clear of solids.
  if (q.has("at")) {
    const [x, y] = q.get("at")!.split(",").map(Number);
    if (Number.isFinite(x) && Number.isFinite(y) && carClear(x!, y!)) at = { x: x!, y: y! };
  }
  if (!at && spot === "lampold") {
    // The spot this harness picked before (kept to show why its husk moved): the pool's middle, its square clear only.
    const ls = lamps().filter((l) => clear(l.x - l.r * 0.45, l.y)).sort((a, b) => Math.hypot(a.x - pe.x, a.y - pe.y) - Math.hypot(b.x - pe.x, b.y - pe.y));
    const l = ls[0];
    if (l) (at = { x: l.x - l.r * 0.45, y: l.y }), (lampPost = { x: l.x, y: l.y });
  }
  if (!at && spot === "lamp") {
    const ls = lamps().sort((a, b) => Math.hypot(a.x - pe.x, a.y - pe.y) - Math.hypot(b.x - pe.x, b.y - pe.y));
    search: for (const l of ls) {
      // In the pool OpenWorld3D draws (0.45 r beside the post), nearest its middle first, never within the car's reach of the post.
      const cx = l.x - l.r * 0.45;
      for (const rad of [0, 0.5, 1, 1.5, 2, 2.5, 3])
        for (let k = 0; k < (rad ? 16 : 1); k++) {
          const a = (k * Math.PI) / 8;
          const c = { x: cx + Math.cos(a) * rad, y: l.y + Math.sin(a) * rad };
          if (Math.hypot(c.x - l.x, c.y - l.y) < reach + 0.4 || lightAt(c.x, c.y) < 0.5 || !carClear(c.x, c.y) || !clear(c.x, c.y) || !offRoad(c.x, c.y)) continue;
          at = c;
          lampPost = { x: l.x, y: l.y };
          break search;
        }
    }
  }
  if (!at) {
    // The nearest clear spot; `dark`: the least lit clear spot within about 25 tiles (a lit city has few unlit ones).
    let best = Infinity;
    for (const rad of [d0, d0 + 1, d0 + 2, d0 + 4, d0 + 7, d0 + 11, d0 + 16, d0 + 20]) {
      for (let k = 0; k < 16; k++) {
        const a = (k * Math.PI) / 8;
        const c = { x: pe.x + Math.cos(a) * rad, y: pe.y + Math.sin(a) * rad };
        if (!clear(c.x, c.y) || !carClear(c.x, c.y) || !offRoad(c.x, c.y)) continue;
        // A tall card beside the car hides it from some side (a lamp post and a cafe set in Canyon Heat by day).
        const score = (spot === "dark" ? lightAt(c.x, c.y) * 100 + rad * 0.01 : rad) + tallNear(c.x, c.y) * 8;
        if (score < best) (best = score), (at = c);
      }
      // The nearest ring with a spot free of tall cards; one beside a card only when no ring has better.
      if (at && spot !== "dark" && best <= rad) break;
    }
  }
  if (!at) throw new Error(`no ${spot} spot near the player`);
  // The player stands d0 from the car on clear ground, on the side from which the fewest tall cards (trees,
  // lamps, props) stand between the camera (about 4 tiles behind the player) and the car or over the car,
  // so nothing hides the smoke column; ties go to the player's own side.
  const segD = (px: number, py: number, ax: number, ay: number, bx: number, by: number) => {
    const vx = bx - ax, vy = by - ay, t = Math.max(0, Math.min(1, ((px - ax) * vx + (py - ay) * vy) / Math.max(1e-6, vx * vx + vy * vy)));
    return Math.hypot(px - ax - vx * t, py - ay - vy * t);
  };
  // A wall (any solid of the sim) on the line from an eye to the car hides it: in first person a building's
  // corner hid half the car (wave 4's first strips). Sampled every quarter tile, outside the car's own reach.
  const wallBetween = (ax: number, ay: number) => {
    const n = Math.ceil(Math.hypot(at!.x - ax, at!.y - ay) / 0.25);
    for (let i = 1; i < n; i++) {
      const x = ax + ((at!.x - ax) * i) / n, y = ay + ((at!.y - ay) * i) / n;
      if (Math.hypot(x - at!.x, y - at!.y) > reach && sim.solidAt(x, y)) return true;
    }
    return false;
  };
  const cands: { p: { x: number; y: number }; sc: number }[] = [];
  for (let k = 0; k < 16; k++) {
    const a = (k * Math.PI) / 8;
    const p = { x: at.x + Math.cos(a) * d0, y: at.y + Math.sin(a) * d0 };
    if (!clear(p.x, p.y, 1)) continue;
    const cam = { x: p.x - Math.cos(a + Math.PI) * 4, y: p.y - Math.sin(a + Math.PI) * 4 };
    const block = tall.filter((t) => segD(t.x, t.y, cam.x, cam.y, at!.x, at!.y) < 2.2 || Math.hypot(t.x - at!.x, t.y - at!.y) < 2.5).length;
    const walled = wallBetween(p.x, p.y) || (!over && wallBetween(cam.x, cam.y));
    cands.push({ p, sc: (walled ? 1000 : 0) + block * 10 + Math.hypot(p.x - pe.x, p.y - pe.y) * 0.01 });
  }
  cands.sort((a, b) => a.sc - b.sc);
  const spot0 = at;
  // The player moved to `p`, the camera turned so the car is ahead (chase, first) or to the right of the player
  // (overhead), the car side-on to the camera, turned half a radian, so the body's length and heading read.
  let heading = 0;
  const stand = (p: { x: number; y: number } | undefined) => {
    if (p && Math.hypot(p.x - pe.x, p.y - pe.y) > 0.3) {
      sim.inject({ pos: p });
      for (let i = 0; i < 20; i++) frame();
      stream();
    }
    pe = player();
    const dx = spot0.x - pe.x, dy = spot0.y - pe.y;
    const want = over ? Math.atan2(dy, dx) : Math.atan2(dx, -dy);
    r.turnCameraBy(Math.atan2(Math.sin(want - open.cam.yaw), Math.cos(want - open.cam.yaw)));
    for (let i = 0; i < 20; i++) frame();
    const yaw = open.cam.yaw;
    heading = Math.atan2(-Math.cos(yaw), Math.sin(yaw)) + Math.PI / 2 + num("turn", 0.5);
  };
  const v = spawnVehicle(sim, ref, at.x, at.y, { dir: 0 })!;
  if (!v) throw new Error(`could not spawn ${ref}`);
  const cards = (open as unknown as { vehicles: { cards: { group: { visible: boolean } } } }).vehicles.cards.group;
  /** Pixels of the whole frame the vehicle layer changes (sum of RGB over 40): how much of the car the camera sees. */
  const seen3 = () => {
    const grab = () => {
      const cv = document.createElement("canvas");
      cv.width = canvas.width;
      cv.height = canvas.height;
      const g = cv.getContext("2d", { willReadFrequently: true })!;
      g.drawImage(canvas, 0, 0);
      return g.getImageData(0, 0, cv.width, cv.height).data;
    };
    r.frame(state(), [], 1, 0);
    const a = grab();
    cards.visible = false;
    r.frame(state(), [], 1, 0);
    const b = grab();
    cards.visible = true;
    let n = 0;
    for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i]! - b[i]!) + Math.abs(a[i + 1]! - b[i + 1]!) + Math.abs(a[i + 2]! - b[i + 2]!) > 40) n++;
    return n;
  };
  const face = () => {
    v.dir = heading;
    sim.syncViews();
    for (let i = 0; i < 4; i++) frame();
  };
  {
    // A camera can lose the car behind a building whose walls the sim's solid test does not reach (first person,
    // wave 4) or behind a prop's card (a crate, a lamp post: overhead in Canyon Heat): every clear spot round the car
    // is tried with the car in place and the one that sees most of it kept.
    let best: { x: number; y: number } | undefined, bestN = -1;
    for (const c of cands) {
      stand(c.p);
      face();
      const n = seen3();
      if (n > bestN) (bestN = n), (best = c.p);
    }
    stand(best);
  }
  face();
  for (let i = 0; i < 60; i++) frame();
  stream();
  const spawnAt = { x: v.x, y: v.y };

  const copy = (): Img => {
    const cv = document.createElement("canvas");
    cv.width = canvas.width;
    cv.height = canvas.height;
    const g = cv.getContext("2d", { willReadFrequently: true })!;
    g.drawImage(canvas, 0, 0);
    const u = g.getImageData(0, 0, cv.width, cv.height).data;
    let bin = "";
    for (let i = 0; i < u.length; i += 0x8000) bin += String.fromCharCode(...u.subarray(i, i + 0x8000));
    return { w: cv.width, h: cv.height, data: btoa(bin) };
  };
  const mine = (e: SimEvent) => e.t === "destruct" && e.id === v.id;
  /** Where the sim had the car when it fired its "wreck" (the blast point), and every move of the car after it. */
  let blastAt: { x: number; y: number } | null = null;
  const moves: { s: number; x: number; y: number; vx: number; vy: number; near: { id: number; ref: string; kind: string; d: number; speed: number }[] }[] = [];
  let lastPos = { x: v.x, y: v.y };
  let simS = 0;
  const track = () => {
    simS += 1 / 60;
    if (!blastAt || Math.hypot(v.x - lastPos.x, v.y - lastPos.y) < 0.02) return;
    lastPos = { x: v.x, y: v.y };
    if (moves.length >= 60) return;
    const near = sim.state.entities.filter((e) => e.id !== v.id && Math.hypot(e.x - v.x, e.y - v.y) < 3.5).map((e) => ({ id: e.id, ref: e.ref, kind: e.kind, d: +Math.hypot(e.x - v.x, e.y - v.y).toFixed(2), speed: +Math.hypot(e.vx, e.vy).toFixed(2) }));
    moves.push({ s: +simS.toFixed(2), x: +v.x.toFixed(2), y: +v.y.toFixed(2), vx: +v.vx.toFixed(2), vy: +v.vy.toFixed(2), near });
  };
  const veh3 = (open as unknown as { vehicles: { showDebris: boolean } }).vehicles;
  window.__strip = {
    /** The sim's damage, down to a stage's share of hp (dented 0.5, smoking 0.2, burning 0); the destruct events it fired. */
    hit: ((stage: "dented" | "smoking" | "burning") => {
      const share = stage === "dented" ? 0.5 : stage === "smoking" ? 0.2 : 0;
      const before = seen.length;
      damageVehicle(sim, v, v.hp - Math.floor(v.maxHp * share), 0, "shot");
      sim.syncViews();
      frame();
      return seen.slice(before).filter(mine);
    }) as never,
    /**
     * Unfrozen, the sim stepped one frame at a time until it fires this car's `destruct` "wreck" (the fuse runs out
     * in the sim, never on a clock here); the canvas is copied on that very frame and on `after` frames after it.
     */
    blast: ((maxFrames: number, after: number) => {
      frozen = false;
      for (let i = 0; i < maxFrames; i++) {
        const ev = frame();
        const d = ev.find((e) => mine(e) && (e as { stage: string }).stage === "wreck");
        if (!d) continue;
        const ex = ev.find((e) => e.t === "explosion" && (e as { source?: number }).source === v.id);
        blastAt = { x: v.x, y: v.y };
        lastPos = { ...blastAt };
        simS = 0;
        const shots = [copy()];
        for (let k = 0; k < after; k++) {
          frame();
          track();
          shots.push(copy());
        }
        frozen = true;
        return { frame: i, tick: sim.state.tick, event: d, explosion: !!ex, at: blastAt, shots };
      }
      frozen = true;
      return null;
    }) as never,
    /** Where the husk is now against the blast point (tiles), and every move the sim made of it since, with what was near. */
    where: (() => ({ x: v.x, y: v.y, spawn: spawnAt, blast: blastAt, d: blastAt ? +Math.hypot(v.x - blastAt.x, v.y - blastAt.y).toFixed(3) : null, moves, lampPost, solidAtSpawn: carClear(v.x, v.y) ? "clear" : "touches a solid" })) as never,
    /** The sim advanced `steps` ticks (1/60 s each), the renderer drawn every `every` of them with their time and events; this car's destruct events on the way, with the seconds into the advance. */
    advance: ((steps: number, every: number) => {
      frozen = false;
      let ev: SimEvent[] = [];
      const got: { stage: string; s: number }[] = [];
      for (let i = 1; i <= steps; i++) {
        sim.step(NO_INPUT);
        track();
        const e = sim.drainEvents();
        seen.push(...e);
        ev.push(...e);
        for (const x of e) if (mine(x)) got.push({ stage: (x as { stage: string }).stage, s: +(i / 60).toFixed(2) });
        if (i % every === 0 || i === steps) {
          r.frame(state(), ev, 1, every / 60);
          ev = [];
        }
      }
      frozen = true;
      return got;
    }) as never,
    run: ((n: number) => {
      for (let i = 0; i < n; i++) frame();
    }) as never,
    freeze: ((on: boolean) => {
      frozen = on;
    }) as never,
    /**
     * The husk's body alone against the same instant without the vehicle layer (dt 0), debris hidden when the
     * layer draws any (`Vehicles3.showDebris`), for the outline measure: the debris lies outside the body.
     */
    body: (() => {
      const had = veh3.showDebris;
      veh3.showDebris = false;
      r.frame(state(), [], 1, 0);
      const a = copy();
      cards.visible = false;
      r.frame(state(), [], 1, 0);
      const b = copy();
      cards.visible = true;
      veh3.showDebris = had;
      r.frame(state(), [], 1, 0);
      return { with: a, without: b };
    }) as never,
    /** One frame (frozen: the world holds still, the renderer's effects run on), then the canvas. */
    shot: (() => {
      frame();
      return copy();
    }) as never,
    /** The same instant drawn with and without the vehicle layer (dt 0): the car's silhouette, and the ground under it. */
    pair: (() => {
      r.frame(state(), [], 1, 0);
      const a = copy();
      cards.visible = false;
      r.frame(state(), [], 1, 0);
      const b = copy();
      cards.visible = true;
      return { with: a, without: b };
    }) as never,
    screen: (() => {
      const c = r.worldToScreen(v.x, v.y);
      let half = 8;
      for (const [ox, oy] of [[1.6, 0], [-1.6, 0], [0, 1.6], [0, -1.6]] as const) {
        const p = r.worldToScreen(v.x + ox, v.y + oy);
        half = Math.max(half, Math.abs(p.x - c.x), Math.abs(p.y - c.y));
      }
      return { x: c.x, y: c.y, half, w: canvas.width, h: canvas.height };
    }) as never,
    info: (() => ({
      veh: ref, kind, id: v.id, at: { x: v.x, y: v.y }, heading, hp: v.hp, maxHp: v.maxHp, alive: v.alive && !v.gone,
      inSim: !!sim.byId.get(v.id), hour: sim.state.open?.clock?.hour, spot, light: +lightAt(v.x, v.y).toFixed(2), lampsLoaded: lamps().length,
      calls: r.info.calls, tick: sim.state.tick,
      // The charred bake as the renderer did it (assets/derive.ts CharStats): its work time, the longest slice one frame paid.
      bake: { ...(r as unknown as { tex: { charStats: object } }).tex.charStats },
    })) as never,
    /** What else is at the car (scripts/wreck-strip.mjs --husk30): vehicles and other entities within 6 tiles, the car's own view, the lamps within 8. */
    near: (() => {
      const me = sim.state.entities.find((e) => e.id === v.id);
      const others = sim.state.entities.filter((e) => e.id !== v.id && Math.hypot(e.x - v.x, e.y - v.y) < 6).map((e) => ({ kind: e.kind, ref: e.ref, d: +Math.hypot(e.x - v.x, e.y - v.y).toFixed(2), flags: e.flags, anim: e.anim }));
      const ls = lamps().filter((l) => Math.hypot(l.x - v.x, l.y - v.y) < 8).map((l) => ({ x: +l.x.toFixed(2), y: +l.y.toFixed(2), h: l.h, r: l.r, d: +Math.hypot(l.x - v.x, l.y - v.y).toFixed(2) }));
      return { car: me ? { x: me.x, y: me.y, anim: me.anim, flags: me.flags } : null, others, lamps: ls, player: (() => { const p = player(); return { x: p.x, y: p.y }; })(), camYaw: open.cam.yaw };
    }) as never,
  };
  window.__ready = true;
}

/**
 * The same flow on the 2D fallback renderer: the car spawned beside the player (whom the 2D camera follows)
 * and damaged in the sim; `ground()` is the canvas before the car was spawned (the world frozen since).
 */
async function main2d(spec: GameSpec, world: BuiltWorld, canvas: HTMLCanvasElement): Promise<void> {
  const bundle = (await (await fetch(`./${q.get("bundle")}`)).json()) as { assets: ResolvedAssets };
  const r = new Renderer2D();
  await r.init({ canvas, spec: { ...spec, meta: { ...spec.meta, render: "2d" as const } }, world, assets: bundle.assets, quality: (q.get("quality") as "high" | "low") ?? "low" });
  r.resize(canvas.clientWidth, canvas.clientHeight, 1);
  const sim = resolveCreateSim()!({ spec, world, seed: spec.meta.seed ?? 1, autostart: true }) as unknown as Game;
  sim.inject({ noTutorial: true, godMode: true, hour: num("hour", 13) });
  let frozen = false;
  let extra = 0;
  const seen: SimEvent[] = [];
  const state = () => ({ ...sim.state, tick: sim.state.tick + extra });
  const frame = (dt = 1 / 60) => {
    if (frozen) extra++;
    else sim.step(NO_INPUT);
    const ev = sim.drainEvents();
    seen.push(...ev);
    r.frame(state(), ev, 1, dt);
    return ev;
  };
  for (let i = 0; i < 60; i++) frame();
  const pe = sim.state.entities.find((e) => e.id === sim.state.player.entity)!;
  const clear = (x: number, y: number) => {
    for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) if (sim.solidAt(x + i * 1.1, y + j * 1.1)) return false;
    return true;
  };
  // Far enough from the player that the blast does not throw the player into the husk (it shoved a husk 1.4 tiles
  // at 3), and the car's whole body clear of solids (a lamp post), as in 3D.
  const d0 = num("dist", 4.5);
  const kindSize = VEHICLE.kind[(spec.vehicles ?? []).find((d) => d.id === q.get("veh"))?.kind as keyof typeof VEHICLE.kind] ?? VEHICLE.kind.car;
  const reach = Math.max(kindSize.w, kindSize.h) / 2 + 0.6;
  const carClear = (x: number, y: number) => {
    for (let i = -reach; i <= reach + 1e-6; i += 0.3)
      for (let j = -reach; j <= reach + 1e-6; j += 0.3) if (i * i + j * j <= reach * reach && sim.solidAt(x + i, y + j)) return false;
    return true;
  };
  let at: { x: number; y: number } | null = null;
  search: for (const rad of [d0, d0 + 1, d0 + 2, d0 + 3, d0 + 5]) {
    for (let k = 0; k < 16; k++) {
      const a = (k * Math.PI) / 8;
      const c = { x: pe.x + Math.cos(a) * rad, y: pe.y + Math.sin(a) * rad };
      if (clear(c.x, c.y) && carClear(c.x, c.y)) {
        at = c;
        break search;
      }
    }
  }
  if (!at) throw new Error("no clear spot near the player");
  frozen = true;
  const copy = (): Img => {
    const cv = document.createElement("canvas");
    cv.width = canvas.width;
    cv.height = canvas.height;
    const g = cv.getContext("2d", { willReadFrequently: true })!;
    g.drawImage(canvas, 0, 0);
    const u = g.getImageData(0, 0, cv.width, cv.height).data;
    let bin = "";
    for (let i = 0; i < u.length; i += 0x8000) bin += String.fromCharCode(...u.subarray(i, i + 0x8000));
    return { w: cv.width, h: cv.height, data: btoa(bin) };
  };
  frame();
  const ground = copy();
  const cars = (spec.vehicles ?? []).filter((v) => v.kind === "car");
  const ref = cars.find((v) => v.id === q.get("veh"))?.id ?? cars[0]!.id;
  const heading = 0.5;
  const v = spawnVehicle(sim, ref, at.x, at.y, { dir: heading })!;
  v.dir = heading;
  sim.syncViews();
  for (let i = 0; i < 30; i++) frame();
  const mine = (e: SimEvent) => e.t === "destruct" && e.id === v.id;
  /** Where the sim had the car when it fired its "wreck" (the blast point), and every move of the car after it. */
  let blastAt: { x: number; y: number } | null = null;
  const moves: { s: number; x: number; y: number; vx: number; vy: number; near: { id: number; ref: string; kind: string; d: number; speed: number }[] }[] = [];
  let lastPos = { x: v.x, y: v.y };
  let simS = 0;
  const track = () => {
    simS += 1 / 60;
    if (!blastAt || Math.hypot(v.x - lastPos.x, v.y - lastPos.y) < 0.02) return;
    lastPos = { x: v.x, y: v.y };
    if (moves.length >= 60) return;
    const near = sim.state.entities.filter((e) => e.id !== v.id && Math.hypot(e.x - v.x, e.y - v.y) < 3.5).map((e) => ({ id: e.id, ref: e.ref, kind: e.kind, d: +Math.hypot(e.x - v.x, e.y - v.y).toFixed(2), speed: +Math.hypot(e.vx, e.vy).toFixed(2) }));
    moves.push({ s: +simS.toFixed(2), x: +v.x.toFixed(2), y: +v.y.toFixed(2), vx: +v.vx.toFixed(2), vy: +v.vy.toFixed(2), near });
  };
  window.__strip = {
    hit: ((stage: "dented" | "smoking" | "burning") => {
      const share = stage === "dented" ? 0.5 : stage === "smoking" ? 0.2 : 0;
      const before = seen.length;
      damageVehicle(sim, v, v.hp - Math.floor(v.maxHp * share), 0, "shot");
      sim.syncViews();
      frame();
      return seen.slice(before).filter(mine);
    }) as never,
    blast: ((maxFrames: number, after: number) => {
      frozen = false;
      for (let i = 0; i < maxFrames; i++) {
        const ev = frame();
        const d = ev.find((e) => mine(e) && (e as { stage: string }).stage === "wreck");
        if (!d) continue;
        const ex = ev.find((e) => e.t === "explosion" && (e as { source?: number }).source === v.id);
        blastAt = { x: v.x, y: v.y };
        lastPos = { ...blastAt };
        simS = 0;
        const shots = [copy()];
        for (let k = 0; k < after; k++) {
          frame();
          track();
          shots.push(copy());
        }
        frozen = true;
        return { frame: i, tick: sim.state.tick, event: d, explosion: !!ex, at: blastAt, shots };
      }
      frozen = true;
      return null;
    }) as never,
    advance: ((steps: number, every: number) => {
      frozen = false;
      let ev: SimEvent[] = [];
      const got: { stage: string; s: number }[] = [];
      for (let i = 1; i <= steps; i++) {
        sim.step(NO_INPUT);
        track();
        const e = sim.drainEvents();
        seen.push(...e);
        ev.push(...e);
        for (const x of e) if (mine(x)) got.push({ stage: (x as { stage: string }).stage, s: +(i / 60).toFixed(2) });
        if (i % every === 0 || i === steps) {
          r.frame(state(), ev, 1, every / 60);
          ev = [];
        }
      }
      frozen = true;
      return got;
    }) as never,
    run: ((n: number) => {
      for (let i = 0; i < n; i++) frame();
    }) as never,
    freeze: ((on: boolean) => {
      frozen = on;
    }) as never,
    shot: (() => {
      frame();
      return copy();
    }) as never,
    pair: (() => null) as never,
    ground: (() => ground) as never,
    screen: (() => {
      const c = r.worldToScreen(v.x, v.y);
      const p = r.worldToScreen(v.x + 1.6, v.y);
      return { x: c.x, y: c.y, half: Math.max(8, Math.abs(p.x - c.x)), w: canvas.width, h: canvas.height };
    }) as never,
    where: (() => ({ x: v.x, y: v.y, blast: blastAt, d: blastAt ? +Math.hypot(v.x - blastAt.x, v.y - blastAt.y).toFixed(3) : null, moves })) as never,
    info: (() => ({ veh: ref, id: v.id, at: { x: v.x, y: v.y }, heading, hp: v.hp, alive: v.alive && !v.gone, inSim: !!sim.byId.get(v.id), tick: sim.state.tick, renderer: "2d" })) as never,
  };
  window.__ready = true;
}

main().catch((e: unknown) => {
  console.error(e);
  window.__error = String((e as Error)?.stack ?? e);
});
