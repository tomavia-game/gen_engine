// Motion as a player sees it: drive an open-world city game in the real player shell (<GamePlayer>,
// the real sim, world, renderer and keyboard input) in headless Chromium and measure, per render
// frame, what was simulated and what was drawn: the vehicle's sim pose, its drawn pose (the
// interpolated position, the drawn heading and, with directional art, which of the views was
// used), and the camera. Prints a JSON report and a markdown table:
//
//   - heading jumps: frames where the vehicle's apparent heading on screen changes by more than
//     10 degrees in one frame (a directional sprite stepping between its views, a snap), per second,
//     and the largest single step, during a steady turn and a slalom;
//   - position jitter: RMS of the second difference of the drawn position (and of the camera) per
//     frame while cruising straight, absolute and relative to the travel per frame; frames that
//     showed nearly the same position twice ("dup") or jumped ahead ("skip"), at a 60 Hz display
//     and at simulated 144 Hz and 50 Hz displays;
//   - camera: yaw error against the vehicle's heading in a steady turn (mean, max), overshoot after
//     the turn, RMS of the camera yaw's second difference;
//   - input delay: frames from a keydown to the first sim step that sees it and to the first frame
//     where the drawn vehicle (or, in first person, the camera) responds.
//
// VIRTUAL TIME. Software WebGL draws a frame in hundreds of milliseconds, so real frame times
// would measure the build machine. Once the car is placed the script stops the shell's
// requestAnimationFrame loop and calls the shell's own frame function with exact virtual
// timestamps (1000/60 ms apart, or 1000/144, 1000/50): the fixed-step clock, the interpolation
// alpha and every smoothing in the renderer see a perfect display of that rate. GL drawing is
// skipped on frames that are not captured (it does not change any pose). Key events are real
// (Playwright's keyboard) and land between two frames, as they do in a browser.
//
// Usage (one browser at a time on the build machine):
//   scripts/heavy.sh --browser node packages/runtime/scripts/motion-check.mjs --game open_saltmarrow
//   scripts/heavy.sh --browser node packages/runtime/scripts/motion-check.mjs --bundle /path/heat-run.json
// Options: --views chase,first,overhead,2d (default all four), --seed N (default the spec's),
//   --vehicle <id> (default the game's first car), --out DIR (report files),
//   --label before|after (file names), --strips DIR (a 12-frame strip of the slalom per view as WebP),
//   --rates 60,144,50 (display rates for the cruise judder pass), --size 960x540, --port 5189,
//   --raw (also write every frame record of each view).
// A bundle is any JSON with `spec` and `assets` (a published game's bundle); its art is loaded
// from the repo's library (assets.base is rewritten to /library/).
import { createRequire } from "node:module";
import { existsSync, readFileSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { basename, join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";
import { serve } from "./serve.mjs";
import { summarise, table } from "./motion-metrics.mjs";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const arg = (name, def) => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : def;
};
const bundleArg = arg("bundle", "");
let game = arg("game", "open_saltmarrow");
const views = arg("views", "chase,first,overhead,2d").split(",");
const out = arg("out", "/tmp/gen-motion");
const label = arg("label", "run");
const stripsDir = arg("strips", "");
const rates = arg("rates", "60,144,50").split(",").map(Number);
const [W, H] = arg("size", "960x540").split("x").map(Number);
const port = Number(arg("port", "5189"));
const vehicleArg = arg("vehicle", "");

await mkdir(out, { recursive: true });
if (stripsDir) await mkdir(stripsDir, { recursive: true });
const distDir = join(root, "dev/dist/open3d");
await mkdir(distDir, { recursive: true });
if (bundleArg) {
  // A published bundle: the same spec and art slots, the art read from the repo's library.
  const b = JSON.parse(readFileSync(bundleArg, "utf8"));
  game = basename(bundleArg).replace(/\.json$/, "").replace(/[^a-z0-9]+/gi, "_");
  await writeFile(join(distDir, `${game}.json`), JSON.stringify({ spec: b.spec, assets: { ...b.assets, base: "/library/" } }));
} else if (!existsSync(join(distDir, `${game}.json`))) {
  execFileSync("npx", ["tsx", "scripts/build-open3d.ts", game], { cwd: root, stdio: "inherit" });
}
const spec = JSON.parse(readFileSync(join(distDir, `${game}.json`), "utf8")).spec;
const seed = Number(arg("seed", String(spec.meta.seed)));
// A car by default (a bike throws its rider in a crash, which would end the drive).
const vehicle = vehicleArg || spec.vehicles?.find((v) => v.kind === "car")?.id || spec.open?.startVehicle;
if (!vehicle) throw new Error("this game has no vehicle to drive");

await import("./build-dev.mjs");
const server = await serve(port);
const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const report = { game, seed, vehicle, label, size: `${W}x${H}`, virtualTime: true, views: {} };

/** The drive, in frames at 60 Hz (scaled for other rates). Keys are pressed before the phase's first frame. */
const PLAN = [
  { phase: "warm", frames: 30, keys: [] },
  { phase: "accel", frames: 180, keys: ["KeyW"] },
  { phase: "cruise", frames: 60, keys: ["KeyW"] },
  { phase: "turn", frames: 180, keys: ["KeyW", "KeyA"] },
  { phase: "settle", frames: 60, keys: ["KeyW"] },
  ...Array.from({ length: 8 }, (_, i) => ({ phase: "slalom", frames: 30, keys: ["KeyW", i % 2 ? "KeyA" : "KeyD"] })),
  { phase: "handbrake", frames: 45, keys: ["KeyW", "KeyA", "Space"] },
  { phase: "brake", frames: 150, keys: ["KeyS"], until: "stopped" },
  { phase: "rest", frames: 30, keys: [] },
];
/** The strip: 12 frames across the third slalom switch (6 before it, 6 after). */
const STRIP_AT = { phase: "slalom", segment: 2, from: 24, n: 12 };

try {
  for (const view of views) {
    const t0 = Date.now();
    const page = await browser.newPage({ viewport: { width: W, height: H } });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
    const camera = view === "2d" ? "" : view;
    if (camera) await page.addInitScript((m) => { const g = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return String(k).startsWith("gx.camera:") ? m : g.call(this, k); }; }, camera);
    await page.goto(`http://localhost:${port}/player.html?bundle=../open3d/${game}&seed=${seed}&renderer=${view === "2d" ? "2d" : "3d"}`);
    const ctl = (fn, a) => page.evaluate(fn, a);
    await page.waitForFunction(() => document.querySelector("[data-gen-player]")?.__genPlayer?.state, null, { timeout: 300000 });
    for (let i = 0; i < 40; i++) {
      const s = await ctl(() => { const c = document.querySelector("[data-gen-player]").__genPlayer; return { mode: c.state?.mode, dlg: !!c.state?.dialogue }; });
      if (s.mode === "playing" && !s.dlg) break;
      await page.keyboard.press(s.dlg ? "KeyE" : "Enter");
      await page.waitForTimeout(700);
    }
    await page.focus("[data-gen-player]", { timeout: 300000 });
    const inject = (i) => ctl((x) => document.querySelector("[data-gen-player]").__genPlayer.sim.inject(x), i);
    await inject({ noTutorial: true, godMode: true, wanted: 0, hour: 12, clearEnemies: true });

    // The road with the longest clear straight run (no solid tile on the line), started at that end.
    const roads = await ctl(() => {
      const c = document.querySelector("[data-gen-player]").__genPlayer;
      const a = c.builtWorld.areas.open;
      const g = a.open.roads;
      const ray = (p, q) => {
        const len = Math.hypot(q.x - p.x, q.y - p.y), ux = (q.x - p.x) / len, uy = (q.y - p.y) / len;
        let d = 2;
        while (d < 400) {
          const x = p.x + ux * d, y = p.y + uy * d;
          if (x < 2 || y < 2 || x > a.w - 2 || y > a.h - 2 || c.sim.solidAt(x, y) || c.sim.solidAt(x - uy * 1.5, y + ux * 1.5) || c.sim.solidAt(x + uy * 1.5, y - ux * 1.5)) break;
          d += 0.5;
        }
        return d;
      };
      const all = [];
      for (const e of g.edges) {
        if (e.kind !== "avenue" && e.kind !== "street") continue;
        const A = g.nodes[e.a], B = g.nodes[e.b];
        for (const [p, q] of [[A, B], [B, A]]) all.push({ len: ray(p, q), a: { x: p.x, y: p.y }, b: { x: q.x, y: q.y } });
      }
      return all.sort((u, v) => v.len - u.len).slice(0, 12);
    });
    const place = async (from, to, side) => {
      // Two tiles in from the end of the clear run; `side` tiles across it (the lane decides the heading).
      const L = Math.hypot(to.x - from.x, to.y - from.y);
      const ux = (to.x - from.x) / L, uy = (to.y - from.y) / L;
      const p = { x: from.x + ux * 2 - uy * side, y: from.y + uy * 2 + ux * side };
      await inject({ pos: p });
      await inject({ vehicle });
      await page.waitForTimeout(300);
      return ctl(([tx, ty]) => {
        const c = document.querySelector("[data-gen-player]").__genPlayer;
        const id = c.state.open?.vehicle?.entity;
        const v = c.state.entities.find((e) => e.id === id);
        return v ? { id, ahead: Math.cos(v.dir) * (tx - v.x) + Math.sin(v.dir) * (ty - v.y) } : null;
      }, [to.x, to.y]);
    };
    // The longest clear run on which the car can be put facing along it (its lane decides the heading).
    let car = null, side = 0, road = null;
    found: for (road of roads) {
      for (side of [0, 1.5, -1.5, 2.5, -2.5]) {
        car = await place(road.a, road.b, side);
        if (car && car.ahead > 0) break found;
      }
    }
    if (!car || car.ahead <= 0) throw new Error(`${view}: could not put the player in a ${vehicle} facing along the road`);
    console.log(view, "road: clear run of", road.len.toFixed(0), "tiles");
    // Streaming and art catch up in real time before the clock is taken over.
    await page.waitForFunction(() => {
      const r = document.querySelector("[data-gen-player]")?.__genPlayer?.renderer;
      const o = r?.open;
      return !!r && (!o || o.pending(o.cam.fx, o.cam.fy) === 0);
    }, null, { timeout: 600000, polling: 500 });
    await page.waitForTimeout(1500);

    await ctl(() => {
      // Virtual time: the shell's frame loop stops; the script calls its frame function itself.
      window.requestAnimationFrame = () => 0;
    });
    await page.waitForTimeout(400);
    await ctl(([vid, kind]) => {
      const c = document.querySelector("[data-gen-player]").__genPlayer;
      const r = c.renderer;
      const sim = c.sim;
      const M = (window.__motion = { T: 1e6, f: 0, frames: [], steps: [], events: [], adds: [], veh: vid, phase: "warm", seg: 0, kind });
      c.last = M.T;
      const step0 = sim.step.bind(sim);
      sim.step = (inp) => {
        M.steps.push({ f: M.f, tick: sim.state.tick, mx: inp.moveX, my: inp.moveY, b: inp.buttons });
        step0(inp);
      };
      const drain0 = sim.drainEvents.bind(sim);
      sim.drainEvents = () => {
        const ev = drain0();
        for (const e of ev) if (e.t === "crash" || e.t === "destruct" || (e.t === "vehicle" && e.state !== "horn")) M.events.push({ f: M.f, t: e.t, id: e.id, state: e.state, speed: e.speed });
        return ev;
      };
      // GL drawing is skipped unless a frame is captured; nothing it does changes a pose.
      // 3D: the renderer's own render(). 2D: Pixi's render of the stage only (chunk textures are
      // baked with the same call to other targets and must still be drawn).
      if (kind === "2d") {
        const pixi = r.r;
        const render0 = pixi.render.bind(pixi);
        let on = true;
        pixi.render = (x, ...rest) => (on || x !== r.stage ? render0(x, ...rest) : undefined);
        M.draw = (v) => (on = v);
      } else {
        M.draw = (on) => {
          if (on) delete r.render;
          else r.render = () => {};
        };
      }
      M.draw(false);
      const cards = r.open?.vehicles?.cards;
      if (cards) {
        const add0 = cards.add.bind(cards);
        cards.add = (tex, o) => {
          M.adds.push(o);
          add0(tex, o);
        };
      }
      const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
      M.frame = (ms, capture) => {
        M.T += ms;
        M.adds.length = 0;
        const t0 = sim.state.tick;
        const o = r.open;
        // The yaw the vehicles are drawn against this frame (they sync before the camera moves).
        const syncYaw = o ? o.cam.yaw : 0;
        if (capture) M.draw(true);
        c.frame(M.T);
        if (capture) M.draw(false);
        const s = c.state;
        const v = s.entities.find((e) => e.id === M.veh);
        const rec = { f: M.f, phase: M.phase, seg: M.seg, ms, tick: s.tick, steps: s.tick - t0, speed: s.open?.vehicle?.speed ?? 0, driving: !!s.open?.vehicle };
        if (v) Object.assign(rec, { sx: v.x, sy: v.y, sd: v.dir });
        if (kind === "2d") {
          const p = r.cur?.open?.vehiclePose?.(M.veh);
          if (p) Object.assign(rec, { dx: p.x, dy: p.y, dd: p.dir, app: p.dir });
          Object.assign(rec, { cx: r.cam.x, cy: r.cam.y });
        } else {
          const car = o.vehicles.cars.get(M.veh);
          if (car) {
            Object.assign(rec, { dx: car.x, dy: car.y, dd: car.dir });
            const add = M.adds.find((a) => a.x === car.x && a.y === car.y);
            const i = add && car.frames ? car.frames.findIndex((fr) => fr.uv === add.uv) : -1;
            // Apparent heading on screen, camera-relative (0 toward the viewer, positive to screen right):
            // the drawn view's sector for directional art, else the drawn heading against the camera.
            const fx = Math.sin(syncYaw), fy = -Math.cos(syncYaw), rx = Math.cos(syncYaw), ry = Math.sin(syncYaw);
            const hx = Math.cos(car.dir), hy = Math.sin(car.dir);
            const cont = Math.atan2(hx * rx + hy * ry, -(hx * fx + hy * fy));
            if (i >= 0) Object.assign(rec, { sprite: i, flip: add.flip, app: (add.flip ? -1 : 1) * i * (Math.PI / 4), rel: cont });
            else Object.assign(rec, { app: add ? cont : null, rel: cont });
          }
          const cam = o.cam.cam;
          const e = cam.matrixWorld.elements;
          Object.assign(rec, { cx: cam.position.x, cy: cam.position.z, cz: cam.position.y, cyaw: Math.atan2(-e[10], -e[8]), rigYaw: o.cam.yaw, mode: o.cam.mode });
        }
        M.frames.push(rec);
        M.f++;
        return rec;
      };
      M.wrap = wrap;
      // The strip: thumbnails of captured frames on one canvas.
      M.strip = null;
      M.snap = (n) => {
        const tw = 320, th = Math.round((320 * c.canvas.height) / c.canvas.width);
        if (!M.strip) {
          M.strip = document.createElement("canvas");
          M.strip.width = tw * 4;
          M.strip.height = th * Math.ceil(n / 4);
          M.k = 0;
        }
        const g = M.strip.getContext("2d");
        const x = (M.k % 4) * tw, y = Math.floor(M.k / 4) * th;
        g.drawImage(c.canvas, x, y, tw, th);
        g.fillStyle = "rgba(0,0,0,0.6)";
        g.fillRect(x, y, 30, 16);
        g.fillStyle = "#fff";
        g.font = "12px sans-serif";
        g.fillText(String(M.k + 1), x + 6, y + 12);
        M.k++;
      };
    }, [car.id, view === "2d" ? "2d" : "3d"]);

    const held = new Set();
    const setKeys = async (keys) => {
      for (const k of [...held]) if (!keys.includes(k)) (await page.keyboard.up(k), held.delete(k));
      for (const k of keys) if (!held.has(k)) (await page.keyboard.down(k), held.add(k));
    };
    const run = (n, ms, phase, seg, capture) => ctl(([n, ms, phase, seg, cap]) => {
      const M = window.__motion;
      M.phase = phase;
      M.seg = seg;
      let last = null;
      for (let i = 0; i < n; i++) {
        // A capture started in one call carries on into the next (it spans the switch).
        if (cap && i === cap.from) M.capLeft = cap.n;
        const c = M.capLeft > 0;
        last = M.frame(ms, c);
        if (c) M.snap(cap?.n ?? 12), M.capLeft--;
      }
      return last;
    }, [n, ms, phase, seg, capture ?? null]);
    const keyAt = {};
    let seg = 0;
    for (const p of PLAN) {
      const s = p.phase === "slalom" ? seg++ : 0;
      if (!(p.phase in keyAt)) keyAt[p.phase] = await ctl(() => window.__motion.f);
      await setKeys(p.keys);
      const cap = stripsDir && p.phase === STRIP_AT.phase && s === STRIP_AT.segment ? { from: STRIP_AT.from, n: STRIP_AT.n } : null;
      if (p.until === "stopped") {
        for (let i = 0; i < p.frames; i += 10) {
          const r = await run(10, 1000 / 60, p.phase, s, null);
          if (Math.abs(r.speed) < 0.4) break;
        }
      } else await run(p.frames, 1000 / 60, p.phase, s, cap);
    }
    await setKeys([]);
    const main = await ctl(() => {
      const M = window.__motion;
      return { frames: M.frames, steps: M.steps, events: M.events };
    });
    if (stripsDir) {
      const data = await ctl(() => window.__motion.strip?.toDataURL("image/webp", 0.72));
      if (data) {
        const file = join(stripsDir, `motion-${game}-${view}-${label}.webp`);
        await writeFile(file, Buffer.from(data.split(",")[1], "base64"));
        console.log("strip:", file);
      }
    }
    // Judder at other display rates: the same straight run again from the start of the road.
    const judder = {};
    for (const hz of rates) {
      const again = await ctl(async ([from, to, v, side]) => {
        const c = document.querySelector("[data-gen-player]").__genPlayer;
        const M = window.__motion;
        const L = Math.hypot(to.x - from.x, to.y - from.y);
        const ux = (to.x - from.x) / L, uy = (to.y - from.y) / L;
        const p = { x: from.x + ux * 2 - uy * side, y: from.y + uy * 2 + ux * side };
        c.sim.inject({ pos: p });
        c.sim.inject({ vehicle: v });
        M.veh = c.state.open?.vehicle?.entity;
        M.frames = [];
        M.steps = [];
        return M.veh;
      }, [road.a, road.b, vehicle, side]);
      if (again === undefined) continue;
      const ms = 1000 / hz;
      const k = hz / 60;
      await run(Math.round(30 * k), ms, "warm", 0);
      const kAt = await ctl(() => window.__motion.f);
      await setKeys(["KeyW"]);
      await run(Math.round(180 * k), ms, "accel", 0);
      await run(Math.round(60 * k), ms, "cruise", 0);
      await setKeys([]);
      const r = await ctl(() => ({ frames: window.__motion.frames, steps: window.__motion.steps }));
      judder[hz] = { ...r, keyAt: { accel: kAt } };
    }
    report.views[view] = summarise({ view, main: { ...main, keyAt }, judder });
    if (process.argv.includes("--raw")) await writeFile(join(out, `motion-${game}-${label}-${view}-frames.json`), JSON.stringify({ ...main, keyAt }));
    report.views[view].errors = [...new Set(errors)].slice(0, 5);
    report.views[view].seconds = Math.round((Date.now() - t0) / 1000);
    console.log(view, JSON.stringify(report.views[view]));
    await page.close();
  }
} finally {
  await browser.close();
  server.close();
}
const stem = join(out, `motion-${game}-${label}`);
await writeFile(`${stem}.json`, JSON.stringify(report, null, 1));
await writeFile(`${stem}.md`, table(report));
console.log(table(report));
console.log("wrote", `${stem}.json`, `${stem}.md`);
