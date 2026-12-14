// First person standing in a grass tuft (#194, src/render3d/billboard.ts CARD_NEAR_FADE): the open world's
// scenery cards drawn by the real 3D renderer with the eye inside a tuft, before (`nearfade=0`, cards
// drawn whole at the lens) and after. Writes small webp shots and check.json to
// docs/feedback/streams/b-visuals/firstperson/.
//
// The checks:
//  (1) tuft: the player stands a third of a tile behind a foliage card (decor of a ground-foliage kind
//      near the start, the one that fills most of the view before) and looks at it. Coverage is the
//      share of screen pixels that differ from the same view with every card within HIDE_R tiles of the
//      eye removed: before at least MIN_BEFORE_SHARE (the fault), after under MAX_AFTER_SHARE, and under
//      it in the top third too (the horizon and the sky show). The share of pixels near the tuft's mean
//      colour is recorded as well (it also counts trunks, rocks and ground of that colour elsewhere).
//  (2) walk: four frames half a tile apart through the densest field near the start, after only,
//      for the eye (no card appears or vanishes between frames, so the frames are shown, and the tuft
//      share of each is recorded).
//  (3) overhead and chase: one frame each at the tuft, before and after; the mean absolute difference
//      must stay within NOISE_MARGIN times the noise floor (the before rendered again in a fresh page)
//      or MIN_BAR, whichever is larger.
//
// Needs the bundle: npx tsx scripts/build-open3d.ts --spec <bundle.json> ice_shelf (the study game; see
// the README in the output folder) or a fixture's: npx tsx scripts/build-open3d.ts open_sundered_vale.
// Usage: node scripts/firstperson-check.mjs [--game ice_shelf] [--out DIR] [--port 5193]
// Run it through scripts/heavy.sh --browser: only one headless browser may run on the machine.
import { createRequire } from "node:module";
import { existsSync, readFileSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import { serve } from "./serve.mjs";
import { meanAbsDiff } from "./pixels.mjs";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const repo = join(root, "../..");
const arg = (name, def) => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : def;
};
const game = arg("game", "ice_shelf");
const out = arg("out", join(repo, "docs/feedback/streams/b-visuals/firstperson"));
const port = Number(arg("port", "5193"));
const W = 960, H = 540;
/** RGB distance (0 to 441) within which a pixel counts as the tuft's colour. */
const TUFT_DIST = 40;
const MIN_BEFORE_SHARE = 0.3;
const MAX_AFTER_SHARE = 0.1;
const NOISE_MARGIN = 3;
const MIN_BAR = 2;
/** Ground foliage decor (render3d/decor.ts FOLIAGE without trees and vines): tall grass first, then the small cards. */
const SMALL = /tall|bush|fern|grass|reed|flower|plant|small/;

const bundleFile = join(root, `dev/dist/open3d/${game}.json`);
if (!existsSync(bundleFile)) throw new Error(`no bundle ${bundleFile}: build it first (see the header)`);
const bundle = JSON.parse(readFileSync(bundleFile, "utf8"));
const area = bundle.world.areas.open;
const start = area.anchors?.start ?? { x: area.w / 2, y: area.h / 2 };
const small = area.decor.filter((d) => SMALL.test(d.key) && !d.key.startsWith("landmark:"));
const rank = (d) => (/tall|grass|reed/.test(d.key) ? 0 : 1);
small.sort((a, b) => rank(a) - rank(b) || Math.hypot(a.x - start.x, a.y - start.y) - Math.hypot(b.x - start.x, b.y - start.y));

await build({
  entryPoints: { harnessOpen: join(root, "dev/harnessOpen.ts") }, outdir: join(root, "dev/dist"), bundle: true, format: "esm", platform: "browser",
  target: "es2022", sourcemap: true, define: { "process.env.NODE_ENV": '"development"' }, banner: { js: "globalThis.process ??= { env: {} };" }, logLevel: "warning",
});
await mkdir(out, { recursive: true });
const server = await serve(port);
const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const page = await browser.newPage({ viewport: { width: W, height: H } });
const logs = [];
page.on("pageerror", (e) => logs.push(`[pageerror] ${e.message}`));

