// The player-only motion flow (`motion-check.mjs --flow --out DIR`): a short pass/fail check run
// after each merge. It serves its own harness, makes no model calls and prints one line per step:
//   PASS <step>: <measured value> (band <lo>..<hi>)    or    FAIL <step>: ...
// and exits non-zero when a step fails. Virtual time, as motion-check.mjs: the shell's frame
// function is called with exact 60 Hz timestamps once the scene is set up.
//
// City (open_saltmarrow, chase camera, 3D): the car accelerates (half its top speed early), brakes to
// a stop, turns with a smooth drawn heading and no view flicking at a boundary, slides along a wall
// it glances off, the camera follows without snapping or overshooting, and a crash into a parked car
// pushes it and shakes the camera. Regional top view (top_lanternfox, 2D): the drawn player reaches
// walking speed within 6 frames and stops within 6 frames of the key's release.
//
// Bands: the parity table (packages/sim/src/parity/driving.test.ts DRIVING) for the sim's driving,
// MOTION (src/render3d/open/smooth.ts) and the after numbers in docs/feedback/streams/c-mechanics/
// motion-after.md, with a margin, for what is drawn.
import { createRequire } from "node:module";
import { existsSync } from "node:fs";
import { mkdir } from "node:fs/promises";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";
import { serve } from "./serve.mjs";
import { installProbe } from "./motion-probe.mjs";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const arg = (name, def) => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : def;
};
const out = arg("out", "/tmp/gen-motion-flow");
const port = Number(arg("port", "5191"));
const DEG = 180 / Math.PI;
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

/** The bands. */
const BAND = {
  /** DRIVING.t50OfT99: half of top speed within this share of the time to 99%. */
  t50OfT99: [0.2, 0.35],
  /** DRIVING.brakeTravel: the footbrake stops within this many seconds of travel at top speed. */
  brakeTravel: [0, 1],
  /** MOTION.maxDrawnTurn is 9 degrees a frame at 60 Hz; a step above it is a snap. */
  drawnStep: [0, 9.5],
  /** A view shown, left and shown again within 6 frames (flicking at a boundary). */
  viewFlicks: [0, 0],
  /** DRIVING.glanceKept is 0.6 at 30 degrees after 1 s; the flow's glance is shallower and measured over half a second. */
  glanceKept: [0.5, 1.2],
  /** Largest camera yaw change in one frame (after: 5.3 outside crashes, 8.2 with them; a snap is tens of degrees). */
  camStep: [0, 10],
  /** Chase camera behind the vehicle's heading in a steady turn, mean degrees (before 99, after 11.5 to 12). */
  camLag: [0, 20],
  /** Cruising at a 50 Hz display: frames that repeat a position or jump ahead (before 10 and 10 of 49). */
  judder50: [0, 0],
  /** Camera past the vehicle's heading after a turn ends (after: 0). */
  overshoot: [0, 2],
  /** The parked car moves at least this far (tiles) within half a second of the hit. */
  pushed: [0.2, 50],
  /** Camera trauma right after the crash (the sim's shake event on a crash of the player's vehicle). */
  shake: [0.05, 1],
  /** Regional top view: frames to walking speed and to a stop, as drawn. */
  walkStart: [0, 6],
  walkStop: [0, 6],
};

const results = [];
const report = (step, value, band, unit = "", note = "") => {
  const ok = value !== null && Number.isFinite(value) && value >= band[0] && value <= band[1];
  const v = value === null || !Number.isFinite(value) ? "none" : `${Math.round(value * 1000) / 1000}${unit}`;
  const line = `${ok ? "PASS" : "FAIL"} ${step}: ${v} (band ${band[0]}..${band[1]})${note ? ` ${note}` : ""}`;
  results.push(ok);
  console.log(line);
};

await mkdir(out, { recursive: true });
const dist = join(root, "dev/dist/open3d");
if (!existsSync(join(dist, "open_saltmarrow.json"))) execFileSync("npx", ["tsx", "scripts/build-open3d.ts", "open_saltmarrow"], { cwd: root, stdio: "inherit" });
await import("./build-dev.mjs");
const server = await serve(port);
const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });

