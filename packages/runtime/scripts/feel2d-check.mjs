import { createRequire } from "node:module";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { serve } from "./serve.mjs";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const { createSim } = await import("@gen/sim");
const { DT, SIDE_FEEL_MODELS, SIDE_FEEL_MODEL_IDS, TOP_FEEL_MODELS, TOP_FEEL_MODEL_IDS } = await import("@gen/spec");
const { FIXTURES } = await import("@gen/spec/fixtures");
const { courseSpec, courseStep, courseWorld } = await import("../dev/course.ts");

const arg = (name, def) => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : def;
};
const out = arg("out", "/tmp/gen-feel2d");
const port = Number(arg("port", "5196"));
const W = Number(arg("w", "960")), H = Number(arg("h", "540"));
const only = arg("models", "").split(",").filter(Boolean);
const FRAME = 16;
const FOE_AT = 9;
const CLOSE = { w: 320, h: 220 };
const VIEWS = {
  side: { game: "side_emberwake", abilities: "dash", ids: SIDE_FEEL_MODEL_IDS, names: SIDE_FEEL_MODELS },
  top: { game: "top_lanternfox", abilities: "dash", ids: TOP_FEEL_MODEL_IDS, names: TOP_FEEL_MODELS },
};
const views = arg("view", "side,top").split(",");

await mkdir(out, { recursive: true });
if (!process.argv.includes("--nobuild")) await import("./build-dev.mjs");
const server = await serve(port);
const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const faults = [];

async function open(view, model, foe) {
  const v = VIEWS[view];
  const ctx = await browser.newContext({ viewport: { width: W, height: H } });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => faults.push(`${model}: ${e.message}`));
  await page.clock.install();
  const feel = model === "none" ? "" : `&feel=${model}`;
  await page.goto(`http://localhost:${port}/player.html?game=${v.game}&world=course&seed=1&abilities=${v.abilities}${feel}${foe === null ? "" : `&foe=${foe}`}`);
  await page.waitForFunction(() => document.querySelector("[data-gen-player]")?.__genPlayer?.renderer && window.__course?.steps.length > 0, null, { timeout: 180000 });
  for (let i = 0; i < 40; i++) {
    if ((await page.evaluate(() => window.__course.steps.at(-1).mode)) === "playing") break;
    await page.keyboard.press("Enter");
    await page.waitForTimeout(200);
  }
  await page.waitForTimeout(1500);
  for (let i = 0; ; i++) {
    try {
      await page.clock.pauseAt(new Date((await page.evaluate(() => Date.now())) + 3000));
      break;
    } catch (e) {
      if (i > 4) throw e;
    }
  }
  await page.evaluate(() => {
    const r = document.querySelector("[data-gen-player]").__genPlayer.renderer;
    window.__frames = [];
    const draw = r.r.render.bind(r.r);
    r.r.render = () => {};
    window.__draw = () => draw(r.stage);
    const frame = r.frame.bind(r);
    r.frame = (state, events, alpha, dt) => {
      frame(state, events, alpha, dt);
      const id = state.player?.entity ?? -1;
      const p = r.entities.pos(id, alpha);
      const g = r.entities.gfx.get(id);
      window.__frames.push({ tick: state.tick, cx: r.cam.x, cy: r.cam.y, sx: r.cam.sx, sy: r.cam.sy, rot: r.cam.rot, dip: r.cam.dip, across: r.cam.viewW, px: p?.x ?? 0, py: p?.y ?? 0, sq: g?.sq ?? 0, parts: r.fx.ps.count });
    };
  });
  const marks = {};
  const shots = {};
  const close = {};
  let seen = await page.evaluate(() => window.__course.steps.length);
  const api = {
    page, marks, shots, close,
    step: (n = 1) => page.clock.runFor(FRAME * n),
    now: async () => {
      const n = await page.evaluate((from) => {
        const steps = window.__course.steps;
        const st = document.querySelector("[data-gen-player]").__genPlayer.sim.state;
        const foe = st.entities.find((e) => e.kind === "enemy");
        return { ...steps.at(-1), events: steps.slice(from).flatMap((q) => q.events), steps: steps.length, foe: foe ? { x: foe.x, y: foe.y } : null, me: st.player.entity };
      }, seen);
      seen = n.steps;
      return n;
    },
    mark: async (name) => {
      marks[name] = await page.evaluate(() => ({ step: window.__course.steps.length, frame: window.__frames.length }));
    },
    shot: async (name) => {
      await page.evaluate(() => window.__draw());
      shots[name] = (await page.screenshot({ timeout: 120000 })).toString("base64");
      const f = await page.evaluate(() => window.__frames.at(-1));
      const scale = W / f.across;
      const x = W / 2 + (f.px - f.cx) * scale - CLOSE.w / 2, y = H / 2 + (f.py - f.cy) * scale - CLOSE.h * 0.7;
      const clip = { x: Math.max(0, Math.min(W - CLOSE.w, x)), y: Math.max(0, Math.min(H - CLOSE.h, y)), width: CLOSE.w, height: CLOSE.h };
      close[name] = (await page.screenshot({ timeout: 120000, clip })).toString("base64");
    },
    until: async (test, most = 240) => {
      for (let i = 0; i < most; i++) {
        await api.step();
        if (test(await api.now())) return true;
      }
      return false;
    },
    done: async () => {
      const log = await page.evaluate(() => ({ course: window.__course, frames: window.__frames }));
      await ctx.close();
      return { ...log, marks, shots, close };
    },
  };
  await api.step(20);
  return api;
}