const load = async (q) => {
  await page.goto(`http://localhost:${port}/harnessOpen.html?game=${game}&sim=1&hour=12&t=0.2&pre=6&freeze=1&${q}`);
  await page.waitForFunction(() => window.__ready || window.__error, null, { timeout: 900000 });
  const err = await page.evaluate(() => window.__error);
  if (err) throw new Error(err);
};

/** Put the player at (x, y) facing `yaw` (rig convention: 0 looks north, -y), render `frames`; returns where the sim put them. */
const stand = (x, y, yaw, frames = 30) =>
  page.evaluate(({ x, y, yaw, frames }) => {
    const r = window.__r3, o = r.open, sim = window.__sim;
    sim.inject({ pos: { x, y } });
    r.turnCameraBy(Math.atan2(Math.sin(yaw - o.cam.yaw), Math.cos(yaw - o.cam.yaw)));
    // The renderer takes positions from new sim ticks: step twice without input, then let the camera settle.
    for (let i = 0; i < frames; i++) {
      if (i < 2) sim.step({ moveX: 0, moveY: 0, aimX: 0, aimY: 0, buttons: 0 });
      r.frame(sim.state, sim.drainEvents(), 1, 1 / 60);
    }
    for (let i = 0; i < 200 && o.pending(o.cam.fx, o.cam.fy) > 0; i++) r.frame(sim.state, [], 1, 1 / 60);
    const pe = sim.state.entities.find((e) => e.id === sim.state.player.entity);
    return pe ? [pe.x, pe.y] : null;
  }, { x, y, yaw, frames });

/**
 * Hide (or restore) every scenery card whose foot is within `r` tiles of the eye, by zeroing its instance
 * matrix in the open world's card batches: the reference frame "no card at the lens".
 */
const hideNear = (r) =>
  page.evaluate((r) => {
    const o = window.__r3.open, c = o.cam.cam.position;
    for (const b of o.cardBatches) {
      const a = b.instanceMatrix.array;
      b.userData.saved ??= a.slice();
      a.set(b.userData.saved);
      if (r > 0)
        for (let i = 0; i < b.count; i++)
          if (Math.hypot(a[i * 16 + 12] - c.x, a[i * 16 + 14] - c.z) < r) for (const k of [0, 5, 10]) a[i * 16 + k] = 0;
      b.instanceMatrix.needsUpdate = true;
    }
    window.__frames(1);
  }, r);