/** Open the player page, confirm the title and intro, and return helpers on it. */
async function open(url, camera) {
  const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
  page.on("pageerror", (e) => console.log("   [page]", e.message.slice(0, 200)));
  if (camera) await page.addInitScript((m) => { const g = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return String(k).startsWith("gx.camera:") ? m : g.call(this, k); }; }, camera);
  await page.goto(`http://localhost:${port}/player.html?${url}`);
  const ctl = (fn, a) => page.evaluate(fn, a);
  await page.waitForFunction(() => document.querySelector("[data-gen-player]")?.__genPlayer?.state, null, { timeout: 300000 });
  await page.waitForFunction(() => !!document.querySelector("[data-gen-player]")?.__genPlayer?.renderer, null, { timeout: 300000, polling: 500 });
  for (let i = 0; i < 40; i++) {
    const s = await ctl(() => { const c = document.querySelector("[data-gen-player]").__genPlayer; return { mode: c.state?.mode, dlg: !!c.state?.dialogue }; });
    if (s.mode === "playing" && !s.dlg) break;
    await page.keyboard.press(s.dlg ? "KeyE" : "Enter");
    await page.waitForTimeout(700);
  }
  await page.focus("[data-gen-player]", { timeout: 300000 });
  const held = new Set();
  const keys = async (list) => {
    for (const k of [...held]) if (!list.includes(k)) (await page.keyboard.up(k), held.delete(k));
    for (const k of list) if (!held.has(k)) (await page.keyboard.down(k), held.add(k));
  };
  /** Run n frames of 60 Hz; `until` (a frame record test) stops early. Returns the records. */
  const run = (n, phase, opts = {}) => ctl(([n, phase, last]) => {
    const M = window.__motion;
    M.phase = phase;
    const recs = [];
    for (let i = 0; i < n; i++) recs.push(M.frame(1000 / 60, last && i === n - 1));
    return recs;
  }, [n, phase, !!opts.shot]);
  const virtual = async (vid, kind) => {
    await ctl(() => { window.requestAnimationFrame = () => 0; });
    await page.waitForTimeout(400);
    await ctl(installProbe, [vid, kind]);
  };
  return { page, ctl, keys, run, virtual, inject: (i) => ctl((x) => document.querySelector("[data-gen-player]").__genPlayer.sim.inject(x), i) };
}