const GROUND = 2;
const grounded = (s) => (s.flags & GROUND) !== 0;

async function moveRun(view, model) {
  const a = await open(view, model, null);
  const k = a.page.keyboard;
  await a.mark("run");
  await k.down("ArrowRight");
  await a.step(30);
  await a.mark("runEarly");
  await a.step(110);
  await a.shot("run");
  await a.mark("stop");
  await k.up("ArrowRight");
  await a.step(90);
  await a.mark("turn");
  await k.down("ArrowRight");
  await a.step(90);
  await k.up("ArrowRight");
  await k.down("ArrowLeft");
  await a.mark("turned");
  await a.step(80);
  await k.up("ArrowLeft");
  await a.step(90);
  await k.down("ArrowRight");
  await a.step(3);
  await k.up("ArrowRight");
  await a.step(70);
  if (view === "side") {
    await a.mark("jump");
    await k.down("Space");
    await a.until((s) => !grounded(s), 20);
    await a.until((s) => s.vy >= 0, 120);
    await a.shot("apex");
    await a.until((s) => grounded(s), 200);
    await a.mark("land");
    await k.up("Space");
    for (let i = 0; i < 4; i++) {
      await a.shot(`land${i}`);
      await a.step(2);
    }
    await a.step(70);
    await a.mark("hop");
    await k.down("Space");
    await a.step(3);
    await k.up("Space");
    await a.until((s) => !grounded(s), 20);
    await a.until((s) => grounded(s), 200);
    await a.step(50);
    await a.mark("long");
    await k.down("ArrowRight");
    await a.step(80);
    await k.down("Space");
    await a.until((s) => !grounded(s), 20);
    await a.until((s) => grounded(s), 200);
    await a.mark("longEnd");
    await k.up("Space");
    await k.up("ArrowRight");
    await a.step(90);
    await a.mark("drift");
    await k.down("ArrowRight");
    await a.step(80);
    await k.down("Space");
    await a.until((s) => !grounded(s), 20);
    await k.up("ArrowRight");
    await a.mark("driftFree");
    await a.until((s) => grounded(s), 200);
    await a.mark("driftEnd");
    await k.up("Space");
    await a.step(90);
  }
  await a.mark("dash");
  await k.down("ShiftLeft");
  await a.step(3);
  await k.up("ShiftLeft");
  await a.step(4);
  await a.shot("dash");
  await a.step(100);
  await a.mark("end");
  return a.done();
}