/** The page as RGBA bytes and, when `file` is given, a small webp. */
const grab = async (file) => {
  const png = await page.screenshot({ timeout: 300000 });
  const r = await page.evaluate(async ([data, webp]) => {
    const img = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob());
    const c = document.createElement("canvas");
    c.width = img.width;
    c.height = img.height;
    const g = c.getContext("2d", { willReadFrequently: true });
    g.drawImage(img, 0, 0);
    const u = g.getImageData(0, 0, c.width, c.height).data;
    let bin = "";
    for (let i = 0; i < u.length; i += 0x8000) bin += String.fromCharCode(...u.subarray(i, i + 0x8000));
    let small = null;
    if (webp) {
      const s = document.createElement("canvas");
      s.width = 640;
      s.height = Math.round((img.height * 640) / img.width);
      s.getContext("2d").drawImage(img, 0, 0, s.width, s.height);
      small = s.toDataURL("image/webp", 0.7).split(",")[1];
    }
    return { w: c.width, h: c.height, data: btoa(bin), small };
  }, [png.toString("base64"), !!file]);
  if (file) await writeFile(join(out, file), Buffer.from(r.small, "base64"));
  return { w: r.w, h: r.h, data: new Uint8Array(Buffer.from(r.data, "base64")) };
};
const meanBox = (img, b) => {
  const s = [0, 0, 0];
  let n = 0;
  for (let y = b.y; y < b.y + b.h; y++)
    for (let x = b.x; x < b.x + b.w; x++) {
      const i = (y * img.w + x) * 4;
      s[0] += img.data[i]; s[1] += img.data[i + 1]; s[2] += img.data[i + 2]; n++;
    }
  return s.map((v) => v / n);
};
/** Share of pixels in a box (default all) within TUFT_DIST of colour c. */
const share = (img, c, b = { x: 0, y: 0, w: img.w, h: img.h }) => {
  let k = 0, n = 0;
  for (let y = b.y; y < b.y + b.h; y++)
    for (let x = b.x; x < b.x + b.w; x++) {
      const i = (y * img.w + x) * 4;
      if (Math.hypot(img.data[i] - c[0], img.data[i + 1] - c[1], img.data[i + 2] - c[2]) < TUFT_DIST) k++;
      n++;
    }
  return k / n;
};
const r3 = (v) => Math.round(v * 1000) / 1000;
/** Share of pixels differing from a reference by more than `thr` (sum of RGB differences). */
const covered = (img, ref, thr = 60, b = { x: 0, y: 0, w: img.w, h: img.h }) => {
  let k = 0, n = 0;
  for (let y = b.y; y < b.y + b.h; y++)
    for (let x = b.x; x < b.x + b.w; x++) {
      const i = (y * img.w + x) * 4;
      if (Math.abs(img.data[i] - ref.data[i]) + Math.abs(img.data[i + 1] - ref.data[i + 1]) + Math.abs(img.data[i + 2] - ref.data[i + 2]) > thr) k++;
      n++;
    }
  return k / n;
};
/** Cards within this many tiles of the eye are removed for the reference frame. */
const HIDE_R = 1.8;