try {
  // ------------------------------------------------------------------ city, chase camera
  const t0 = Date.now();
  const city = await open("bundle=../open3d/open_saltmarrow&renderer=3d", "chase");
  const { ctl, keys, run, inject, page } = city;
  await inject({ noTutorial: true, godMode: true, wanted: 0, hour: 12, clearEnemies: true });
  const vehicle = await ctl(() => document.querySelector("[data-gen-player]").__genPlayer.spec.vehicles.find((v) => v.kind === "car").id);
  // The longest clear straight run of road (as motion-check.mjs picks it).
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
  /** Put the player in a new car `along` tiles down the run, facing along it; returns its id or null. */
  const place = (road, side, along = 2) => ctl(([from, to, side, along, veh]) => {
    const c = document.querySelector("[data-gen-player]").__genPlayer;
    const L = Math.hypot(to.x - from.x, to.y - from.y);
    const ux = (to.x - from.x) / L, uy = (to.y - from.y) / L;
    c.sim.inject({ pos: { x: from.x + ux * along - uy * side, y: from.y + uy * along + ux * side } });
    c.sim.inject({ vehicle: veh });
    const id = c.state.open?.vehicle?.entity;
    if (window.__motion && id !== undefined) window.__motion.veh = id;
    const v = c.state.entities.find((e) => e.id === id);
    return v && Math.cos(v.dir) * ux + Math.sin(v.dir) * uy > 0.7 ? id : null;
  }, [road.a, road.b, side, along, vehicle]);
  let road = null, side = 0, car = null;
  found: for (road of roads) for (side of [0, 1.5, -1.5, 2.5, -2.5]) if ((car = await place(road, side)) !== null) break found;
  if (car === null) throw new Error("could not put the player in a car facing along a road");
  await page.waitForFunction(() => {
    const o = document.querySelector("[data-gen-player]")?.__genPlayer?.renderer?.open;
    return !!o && o.pending(o.cam.fx, o.cam.fy) === 0;
  }, null, { timeout: 600000, polling: 500 });
  await page.waitForTimeout(1000);
  await city.virtual(car, "3d");
  const shot = (name) => page.screenshot({ path: join(out, `motion-flow-${name}.png`), timeout: 240000 });
  await run(20, "warm");

  // 1. Accelerate from rest.
  await keys(["KeyW"]);
  const acc = await run(300, "accel", { shot: true });
  await shot("accelerate");
  const top = acc.at(-1).maxSpeed || Math.max(...acc.map((r) => r.speed));
  const t50 = acc.findIndex((r) => r.speed >= top * 0.5), t99 = acc.findIndex((r) => r.speed >= top * 0.99);
  report("accelerate", t50 >= 0 && t99 > 0 ? t50 / t99 : null, BAND.t50OfT99, "", `of the time to 99% (${t50} and ${t99} frames, top ${top.toFixed(1)} tiles/s)`);

  // 2. Brake to a stop.
  await keys(["KeyS"]);
  const brk = [];
  for (let i = 0; i < 12 && !(brk.length && Math.abs(brk.at(-1).speed) < 0.3); i++) brk.push(...(await run(15, "brake")));
  await keys([]);
  const stopAt = brk.findIndex((r) => Math.abs(r.speed) < 0.3);
  const travel = stopAt >= 0 ? Math.hypot(brk[stopAt].sx - acc.at(-1).sx, brk[stopAt].sy - acc.at(-1).sy) : null;
  report("brake", travel === null ? null : travel / top, BAND.brakeTravel, " s of top-speed travel", `(stopped in ${travel?.toFixed(1)} tiles, ${stopAt} frames)`);

  // 2b. Cruising at a 50 Hz display: every frame draws the car one frame's travel further on.
  await place(road, side);
  await keys(["KeyW"]);
  const j50 = await ctl(() => {
    const M = window.__motion;
    M.phase = "judder";
    const recs = [];
    for (let i = 0; i < 200; i++) recs.push(M.frame(1000 / 50, false));
    return recs.slice(150);
  });
  await keys([]);
  const st = j50.slice(1).map((r, i) => Math.hypot(r.dx - j50[i].dx, r.dy - j50[i].dy));
  const mst = st.reduce((s, x) => s + x, 0) / st.length;
  report("50 Hz display: repeated or skipped frames", st.filter((x) => x < mst * 0.5 || x > mst * 1.5).length, BAND.judder50, "", `of ${st.length} cruising`);
  await run(1, "judder");

  // 3. Turn: from a fresh start, gather speed, full lock left, then straight.
  await place(road, side);
  await keys(["KeyW"]);
  const turn = [...(await run(80, "run-up"))];
  await keys(["KeyW", "KeyA"]);
  turn.push(...(await run(70, "turn", { shot: true })));
  await shot("turn");
  await keys(["KeyW"]);
  const settle = await run(40, "settle");
  turn.push(...settle);
  await keys([]);
  let step = 0, flicks = 0;
  const views = [];
  for (let i = 1; i < turn.length; i++) step = Math.max(step, Math.abs(wrap(turn[i].dd - turn[i - 1].dd)) * DEG);
  for (const r of turn) if (r.sprite !== undefined) {
    const v = `${r.sprite}${r.flip ? "m" : ""}`;
    if (!views.length || views.at(-1).v !== v) views.push({ v, f: r.f });
  }
  for (let i = 2; i < views.length; i++) if (views[i].v === views[i - 2].v && views[i].f - views[i - 2].f <= 6) flicks++;
  report("turn: drawn heading step", step, BAND.drawnStep, " deg/frame");
  report("turn: view flicks", flicks, BAND.viewFlicks, "", `(${views.length - 1} view changes)`);

  // 4. The camera: largest yaw change in a frame over the turn, and overshoot after it.
  let camStep = 0;
  for (let i = 1; i < turn.length; i++) camStep = Math.max(camStep, Math.abs(wrap(turn[i].cyaw - turn[i - 1].cyaw)) * DEG);
  const tr = turn.filter((r) => r.phase === "turn").slice(20);
  const lagSign = Math.sign(tr.reduce((s, r) => s + wrap(r.cyaw - r.sd), 0) || 1);
  let over = 0;
  for (let i = 0; i < settle.length; i++) {
    if (i > 0 && Math.abs(wrap(settle[i].sd - settle[i - 1].sd)) > 0.3 / DEG) break;
    over = Math.max(over, -lagSign * wrap(settle[i].cyaw - settle[i].sd) * DEG);
  }
  if (process.env.FLOW_DEBUG) console.log("   camera steps", JSON.stringify(turn.slice(1).map((r, i) => [r.f, r.phase, +(Math.abs(wrap(r.cyaw - turn[i].cyaw)) * DEG).toFixed(1), +(wrap(r.sd - turn[i].sd) * DEG).toFixed(1)]).filter((x) => x[2] > 3)));
  report("camera: largest yaw step", camStep, BAND.camStep, " deg/frame");
  const lag = tr.length ? tr.reduce((s, r) => s + Math.abs(wrap(r.cyaw - r.sd)), 0) / tr.length * DEG : null;
  report("camera: lag behind the heading in the turn", lag, BAND.camLag, " deg");
  report("camera: overshoot", over, BAND.overshoot, " deg");

  // 5. A glancing hit on a wall: start 1.8 tiles from the wall at the side of the run, gather speed
  // along it, turn toward it for a moment and hold straight until the car touches it.
  const walls = await ctl(([from, to]) => {
    const c = document.querySelector("[data-gen-player]").__genPlayer;
    const L = Math.hypot(to.x - from.x, to.y - from.y);
    const ux = (to.x - from.x) / L, uy = (to.y - from.y) / L;
    const out = [];
    for (const sgn of [1, -1]) {
      // Lateral distance to the first solid tile, sampled along the first 30 tiles of the run.
      let near = 99;
      for (let along = 4; along <= 30; along += 2) {
        for (let d = 0.5; d < 20; d += 0.25) {
          const x = from.x + ux * along - uy * sgn * d, y = from.y + uy * along + ux * sgn * d;
          if (c.sim.solidAt(x, y)) {
            near = Math.min(near, d);
            break;
          }
        }
      }
      out.push({ sgn, near });
    }
    return out.sort((p, q) => p.near - q.near);
  }, [road.a, road.b]);
  let glance = null;
  if (process.env.FLOW_DEBUG) console.log("   walls", JSON.stringify(walls));
  for (const w of walls) {
    if (w.near > 19 || w.near < 2) continue;
    const placed = await place(road, w.sgn * Math.max(0, w.near - 1.8));
    if (process.env.FLOW_DEBUG) console.log("   glance placed", placed);
    if (placed === null) continue;
    const k = w.sgn > 0 ? "KeyD" : "KeyA";
    await keys(["KeyW"]);
    const recs = [...(await run(50, "glance"))];
    await keys(["KeyW", k]);
    recs.push(...(await run(8, "glance")));
    await keys(["KeyW"]);
    // Contact: a crash event against a wall, or (a touch under the crash speed raises none) the
    // heading swinging back toward the run with no steering held.
    const steered = recs.at(-1).sd;
    let hit = -1;
    for (let i = 0; i < 10 && hit < 0; i++) {
      const before = await ctl(() => window.__motion.events.length);
      const more = await run(10, "glance");
      recs.push(...more);
      hit = await ctl((b) => {
        const M = window.__motion;
        return M.events.slice(b).find((x) => x.t === "crash" && x.id === M.veh && !x.other)?.f ?? -1;
      }, before);
      if (hit < 0) hit = more.find((r) => Math.abs(wrap(r.sd - steered)) * DEG > 5)?.f ?? -1;
    }
    if (process.env.FLOW_DEBUG) console.log("   glance run", JSON.stringify(recs.filter((r, i) => i % 5 === 0).map((r) => [r.f, r.speed.toFixed(1), (r.sd * DEG).toFixed(0), r.sx.toFixed(1), r.sy.toFixed(1)])));
    if (hit < 0) continue;
    recs.push(...(await run(30, "glance", { shot: true })));
    const at = recs.findIndex((r) => r.f === hit);
    // The speed just before the touch, and the least speed over the half second after it.
    const pre = recs[Math.max(0, at - 3)];
    const v0 = Math.abs(pre.speed);
    // ...up to anything else it runs into (a car parked at the kerb further on).
    const other = await ctl(([h, m]) => window.__motion.events.find((e) => e.t === "crash" && e.f > h && (e.id === m || e.other === m) && e.other)?.f ?? Infinity, [hit, await ctl(() => window.__motion.veh)]);
    const win = recs.slice(at, at + 30).filter((r) => r.f < other);
    const kept = win.length ? Math.min(...win.map((r) => Math.abs(r.speed))) / Math.max(0.01, v0) : null;
    const runDir = Math.atan2(road.b.y - road.a.y, road.b.x - road.a.x);
    let swing = 0;
    for (let i = Math.max(1, at - 5); i < Math.min(recs.length, at + 30); i++) swing = Math.max(swing, Math.abs(wrap(recs[i].dd - recs[i - 1].dd)) * DEG);
    glance = { kept, v0, swing, into: Math.abs(wrap(steered - runDir)) * DEG, turned: Math.abs(wrap(recs.at(-1).sd - steered)) * DEG };
    await shot("glance");
    break;
  }
  await keys([]);
  report("glance along a wall: speed kept", glance ? glance.kept : null, BAND.glanceKept, "", glance ? `(from ${glance.v0.toFixed(1)} tiles/s at ${glance.into.toFixed(0)} degrees to the wall, heading swung ${glance.turned.toFixed(0)} degrees)` : "(no wall touched)");
  report("glance along a wall: drawn heading step", glance ? glance.swing : null, BAND.drawnStep, " deg/frame");

  // 6. A crash into a parked car: park one down the road, then drive another into it.
  // The scene is set up in real time, so a passing car can get between the two now and then: when the first
  // run-up misses, park a fresh pair and try once more before calling it a failure.
  let parked = -1, mine = -1, hitF = -1;
  let crash = [];
  for (let attempt = 0; attempt < 2 && hitF < 0; attempt++) {
    await keys([]);
    if (attempt) await run(30, "ram");
    parked = await place(road, side, 26);
    mine = await place(road, side, 2);
    if (process.env.FLOW_DEBUG) console.log("   ram", parked, mine, "attempt", attempt + 1);
    await ctl(([m, p]) => { window.__motion.veh = m; window.__motion.track = p; }, [mine, parked]);
    crash = [];
    await keys(["KeyW"]);
    for (let i = 0; i < 24 && hitF < 0; i++) {
      // Steer at the parked car.
      const r = (await run(1, "ram"))[0];
      crash.push(r);
      if (r.tx !== undefined) {
        const want = Math.atan2(r.ty - r.sy, r.tx - r.sx), off = wrap(want - r.sd);
        await keys(Math.abs(off) < 0.05 ? ["KeyW"] : ["KeyW", off < 0 ? "KeyA" : "KeyD"]);
      }
      crash.push(...(await run(9, "ram")));
      hitF = await ctl(([m, p]) => window.__motion.events.find((e) => e.t === "crash" && ((e.id === m && e.other === p) || (e.id === p && e.other === m)))?.f ?? -1, [mine, parked]);
    }
  }
  await keys([]);
  const after = await run(30, "ram", { shot: true });
  await shot("crash");
  crash.push(...after);
  const at = crash.find((r) => r.f === hitF);
  const end = crash.at(-1);
  const pushed = at && at.tx !== undefined && end.tx !== undefined ? Math.hypot(end.tx - at.tx, end.ty - at.ty) : null;
  const trauma = Math.max(0, ...crash.filter((r) => r.f >= hitF && r.f < hitF + 6).map((r) => r.trauma ?? 0));
  const shakeEv = await ctl((f) => window.__motion.events.some((e) => e.t === "shake" && Math.abs(e.f - f) <= 1), hitF);
  report("crash into a parked car: pushed", hitF < 0 ? null : pushed, BAND.pushed, " tiles");
  report("crash into a parked car: camera shake", hitF < 0 ? null : trauma, BAND.shake, "", `(shake event ${shakeEv ? "seen" : "missing"})`);
  await page.close();
  console.log(`   city: ${Math.round((Date.now() - t0) / 1000)} s`);

  // ------------------------------------------------------------------ regional top view
  const t1 = Date.now();
  const top2 = await open("game=top_lanternfox&renderer=2d", "");
  const pid = await top2.ctl(() => document.querySelector("[data-gen-player]").__genPlayer.state.player.entity);
  await top2.inject({ godMode: true, clearEnemies: true });
  await top2.virtual(pid, "top");
  await top2.run(20, "warm");
  let walk = null;
  for (const k of ["KeyD", "KeyA", "KeyS", "KeyW"]) {
    await top2.keys([k]);
    const go = await top2.run(40, "walk");
    await top2.keys([]);
    const stop = await top2.run(20, "stop", { shot: true });
    const sp = (rs) => rs.map((r, i) => (i ? Math.hypot(r.dx - rs[i - 1].dx, r.dy - rs[i - 1].dy) * 60 : 0));
    const v = sp(go);
    const steady = v.slice(25).reduce((s, x) => s + x, 0) / v.slice(25).length;
    if (!(steady > 1)) continue;
    const vs = sp([go.at(-1), ...stop]).slice(1);
    walk = { start: v.findIndex((x) => x >= steady * 0.9), stop: vs.findIndex((x) => x <= steady * 0.05) + 1, steady, k };
    break;
  }
  await top2.page.screenshot({ path: join(out, "motion-flow-walk.png"), timeout: 240000 });
  report("top view: frames to walking speed", walk?.start ?? null, BAND.walkStart, "", walk ? `(${walk.steady.toFixed(2)} tiles/s, key ${walk.k})` : "(could not walk)");
  report("top view: frames to a stop", walk ? walk.stop : null, BAND.walkStop);
  await top2.page.close();
  console.log(`   top view: ${Math.round((Date.now() - t1) / 1000)} s`);
} catch (e) {
  console.log(`FAIL flow: ${e.message}`);
  results.push(false);
} finally {
  await browser.close();
  server.close();
}
const failed = results.filter((r) => !r).length;
console.log(`${failed ? "FAIL" : "PASS"} motion flow: ${results.length - failed} of ${results.length} steps passed; screenshots in ${out}`);
process.exit(failed ? 1 : 0);