async function hitRun(view, model) {
  const a = await open(view, model, FOE_AT);
  const k = a.page.keyboard;
  const held = new Set();
  const hold = async (keys) => {
    for (const key of [...held]) if (!keys.includes(key)) {
      await k.up(key);
      held.delete(key);
    }
    for (const key of keys) if (!held.has(key)) {
      await k.down(key);
      held.add(key);
    }
  };
  const toward = (s, slack) => {
    const dx = s.foe.x - s.x, dy = view === "top" ? s.foe.y - s.y : 0;
    const keys = [];
    if (Math.abs(dx) > slack) keys.push(dx > 0 ? "ArrowRight" : "ArrowLeft");
    if (Math.abs(dy) > slack) keys.push(dy > 0 ? "ArrowDown" : "ArrowUp");
    return keys;
  };
  const facing = (s) => {
    const dx = s.foe.x - s.x, dy = view === "top" ? s.foe.y - s.y : 0;
    return Math.abs(dx) >= Math.abs(dy) ? (dx > 0 ? "ArrowRight" : "ArrowLeft") : dy > 0 ? "ArrowDown" : "ArrowUp";
  };
  await a.mark("approach");
  let hurt = false;
  for (let i = 0; i < 700 && !hurt; i++) {
    const s = await a.now();
    hurt = s.events.some((e) => e.t === "player_hurt");
    if (hurt || !s.foe) break;
    await hold(toward(s, 0.2));
    await a.step();
  }
  await a.mark("hurt");
  await hold([]);
  await a.step(2);
  await a.shot("hurt");
  await a.step(70);
  let struck = false;
  for (let i = 0; i < 500 && !struck; i++) {
    const s = await a.now();
    if (!s.foe) break;
    const far = Math.hypot(s.foe.x - s.x, view === "top" ? s.foe.y - s.y : 0) > 1.5;
    if (far) {
      await hold(toward(s, 0.5));
      await a.step();
      continue;
    }
    await hold([facing(s)]);
    await a.step(2);
    await hold([]);
    await k.down("KeyJ");
    await a.step(2);
    await k.up("KeyJ");
    for (let j = 0; j < 24 && !struck; j++) {
      await a.step();
      const n = await a.now();
      struck = n.events.some((e) => e.t === "hit" && e.source === n.me);
    }
  }
  await hold([]);
  await a.mark("hit");
  await a.step(1);
  await a.shot("hit");
  await a.step(60);
  await a.mark("end");
  const log = await a.done();
  return { ...log, hurt, struck };
}

function replay(view, model, foe, log) {
  const v = VIEWS[view];
  const spec = courseSpec(FIXTURES[v.game], model === "none" ? null : model, v.abilities.split(","));
  const sim = createSim({ spec, world: courseWorld(spec, foe), seed: log.course.seed, balance: log.course.balance ?? undefined });
  let same = 0;
  for (const s of log.course.steps) {
    sim.step(s.f);
    sim.drainEvents();
    const n = courseStep(sim, s.f);
    for (const key of ["tick", "mode", "x", "y", "vx", "vy", "flags", "hp"]) {
      if (n[key] !== s[key]) return { same, of: log.course.steps.length, first: `tick ${s.tick} ${key}: page ${s[key]}, replay ${n[key]}` };
    }
    same++;
  }
  return { same, of: log.course.steps.length, first: "" };
}

const speed = (s, view) => (view === "side" ? Math.abs(s.vx) : Math.hypot(s.vx, s.vy));

