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
 *   inside=1   the vehicle stands where the player is and is the player's own (`open.vehicle`), facing
 *              the camera's way: first person sits inside it (the renderer hides the own vehicle)
 * The page exposes window.__wreck = { stage(name), run(frames), perf(frames), info() }, and for the
 * open3d rest (feedback.ts): vflags(bits) on the vehicle (Flag.Owned), pflags(bits) on the player
 * (statuses, Flag.Sneaking), drive(frames) moves the vehicle along its heading with a skid event
 * every few frames, place(block, dx, dy) shows a block placed beside the player (renderer-side
 * edits), event(ev) feeds one event to the renderer.
 */
import { Flag, NO_INPUT, type BuiltWorld, type EntityView, type GameSpec, type ResolvedAssets, type SimEvent, type SimState } from "@gen/spec";
import { Renderer3D } from "../src/render3d";
import { replaceRetiredFiles } from "../src/assets/retired";
import { resolveBuildWorld, resolveCreateSim } from "../src/player/deps";
import { CHAR_BUDGET_MS, charCanvas, type CharStats } from "../src/assets/derive";

type THREE_Mesh = { material: { visible: boolean }; geometry: { getAttribute(n: string): unknown } };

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
      // For scripts/state-flow.mjs (the pixel proof): see the bottom of main().
      heading?(h?: number): number;
      hide?(on: boolean): void;
      legacy?(on: boolean): void;
      screen?(): { x: number; y: number; half: number; w: number; h: number };
      grab?(box: { x: number; y: number; w: number; h: number }, n?: number, gap?: number): { w: number; h: number; data: string };
      debug?(): Record<string, unknown> | null;
      yaw?(): number;
      snap?(width: number): string;
      freeze?(on: boolean): void;
      pair?(box: { x: number; y: number; w: number; h: number }): { w: number; h: number; with: string; without: string };
      bake?(): Record<string, unknown>;
      fireCover?(n: number, gap: number, thr: number): { flat: number[][]; mirrored: number[][]; flames: number; mirroredFlames: number };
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
  await r.init({ canvas, spec, world, assets: replaceRetiredFiles(bundle.assets), quality });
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
  const inside = q.get("inside") === "1";
  let at = { x: pe.x + d0, y: pe.y };
  if (!inside) search: for (const rad of [d0, d0 + 1, d0 + 2, d0 + 3.5, d0 + 5]) {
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
  const want = inside ? r.open!.cam.yaw : over ? Math.atan2(dy, dx) : Math.atan2(dx, -dy);
  if (inside) at = { x: pe.x, y: pe.y };
  r.turnCameraBy(Math.atan2(Math.sin(want - r.open!.cam.yaw), Math.cos(want - r.open!.cam.yaw)));
  for (let i = 0; i < 20; i++) {
    sim.step(NO_INPUT);
    r.frame(sim.state, sim.drainEvents(), 1, 1 / 60);
  }
  const yaw = r.open!.cam.yaw;
  const fwd = { x: Math.sin(yaw), y: -Math.cos(yaw) };
  let heading = inside ? Math.atan2(fwd.y, fwd.x) : Math.atan2(fwd.y, fwd.x) + Math.PI / 2 + num("turn", 0.5);
  let hidden = false;
  const old = q.get("old") === "1";

  let stage: Stage = "intact";
  let vflags = 0, pflags = 0;
  const placed: number[] = [];
  let pending: SimEvent[] = [];
  const maxHp = 100;
  const fake = (): EntityView | null => {
    if ((stage === "blast" && old) || !def || hidden) return null;
    const dead = stage === "blast" || stage === "wreck";
    const hp = stage === "intact" ? 100 : stage === "dented" ? 50 : stage === "smoking" ? 20 : 0;
    const flags = (stage === "burning" ? Flag.Wrecking : dead ? Flag.Wrecked : 0) | vflags | (inside && !dead ? Flag.Driving : 0);
    return {
      id: FAKE, kind: "vehicle", ref: def.id, x: at.x, y: at.y, z: 0, vx: 0, vy: 0, w: 2, h: 1, facing: 1, dir: heading,
      anim: dead ? "dead" : "idle", animT: 0, hp, maxHp, flags, hurtT: -1, scale: 1, telegraphs: [], variant: "", light: 0,
    };
  };
  // `frozen`: the world (traffic, people, the clock) stops while the renderer and its effects run on,
  // so a pixel comparison sees the vehicle and its effects only. The tick still advances.
  let frozen = false;
  let extra = 0;
  const state = (): SimState => {
    let s = sim.state;
    if (pflags) s = { ...s, entities: s.entities.map((e) => (e.id === s.player.entity ? { ...e, flags: e.flags | pflags } : e)) };
    if (placed.length && s.open) {
      const ed = s.open.edits ?? { rev: 0, cells: [] };
      s = { ...s, open: { ...s.open, edits: { rev: ed.rev + 1000 + placed.length, cells: [...ed.cells, ...placed] } } };
    }
    const f = fake();
    if (inside && f && s.open && f.flags & Flag.Driving)
      s = { ...s, open: { ...s.open, vehicle: { entity: FAKE, ref: def.id, name: def.id, kind: def.kind, hp: f.hp, maxHp, speed: 0, maxSpeed: 10, owned: true, weapon: "" } } };
    return f ? { ...s, tick: s.tick + extra, entities: [...s.entities, f] } : { ...s, tick: s.tick + extra };
  };
  const frame = () => {
    if (frozen) extra++;
    else sim.step(NO_INPUT);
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
      const pl = sim.state.entities.find((e) => e.id === sim.state.player.entity);
      return { veh: def.id, kind: def.kind, at, heading, camera: camera ?? "default", player: pl ? r.worldToScreen(pl.x, pl.y) : null, scorch: sc ? { n: sc.pool.items.length, visible: sc.mesh.visible, a: sc.pool.items.map((i) => +i.cur.toFixed(2)) } : null };
    },
  };
  // The pixel proof's hooks. `grab` steps n frames, `gap` apart, copying the canvas region right after
  // each render (the drawing buffer is not preserved) and returns their per-pixel mean as RGBA base64.
  const veh = (r.open as unknown as { vehicles: { debug(id: number): Record<string, unknown> | null } }).vehicles;
  let unpatch: (() => void) | null = null;
  // A canvas region copied right after a render (the drawing buffer is not preserved past the task).
  const copy = (box: { x: number; y: number; w: number; h: number }): Uint8ClampedArray => {
    const cv = document.createElement("canvas");
    cv.width = box.w;
    cv.height = box.h;
    const g = cv.getContext("2d", { willReadFrequently: true })!;
    g.drawImage(canvas, box.x, box.y, box.w, box.h, 0, 0, box.w, box.h);
    return g.getImageData(0, 0, box.w, box.h).data;
  };
  const b64 = (u: Uint8Array | Uint8ClampedArray): string => {
    let bin = "";
    for (let i = 0; i < u.length; i += 0x8000) bin += String.fromCharCode(...u.subarray(i, i + 0x8000));
    return btoa(bin);
  };
  Object.assign(window.__wreck!, {
    heading(h?: number) {
      if (h !== undefined) heading = h;
      return heading;
    },
    hide(on: boolean) {
      hidden = on;
    },
    // The negative control: the burnt body drawn from the legacy single-view wreck slot, as before
    // this round. Patches this page's vehicle layer instance only; the renderer's code is unchanged.
    legacy(on: boolean) {
      unpatch?.();
      unpatch = null;
      if (!on) return;
      const v = veh as unknown as { burntBody(c: unknown, dt: number): unknown; slotFrames(k: string, dir: boolean): { frames: unknown[]; len: number } | null };
      const orig = v.burntBody;
      v.burntBody = function (this: typeof v, c: unknown, dt: number) {
        const f = this.slotFrames(`vehicle:_wreck_${def.kind === "heavy" ? "heavy" : def.kind === "bike" ? "bike" : "car"}`, false);
        if (!f) return orig.call(this, c, dt);
        return ((c as { burnt: unknown }).burnt = { source: "single", frames: f.frames, len: f.len });
      };
      unpatch = () => {
        v.burntBody = orig;
      };
    },
    screen() {
      const c = r.worldToScreen(at.x, at.y);
      // Half the box: the farthest of the vehicle's corners (and a car's height above them) on screen, padded.
      let half = 8;
      for (const [ox, oy] of [[1.6, 0], [-1.6, 0], [0, 1.6], [0, -1.6]] as const) {
        const p = r.worldToScreen(at.x + ox, at.y + oy);
        half = Math.max(half, Math.abs(p.x - c.x), Math.abs(p.y - c.y));
      }
      return { x: c.x, y: c.y, half, w: canvas.width, h: canvas.height };
    },
    grab(box: { x: number; y: number; w: number; h: number }, n = 1, gap = 1) {
      const acc = new Float32Array(box.w * box.h * 4);
      for (let k = 0; k < n; k++) {
        for (let i = 0; i < gap; i++) frame();
        const d = copy(box);
        for (let i = 0; i < d.length; i++) acc[i] += d[i]!;
      }
      const out = new Uint8Array(acc.length);
      for (let i = 0; i < acc.length; i++) out[i] = Math.round(acc[i]! / n);
      return { w: box.w, h: box.h, data: b64(out) };
    },
    freeze(on: boolean) {
      frozen = on;
    },
    // The same instant drawn twice with no time passing (dt 0): with the vehicle layer's cards and
    // without them. Their difference is the vehicle's drawn silhouette, free of smoke and traffic. The
    // debris round a husk (Vehicles3.showDebris, cards of the same layer) is left out of both: the
    // heading is the body's, not the pieces' lying round it.
    pair(box: { x: number; y: number; w: number; h: number }) {
      const cards = (veh as unknown as { cards: { group: { visible: boolean } } }).cards.group;
      const v3 = veh as unknown as { showDebris?: boolean };
      const had = v3.showDebris;
      v3.showDebris = false;
      r.frame(state(), [], 1, 0);
      const a = copy(box);
      cards.visible = false;
      r.frame(state(), [], 1, 0);
      const b = copy(box);
      cards.visible = true;
      v3.showDebris = had;
      return { w: box.w, h: box.h, with: b64(a), without: b64(b) };
    },
    debug: () => veh.debug(FAKE),
    // Review 5 f8: the charred bake's cost. `syncMs`: the whole sheet baked at once, as it was done on
    // the frame a vehicle first burnt (median of three); `stats`: the bake as the renderer now does it,
    // queued at smoking and spread over frames (the longest slice one frame paid, its total, frames).
    bake() {
      const c = (veh as unknown as { cars: Map<number, { frames: { tex: { image: CanvasImageSource & { width: number; height: number } } }[] | null }> }).cars.get(FAKE);
      const img = c?.frames?.[0]?.tex.image;
      const stats = (r as unknown as { tex: { charStats: CharStats } }).tex.charStats;
      if (!img) return { sheet: null, stats: { ...stats }, budgetMs: CHAR_BUDGET_MS };
      const ts: number[] = [];
      for (let i = 0; i < 3; i++) {
        const t0 = performance.now();
        charCanvas(img, { seed: 1 });
        ts.push(performance.now() - t0);
      }
      ts.sort((a, b) => a - b);
      return { sheet: `${img.width}x${img.height}`, syncMs: +ts[1]!.toFixed(2), stats: { ...stats, maxPumpMs: +stats.maxPumpMs.toFixed(2), lastBakeMs: +stats.lastBakeMs.toFixed(2) }, budgetMs: CHAR_BUDGET_MS };
    },
    // The painted flames' coverage (scripts/state-flow.mjs "painted fire mirror"): at n instants, `gap`
    // frames apart, the same instant (dt 0) drawn with the fire flipbook layer and without it, once with
    // every flame unmirrored and once with the normal mirroring; the pixels the layer changed by more
    // than `thr` (sum of RGB) on the whole canvas, and the light it added (sum of RGB differences / 255:
    // flames are bright-blended and overlap, so a lost flame shows in the light more than in the pixel
    // count). Each instant gives [pixels, light]. A mirrored flame must add what an unmirrored one does.
    fireCover(n: number, gap: number, thr: number) {
      const fa = (r.open as unknown as { fxArt: { mirror: boolean; fire: { mesh: THREE_Mesh; count: number } } }).fxArt;
      const mat = fa.fire.mesh.material;
      const all = { x: 0, y: 0, w: canvas.width, h: canvas.height };
      const cover = (): number[] => {
        r.frame(state(), [], 1, 0);
        const a = copy(all);
        mat.visible = false;
        r.frame(state(), [], 1, 0);
        const b = copy(all);
        mat.visible = true;
        let c = 0, e = 0;
        for (let i = 0; i < a.length; i += 4) {
          const d = Math.abs(a[i]! - b[i]!) + Math.abs(a[i + 1]! - b[i + 1]!) + Math.abs(a[i + 2]! - b[i + 2]!);
          if (d > thr) c++;
          e += d;
        }
        return [c, Math.round(e / 255)];
      };
      const flat: number[][] = [], mirrored: number[][] = [];
      let flames = 0, mirroredFlames = 0;
      for (let k = 0; k < n; k++) {
        for (let i = 0; i < gap; i++) frame();
        fa.mirror = false;
        flat.push(cover());
        fa.mirror = true;
        mirrored.push(cover());
        flames = fa.fire.count;
        const w = (fa.fire.mesh.geometry.getAttribute("aPos") as unknown as { getW(i: number): number });
        mirroredFlames = 0;
        for (let i = 0; i < flames; i++) if (w.getW(i) < 0) mirroredFlames++;
      }
      return { flat, mirrored, flames, mirroredFlames };
    },
    yaw: () => r.open!.cam.yaw,
    // One frame, then the whole canvas as a WebP data URL `width` pixels wide (quality 0.7).
    snap(width: number) {
      frame();
      const cv = document.createElement("canvas");
      cv.width = width;
      cv.height = Math.round((canvas.height * width) / canvas.width);
      cv.getContext("2d")!.drawImage(canvas, 0, 0, cv.width, cv.height);
      return cv.toDataURL("image/webp", 0.7);
    },
  });
  // Streaming done around the camera before the first shot.
  for (let i = 0; i < 400 && r.open && r.open.pending(r.open.cam.fx, r.open.cam.fy) > 0; i++) frame();
  window.__ready = true;
}

main().catch((e: unknown) => {
  console.error(e);
  window.__error = String((e as Error)?.stack ?? e);
});