const report = { game, rule: `before: cards within ${HIDE_R} tiles of the eye cover at least ${MIN_BEFORE_SHARE} of the view (the fault); after: under ${MAX_AFTER_SHARE} of the view and of its top third; overhead and chase within the noise`, tuft: null, shots: [], walk: [], cameras: [] };
let ok = true;
try {
  // Find the tuft that fills the most of the view (before) among the nearest the player can stand just
  // behind, looking at it from the south (yaw 0 looks north): tall grass first, then the small cards.
  const BACK = 0.33;
  const centre = { x: Math.round(W * 0.4), y: Math.round(H * 0.4), w: Math.round(W * 0.2), h: Math.round(H * 0.2) };
  let tuft = null;
  await load(`camera=first&nearfade=0`);
  const tried = [];
  for (const d of [...small.filter((e) => rank(e) === 0).slice(0, 10), ...small.filter((e) => rank(e) === 1).slice(0, 6)]) {
    const p = await stand(d.x, d.y + BACK, 0, 20);
    if (!p || Math.hypot(p[0] - d.x, p[1] - (d.y + BACK)) > 0.05) continue;
    const img = await grab();
    const s = share(img, meanBox(img, centre));
    tried.push(`${d.key}@${d.x.toFixed(1)},${d.y.toFixed(1)}:${s.toFixed(2)}`);
    if (!tuft || s > tuft.s) tuft = { d, s };
  }
  console.log(`  tried ${tried.join(" ")}`);
  if (!tuft) throw new Error("no foliage card near the start where the player can stand");
  tuft = tuft.d;
  report.tuft = { key: tuft.key, x: tuft.x, y: tuft.y, eye: [tuft.x, tuft.y + BACK], tried };
  console.log(`  tuft ${tuft.key} at ${tuft.x.toFixed(2)},${tuft.y.toFixed(2)}`);

  // (1) the tuft, before and after. Coverage: share of pixels that differ from the same view with every
  // card within HIDE_R tiles of the eye removed (the reference frame, taken in the same page).
  const imgs = {}, refs = {};
  for (const fit of [0, 1]) {
    await load(`camera=first&nearfade=${fit}`);
    await stand(tuft.x, tuft.y + BACK, 0, 60);
    imgs[fit] = await grab(`${fit ? "after" : "before"}_first_tuft.webp`);
    await hideNear(HIDE_R);
    refs[fit] = await grab(fit ? undefined : "reference_first_tuft.webp");
    await hideNear(0);
  }
  const top = { x: 0, y: 0, w: W, h: Math.round(H / 3) };
  const col = meanBox(imgs[0], centre);
  const t = {
    colour: col.map(Math.round),
    coverBefore: r3(covered(imgs[0], refs[0])), coverAfter: r3(covered(imgs[1], refs[1])),
    coverTopBefore: r3(covered(imgs[0], refs[0], 60, top)), coverTopAfter: r3(covered(imgs[1], refs[1], 60, top)),
    colourShareBefore: r3(share(imgs[0], col)), colourShareAfter: r3(share(imgs[1], col)),
  };
  const pass1 = t.coverBefore >= MIN_BEFORE_SHARE && t.coverAfter < MAX_AFTER_SHARE && t.coverTopAfter < MAX_AFTER_SHARE;
  if (!pass1) ok = false;
  report.shots.push({ check: "tuft", ...t, pass: pass1 });
  console.log(`${pass1 ? "PASS" : "FAIL"} tuft: covers ${t.coverBefore} -> ${t.coverAfter} of the view, top third ${t.coverTopBefore} -> ${t.coverTopAfter}; colour ${t.colour} share ${t.colourShareBefore} -> ${t.colourShareAfter}`);

  // (2) walking through the densest field near the tuft, after only: four frames half a tile apart.
  let best = null;
  const leafy = small.filter((e) => /bush|grass|fern|flower|reed|plant/.test(e.key));
  for (const d of leafy.slice(0, 300)) {
    const n = leafy.filter((e) => Math.abs(e.x - d.x) < 0.8 && e.y < d.y && e.y > d.y - 3).length;
    if (!best || n > best.n) best = { d, n };
  }
  await load(`camera=first&nearfade=1`);
  for (let i = 0; i < 4; i++) {
    const x = best.d.x, y = best.d.y + 1 - i * 0.5;
    const p = await stand(x, y, 0, 40);
    const img = await grab(`walk_${i + 1}.webp`);
    await hideNear(HIDE_R);
    const ref = await grab();
    await hideNear(0);
    const s = r3(covered(img, ref));
    report.walk.push({ frame: `walk_${i + 1}.webp`, at: p?.map((v) => +v.toFixed(2)), nearCover: s });
    console.log(`  walk ${i + 1} at ${p?.map((v) => v.toFixed(2))}: cards within ${HIDE_R} tiles cover ${s}`);
  }
  report.walkField = { cards: best.n, along: "north, 0.5 tiles per frame" };

  // (3) overhead and chase at the tuft: before and after within the noise floor.
  for (const camera of ["overhead", "chase"]) {
    const g = {};
    for (const fit of [0, 1, 2]) {
      // 2: the before again, in a fresh page: the noise floor of a reload (sway, water, clouds, settling).
      await load(`camera=${camera}&nearfade=${fit === 1 ? 1 : 0}`);
      await stand(tuft.x, tuft.y + BACK, 0, 120);
      g[fit] = await grab(fit === 2 ? undefined : fit ? `after_${camera}.webp` : `before_${camera}.webp`);
    }
    g.noise = g[2];
    const noise = meanAbsDiff(g[0], g.noise), diff = meanAbsDiff(g[0], g[1]);
    const bar = Math.max(MIN_BAR, noise * NOISE_MARGIN);
    const pass = diff <= bar;
    if (!pass) ok = false;
    report.cameras.push({ camera, noise: r3(noise), diff: r3(diff), bar: r3(bar), pass });
    console.log(`${pass ? "PASS" : "FAIL"} ${camera}: before/after diff ${diff.toFixed(3)} vs bar ${bar.toFixed(3)} (noise ${noise.toFixed(3)})`);
  }
  report.pass = ok;
  await writeFile(join(out, "check.json"), JSON.stringify(report, null, 1) + "\n");
  for (const l of [...new Set(logs)].slice(0, 6)) console.log("   ", l.slice(0, 300));
  console.log(ok ? "PASS" : "FAIL");
  if (!ok) process.exitCode = 1;
} finally {
  await browser.close();
  server.close();
}