function movement(view, log) {
  const S = log.course.steps, F = log.frames, M = log.marks;
  const seg = (from, to) => S.slice(M[from].step, M[to].step);
  const run = seg("run", "stop");
  const full = Math.max(...run.map((s) => speed(s, view)));
  const first = run.findIndex((s) => s.f.moveX > 0);
  const at95 = run.findIndex((s) => speed(s, view) >= 0.95 * full);
  const top = run.findIndex((s) => speed(s, view) >= 0.999 * full);
  const stop = seg("stop", "turn");
  const free = stop.findIndex((s) => s.f.moveX === 0);
  const rest = stop.findIndex((s, i) => i > free && speed(s, view) < 0.02);
  const turned = seg("turned", "dash").slice(0, 80);
  const back = turned.findIndex((s) => s.f.moveX < 0);
  const round = turned.findIndex((s) => s.vx <= -0.9 * turned.reduce((m, q) => Math.max(m, -q.vx), 0));
  const m = {
    full, toFull: (at95 - first) * DT, toTop: (top - first) * DT, startDist: run[at95].x - run[Math.max(0, first - 1)].x,
    stopTime: (rest - free) * DT, stopDist: stop[rest].x - stop[Math.max(0, free - 1)].x, turnTime: (round - back) * DT,
  };
  if (view === "side") {
    const jump = seg("jump", "hop");
    const up = jump.findIndex((s) => !grounded(s));
    const down = jump.findIndex((s, i) => i > up && grounded(s));
    const y0 = jump[Math.max(0, up - 1)].y;
    m.apex = Math.max(...jump.slice(up, down).map((s) => y0 - s.y));
    m.air = (down - up) * DT;
    const hop = seg("hop", "long");
    const hu = hop.findIndex((s) => !grounded(s));
    const hd = hop.findIndex((s, i) => i > hu && grounded(s));
    m.hopApex = Math.max(...hop.slice(hu, hd).map((s) => hop[Math.max(0, hu - 1)].y - s.y));
    const long = seg("long", "drift");
    const lu = long.findIndex((s) => !grounded(s));
    const ld = long.findIndex((s, i) => i > lu && grounded(s));
    m.longJump = long[ld].x - long[Math.max(0, lu - 1)].x;
    const drift = seg("drift", "dash");
    const du = drift.findIndex((s) => !grounded(s));
    const dd = drift.findIndex((s, i) => i > du && grounded(s));
    m.letGoJump = drift[dd].x - drift[Math.max(0, du - 1)].x;
    const lf = F.slice(M.land.frame, M.land.frame + 14);
    m.dip = Math.max(...lf.map((f) => f.dip ?? 0));
    m.squash = Math.max(...lf.map((f) => -f.sq));
    const before = F[Math.max(0, M.land.frame - 2)].parts;
    m.dust = Math.max(...lf.map((f) => f.parts)) - before;
  }
  const dash = seg("dash", "end");
  const d0 = dash.findIndex((s) => s.events.some((e) => e.t === "move_fx" && e.fx === "dash"));
  m.dashDist = Math.hypot(dash[dash.length - 1].x - dash[0].x, dash[dash.length - 1].y - dash[0].y);
  m.dashFast = dash.filter((s) => speed(s, view) > full * 1.15).length * DT;
  m.dashRest = (dash.findIndex((s, i) => i > d0 + 2 && speed(s, view) < 0.02) - d0) * DT;
  const runFrames = F.slice(M.run.frame, M.stop.frame);
  const early = F[M.runEarly.frame];
  m.across = F[F.length - 1].across;
  m.leadEarly = early.cx - early.px;
  m.lead = runFrames[runFrames.length - 1].cx - runFrames[runFrames.length - 1].px;
  const sf = F.slice(M.stop.frame, M.turn.frame);
  let still = 0;
  for (let i = 1; i < sf.length; i++) if (Math.abs(sf[i].cx - sf[i - 1].cx) > 0.002) still = i;
  m.camRest = still * (FRAME / 1000);
  return m;
}

function impact(view, log) {
  const S = log.course.steps, F = log.frames, M = log.marks;
  const m = {};
  const hi = S.findIndex((s) => s.events.some((e) => e.t === "player_hurt"));
  if (hi >= 0) {
    const near = S.slice(hi, hi + 3).flatMap((s) => s.events);
    m.hurtPause = Math.max(0, ...near.filter((e) => e.t === "hitstop").map((e) => e.ticks)) * DT;
    m.hurtShake = Math.max(0, ...near.filter((e) => e.t === "shake").map((e) => e.amount));
    const after = S.slice(hi, hi + 70);
    m.knock = Math.max(...after.map((s) => Math.hypot(s.x - S[hi].x, s.y - S[hi].y)));
    const hf = F.slice(M.hurt.frame, M.hurt.frame + 40);
    m.hurtCam = Math.max(...hf.map((f) => Math.hypot(f.sx, f.sy)));
    m.hurtTilt = (Math.max(...hf.map((f) => Math.abs(f.rot))) * 180) / Math.PI;
  }
  const me = S.findIndex((s, i) => i > hi + 3 && s.events.some((e) => e.t === "hit"));
  if (me >= 0) {
    const near = S.slice(me, me + 3).flatMap((s) => s.events);
    m.hitPause = Math.max(0, ...near.filter((e) => e.t === "hitstop").map((e) => e.ticks)) * DT;
    m.hitShake = Math.max(0, ...near.filter((e) => e.t === "shake").map((e) => e.amount));
    const sw = S.slice(Math.max(0, me - 30), me + 1);
    const at = sw.findLastIndex((s) => s.events.some((e) => e.t === "attack"));
    const from = sw[Math.max(0, at - 1)];
    m.lunge = at >= 0 ? Math.hypot(sw[sw.length - 1].x - from.x, sw[sw.length - 1].y - from.y) : 0;
  }
  return m;
}

const ROWS = {
  side: [
    ["full", "Top running speed, tiles a second", 2], ["toFull", "Time to reach 95% of it from standing, s", 2], ["startDist", "Ground covered by then, tiles", 2],
    ["stopTime", "Time to stop after letting go, s", 2], ["stopDist", "Slide after letting go, tiles", 2], ["turnTime", "Time to be running the other way after reversing, s", 2],
    ["apex", "Height of a held jump, tiles", 2], ["air", "Time in the air on a held jump, s", 2], ["hopApex", "Height of a tapped jump, tiles", 2],
    ["longJump", "Length of a running jump with the direction held, tiles", 2], ["letGoJump", "Length of the same jump with the direction let go at take-off, tiles", 2],
    ["dashDist", "Distance of a standing dash, tiles", 2], ["dashFast", "Time spent faster than a run in that dash, s", 2],
    ["dashRest", "Time from the dash key to standing still, s", 2], ["hurtPause", "Freeze when you are hit, s", 3], ["knock", "How far the hit throws you, tiles", 2],
    ["hurtShake", "Shake asked for by that hit", 2], ["hurtCam", "Largest camera shake drawn after it, tiles", 3], ["hurtTilt", "Largest camera tilt drawn after it, degrees", 2],
    ["hitPause", "Freeze when your swing lands, s", 3], ["hitShake", "Shake asked for by your swing", 2], ["lunge", "Step forward in the swing, tiles", 2],
    ["across", "Tiles across the screen", 1], ["leadEarly", "Camera ahead of you half a second into a run, tiles", 2], ["lead", "Camera ahead of you in a steady run, tiles", 2],
    ["camRest", "Time for the camera to rest after you let go, s", 2], ["dip", "Camera drop on landing, tiles", 2], ["squash", "Squash of the character on landing, share of its height", 2],
    ["dust", "Dust specks thrown on landing", 0],
  ],
};
ROWS.top = ROWS.side.filter(([k]) => !["apex", "air", "hopApex", "longJump", "letGoJump", "dip", "squash", "dust"].includes(k));

function differs(a, b) {
  if (a === undefined || b === undefined || Number.isNaN(a) || Number.isNaN(b)) return false;
  return Math.abs(a - b) >= 0.15 * Math.max(Math.abs(a), Math.abs(b), 1e-9) && Math.abs(a - b) > 0.01;
}

async function sheet(page, title, cells, scale, cols) {
  return page.evaluate(async ([title, cells, scale, cols]) => {
    const imgs = [];
    for (const [, data] of cells) imgs.push(await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob()));
    const w = Math.round(imgs[0].width * scale), h = Math.round(imgs[0].height * scale), pad = 26;
    const rows = Math.ceil(cells.length / cols);
    const c = document.createElement("canvas");
    c.width = cols * w;
    c.height = 34 + rows * (h + pad);
    const g = c.getContext("2d");
    g.fillStyle = "#14161a";
    g.fillRect(0, 0, c.width, c.height);
    g.fillStyle = "#fff";
    g.font = "600 18px sans-serif";
    g.fillText(title, 10, 23);
    g.font = "14px sans-serif";
    cells.forEach(([label], i) => {
      const x = (i % cols) * w, y = 34 + Math.floor(i / cols) * (h + pad);
      g.fillStyle = "#cfd3da";
      g.fillText(label, x + 8, y + 18);
      g.drawImage(imgs[i], x, y + pad, w, h);
    });
    return c.toDataURL("image/png").split(",")[1];
  }, [title, cells, scale, cols]);
}

const lines = ["# Handling models in the browser player, driven by key presses", "", `Each column is the fixture's own character on a flat test course in the real player page (${W} by ${H}), moved with keyboard events. The movement and hit rows are read from the simulation the page ran; the camera, squash and dust rows are read from what the renderer drew.`, ""];
const all = {};
let failed = 0;
const say = (ok, text) => {
  if (!ok) failed++;
  console.log(`${ok ? "PASS" : "FAIL"} ${text}`);
  lines.push(`- ${ok ? "PASS" : "FAIL"}: ${text}`);
};
const verdicts = [];

for (const view of views) {
  const v = VIEWS[view];
  const models = ["none", ...v.ids].filter((m) => !only.length || only.includes(m));
  const name = (m) => (m === "none" ? "No `feel` (as today)" : v.names[m].name);
  const res = {};
  await mkdir(join(out, view), { recursive: true });
  for (const model of models) {
    const t0 = Date.now();
    const move = await moveRun(view, model);
    const hit = await hitRun(view, model);
    const r1 = replay(view, model, null, move);
    const r2 = replay(view, model, FOE_AT, hit);
    res[model] = { m: { ...movement(view, move), ...impact(view, hit) }, r1, r2, shots: { ...move.shots, ...hit.shots }, close: { ...move.close, ...hit.close }, hurt: hit.hurt, struck: hit.struck };
    for (const [k, data] of Object.entries(res[model].shots)) await writeFile(join(out, view, `${model}-${k}.png`), Buffer.from(data, "base64"));
    console.log(`${view} ${model}: ${Math.round((Date.now() - t0) / 1000)}s, ${r1.of + r2.of} ticks`);
  }
  all[view] = Object.fromEntries(models.map((m) => [m, res[m].m]));
  const ctx = await browser.newContext({ viewport: { width: 400, height: 300 } });
  const page = await ctx.newPage();
  await page.goto(`http://localhost:${port}/player.html?game=${v.game}&assets=none`);
  const moments = view === "side"
    ? [["run", "A steady run to the right"], ["apex", "The top of a held jump"], ["land1", "Just after landing"], ["dash", "Mid-dash"], ["hurt", "Just after being hit"], ["hit", "The swing landing"]]
    : [["run", "A steady run to the right"], ["dash", "Mid-dash"], ["hurt", "Just after being hit"], ["hit", "The swing landing"]];
  for (const [k, title] of moments) {
    const from = k === "run" ? "shots" : "close";
    const cells = models.filter((m) => res[m][from][k]).map((m) => [name(m).replace(/`/g, ""), res[m][from][k]]);
    if (cells.length) await writeFile(join(out, `sheet-${view}-${k}.png`), Buffer.from(await sheet(page, `${view === "side" ? "Side view" : "Top view"}: ${title}`, cells, k === "run" ? 0.5 : 1.4, 3), "base64"));
  }
  if (view === "side") {
    const cells = models.flatMap((m) => [0, 1, 2, 3].filter((i) => res[m].close[`land${i}`]).map((i) => [`${name(m).replace(/`/g, "")}, ${i * 2} frames after landing`, res[m].close[`land${i}`]]));
    if (cells.length) await writeFile(join(out, "strip-side-landing.png"), Buffer.from(await sheet(page, "Side view: the four frames after landing from a held jump", cells, 1.1, 4), "base64"));
  }
  await ctx.close();

  lines.push(`## ${view === "side" ? "Side view" : "Top view"} (${v.game})`, "", `| | ${models.map(name).join(" | ")} |`, `|---|${models.map(() => "---").join("|")}|`);
  for (const [key, text, digits] of ROWS[view]) lines.push(`| ${text} | ${models.map((m) => (res[m].m[key] === undefined ? "" : res[m].m[key].toFixed(digits))).join(" | ")} |`);
  lines.push("");
  for (const m of models) {
    const r = res[m];
    verdicts.push([r.r1.same === r.r1.of && r.r2.same === r.r2.of, `${view} ${m}: the page's ${r.r1.of + r.r2.of} simulation steps under key presses equal a replay of the same inputs in Node, step for step${r.r1.first || r.r2.first ? ` (first difference: ${r.r1.first || r.r2.first})` : ""}`]);
    verdicts.push([r.hurt && r.struck, `${view} ${m}: the character was hit by the enemy and landed a swing on it`]);
  }
  const keys = ROWS[view].map(([k]) => k);
  for (const m of models) {
    if (m === "none") continue;
    if (res.none) {
      const d = keys.filter((k) => differs(res[m].m[k], res.none.m[k]));
      verdicts.push([d.length >= 6, `${view} ${m}: ${d.length} of ${keys.length} measures differ from the game without a model by 15% or more`]);
    }
    for (const o of models) {
      if (o === "none" || o <= m) continue;
      const d = keys.filter((k) => differs(res[m].m[k], res[o].m[k]));
      verdicts.push([d.length >= 5, `${view} ${m} against ${o}: ${d.length} of ${keys.length} measures differ by 15% or more`]);
    }
  }
}

lines.push("## Checks", "");
for (const [ok, text] of verdicts) say(ok, text);
if (faults.length) say(false, `page errors: ${faults.slice(0, 5).join("; ")}`);
lines.push("");
await writeFile(join(out, "BROWSER.md"), lines.join("\n"));
await writeFile(join(out, "browser.json"), JSON.stringify(all, null, 1));
await browser.close();
server.close();
console.log(failed ? `FAIL ${failed} checks, files in ${out}` : `PASS ${verdicts.length} checks, files in ${out}`);
process.exit(failed ? 1 : 0);
