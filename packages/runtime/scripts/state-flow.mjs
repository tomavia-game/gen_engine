import { createRequire } from "node:module";
import { mkdir, writeFile } from "node:fs/promises";
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { tmpdir } from "node:os";
import { spawnSync } from "node:child_process";
import { build } from "esbuild";
import { serve } from "./serve.mjs";
import { axisDeltaDeg, calibrate, changedPct, changedPctIn, clipMask, meanAbsDiffIn, smokeRegion, diffMask, luminance, maskBox, meanAbsDiff, principalAxis } from "./pixels.mjs";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const repo = join(root, "../..");
const arg = (name, def) => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : def;
};
if (arg("base", "")) console.log(`note: --base ${arg("base")} ignored (a player-only check serves its own harness)`);
const out = arg("out", join(process.env.TMPDIR || tmpdir(), "gen-flows/state"));
const cameras = arg("cameras", "chase,overhead,first").split(",");
let port = Number(arg("port", "0"));
const handin = process.argv.includes("--handin");
const handDir = join(repo, "docs/feedback/streams/b-visuals/heat-run");
const t0 = Date.now();

const W = 640, H = 360;
const AXIS_TOL_DEG = 20;
const FLASH_MIN = 25;
const SCORCH_MIN = 4;
const MASK_THR = 40;
const AVG = 10;
const CHANGE_THR = 45;
const FIRE_MIRROR_TOL = 0.04;
const FIRE_MIN_PX = 200;
const fireArt = process.argv.includes("--fire-art");
const fireOnly = fireArt && process.argv.includes("--fire-only");
const NOISE_MARGIN = 2;

let failed = 0;
const result = (ok, step, detail) => {
  if (!ok) failed++;
  console.log(`${ok ? "PASS" : "FAIL"} ${step}: ${detail}`);
};
const f2 = (n) => n.toFixed(2);

await mkdir(join(root, "dev/dist/wreck"), { recursive: true });
await mkdir(out, { recursive: true });
const bundle = JSON.parse(readFileSync(join(root, "scripts/fixtures/heat-run.bundle.json"), "utf8"));
bundle.assets.base = "/library/";
if (process.argv.includes("--fire-art")) {
  const lib = JSON.parse(readFileSync(join(repo, "library/manifest.json"), "utf8"));
  for (const [slot, id] of [["fx:fire", "fx_fire_loop"], ["fx:smoke", "fx_smoke_seq"]]) {
    const a = lib.assets.find((x) => x.id === id);
    if (!a) throw new Error(`--fire-art: ${id} is not in the library`);
    bundle.assets.assets[id] = a;
    bundle.assets.slots[slot] = { asset: id };
  }
}
await writeFile(join(root, "dev/dist/wreck/heat_run_flow.json"), JSON.stringify(bundle));
await build({
  entryPoints: { wreck: join(root, "dev/wreck.ts") },
  outdir: join(root, "dev/dist"),
  bundle: true,
  format: "esm",
  platform: "browser",
  target: "es2022",
  define: { "process.env.NODE_ENV": '"development"' },
  banner: { js: "globalThis.process ??= { env: {} };" },
  logLevel: "warning",
});

const server = await serve(port);
port = server.address().port;
const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const numbers = {};
try {
  const page = await browser.newPage({ viewport: { width: W, height: H } });
  page.on("pageerror", (e) => console.log("   [page]", (e.stack || e.message).slice(0, 300)));
  const open = async (cam) => {
    await page.goto(`http://localhost:${port}/wreck.html?bundle=dist/wreck/heat_run_flow.json&camera=${cam}&quality=low&veh=street_sedan`);
    await page.waitForFunction(() => window.__ready || window.__error, null, { timeout: 600000 });
    const err = await page.evaluate(() => window.__error);
    if (err) throw new Error(err);
    await page.evaluate(() => window.__wreck.freeze(true));
    await page.evaluate(() => window.__wreck.run(120));
  };
  const W8 = (fn, a) => page.evaluate(fn, a);
  const stage = (s) => W8((k) => window.__wreck.stage(k), s);
  const run = (n) => W8((k) => window.__wreck.run(k), n);
  const grab = (box, n = 3, gap = 3) => W8(([b, k, g]) => window.__wreck.grab(b, k, g), [box, n, gap]);
  const debug = () => W8(() => window.__wreck.debug());
  const hide = (on) => W8((k) => window.__wreck.hide(k), on);
  const snap = async (file) => {
    const url = await W8(() => window.__wreck.snap(640));
    await writeFile(file, Buffer.from(url.split(",")[1], "base64"));
  };
  const boxOf = async () => {
    const s = await W8(() => window.__wreck.screen());
    const half = Math.ceil(s.half * 1.25 + 6);
    const x = Math.max(0, Math.round(s.x - half)), y = Math.max(0, Math.round(s.y - half * 1.6));
    const box = { x, y, w: Math.min(s.w - x, half * 2), h: Math.min(s.h - y, Math.round(half * 2.4)) };
    const g = { x: Math.round(s.x - x - half * 0.35), y: Math.round(s.y - y - half * 0.2), w: Math.round(half * 0.7), h: Math.round(half * 0.4) };
    return { box, ground: g, screen: s };
  };

  const cycle = async (cam, box, opts) => {
    const r = { crops: {}, again: {}, noise: {}, noiseMad: {}, dbg: {}, flash: [], after: [], yaw: {}, at: {} };
    await stage("intact");
    await run(20);
    await hide(true);
    await run(2);
    r.bg = await grab(box);
    await hide(false);
    const list = opts.all ? ["intact", "dented", "smoking", "burning"] : ["intact", "burning"];
    for (const s of list) {
      await stage(s);
      await run(s === "intact" ? 8 : 50);
      r.crops[s] = await grab(box, AVG, opts.gap);
      if (opts.noise) {
        const again = await grab(box, AVG, opts.gap);
        r.again[s] = again;
        r.noise[s] = changedPct(r.crops[s], again, CHANGE_THR);
        r.noiseMad[s] = meanAbsDiff(r.crops[s], again);
        if (process.env.STATE_FLOW_DIAG) console.log(`   diag ${cam} ${s} noise box`, JSON.stringify(maskBox(diffMask(r.crops[s], again, 30), box.w)), "player", JSON.stringify(await W8(() => window.__wreck.info().player)));
      }
      r.dbg[s] = await debug();
      r.yaw[s] = await W8(() => window.__wreck.yaw());
      r.at[s] = await W8(() => window.__wreck.screen());
      if (s === "intact") r.pairIntact = await W8((b) => window.__wreck.pair(b), box);
      if (opts.snaps) await snap(join(opts.snaps, `after_${cam}_${s === "dented" ? "hit" : s}.webp`));
    }
    await stage("blast");
    for (let i = 0; i < 12; i++) r.flash.push(luminance(await grab(box, 1, 2)));
    if (opts.snaps) await snap(join(opts.snaps, `after_${cam}_blast.webp`));
    r.debris = await grab(box, 3, 6);
    await stage("wreck");
    await run(90);
    if (opts.snaps) await snap(join(opts.snaps, `after_${cam}_after_blast.webp`));
    r.crops.wreck = await grab(box, AVG, opts.gap);
    if (opts.noise) {
      const again = await grab(box, AVG, opts.gap);
      r.again.wreck = again;
      r.noise.wreck = changedPct(r.crops.wreck, again, CHANGE_THR);
      r.noiseMad.wreck = meanAbsDiff(r.crops.wreck, again);
    }
    r.dbg.wreck = await debug();
    r.yaw.wreck = await W8(() => window.__wreck.yaw());
    r.at.wreck = await W8(() => window.__wreck.screen());
    r.pairWreck = await W8((b) => window.__wreck.pair(b), box);
    r.scorch = await W8(() => window.__wreck.info().scorch);
    await hide(true);
    await run(70);
    r.bg2 = await grab(box);
    await hide(false);
    await run(4);
    return r;
  };
  const axisCheck = (r) => {
    const w = r.bg.w;
    const m = (p) => diffMask({ w, h: p.h, data: p.with }, { w, h: p.h, data: p.without }, MASK_THR);
    const mi = m(r.pairIntact);
    const bb = maskBox(mi, w) ?? { x: 0, y: 0, w, h: r.bg.h };
    const a = principalAxis(mi, w);
    const b = principalAxis(clipMask(m(r.pairWreck), w, bb), w);
    return { a, b, d: axisDeltaDeg(a.angle, b.angle) };
  };
  const headingStep = (cam, label, r) => {
    const i = r.dbg.intact, w = r.dbg.wreck;
    const ax = axisCheck(r);
    const ok = !!i && !!w && i.frame >= 0 && i.frame === w.frame && i.flip === w.flip && i.frames >= 5 && w.frames >= 5 && w.source !== "single" && ax.d <= AXIS_TOL_DEG;
    return {
      ok,
      detail: `intact ${i?.source} frame ${i?.frame}/${i?.frames} flip ${i?.flip}, wreck ${w?.source} frame ${w?.frame}/${w?.frames} flip ${w?.flip}; long axis ${f2((ax.a.angle * 180) / Math.PI)} vs ${f2((ax.b.angle * 180) / Math.PI)} deg (delta ${f2(ax.d)}, tolerance ${AXIS_TOL_DEG}; ${ax.a.n} and ${ax.b.n} px)`,
    };
  };

  for (const cam of cameras) {
    const tc = Date.now();
    await open(cam);
    const { box, ground } = await boxOf();
    const full = cam === "chase";
    if (fireArt) {
      const h0 = await W8(() => window.__wreck.heading());
      await W8((k) => window.__wreck.heading(k), h0 - 0.5);
      await stage("burning");
      await run(50);
      const fc = await W8(([n, g, t]) => window.__wreck.fireCover(n, g, t), [8, 5, 60]);
      const sum = (a, k) => a.reduce((t, v) => t + v[k], 0);
      const flat = sum(fc.flat, 1), mir = sum(fc.mirrored, 1), ratio = mir / Math.max(1, flat);
      const px = [sum(fc.flat, 0), sum(fc.mirrored, 0)];
      const each = fc.flat.map((f, i) => fc.mirrored[i][1] / Math.max(1, f[1]));
      numbers[`fireMirror_${cam}`] = { flat: fc.flat, mirrored: fc.mirrored, ratio: +ratio.toFixed(3), each: each.map((v) => +v.toFixed(3)), flames: fc.flames, mirroredFlames: fc.mirroredFlames };
      result(px[0] >= FIRE_MIN_PX && fc.mirroredFlames > 0 && Math.abs(ratio - 1) <= FIRE_MIRROR_TOL, `painted fire mirror ${cam}`,
        `${fc.flames} painted flames, ${fc.mirroredFlames} drawn mirrored; light the fire layer adds over 8 instants: unmirrored ${flat}, normal ${mir}, ratio ${ratio.toFixed(3)} (tolerance ${FIRE_MIRROR_TOL}; one instant's ratio ${Math.min(...each).toFixed(3)} to ${Math.max(...each).toFixed(3)}); pixels ${px[0]} and ${px[1]} (${(px[1] / Math.max(1, px[0])).toFixed(3)})`);
      await W8((k) => window.__wreck.heading(k), h0);
      if (fireOnly) continue;
    }
    if (handin) await mkdir(handDir, { recursive: true });
    const r = await cycle(cam, box, { all: full, noise: true, gap: full ? 6 : 3, snaps: handin ? handDir : null });
    const names = Object.keys(r.crops);
    const ys = Object.values(r.yaw), xs = Object.values(r.at);
    console.log(`   ${cam}: camera yaw ${f2(Math.min(...ys))} to ${f2(Math.max(...ys))} rad, vehicle on screen x ${f2(Math.min(...xs.map((p) => p.x)))} to ${f2(Math.max(...xs.map((p) => p.x)))}, y ${f2(Math.min(...xs.map((p) => p.y)))} to ${f2(Math.max(...xs.map((p) => p.y)))}`);
    const pairs = [];
    for (let i = 0; i < names.length; i++) for (let j = i + 1; j < names.length; j++) pairs.push([`${names[i]}/${names[j]}`, changedPct(r.crops[names[i]], r.crops[names[j]], CHANGE_THR), meanAbsDiff(r.crops[names[i]], r.crops[names[j]])]);
    const bw = r.bg.w;
    const body = diffMask({ w: bw, h: r.pairIntact.h, data: r.pairIntact.with }, { w: bw, h: r.pairIntact.h, data: r.pairIntact.without }, MASK_THR);
    const fire = smokeRegion(body, bw, 1);
    const nA = {}, nB = {}, nC = {};
    for (const s of names) {
      nC[s] = meanAbsDiffIn(r.crops[s], r.again[s], fire);
      nA[s] = meanAbsDiffIn(r.crops[s], r.again[s], body);
      nB[s] = changedPctIn(r.crops[s], r.again[s], fire, CHANGE_THR);
    }
    const checked = pairs.map(([k, v, mad]) => {
      const [a, b] = k.split("/");
      const A = meanAbsDiffIn(r.crops[a], r.crops[b], body), B = changedPctIn(r.crops[a], r.crops[b], fire, CHANGE_THR);
      const fa = Math.max(0.05, nA[a], nA[b]), fb = Math.max(0.05, nB[a], nB[b]);
      const C = meanAbsDiffIn(r.crops[a], r.crops[b], fire), rc = C / Math.max(0.05, nC[a], nC[b]);
      const okA = A > NOISE_MARGIN * fa, okB = B > NOISE_MARGIN * fb || rc > NOISE_MARGIN;
      const both = k === "smoking/burning";
      return { k, A, B, C, rc, ra: A / fa, rb: B / fb, okA, okB, ok: both ? okA && okB : okA || okB, both, box: v, mad };
    });
    const cal = calibrate(Math.max(...Object.values(r.noise)), Math.min(...pairs.map((p) => p[1])), NOISE_MARGIN);
    const bodyPx = body.reduce((t, v) => t + v, 0), firePx = fire.reduce((t, v) => t + v, 0);
    numbers[cam] = {
      box, bodyPx, firePx, rule: `pass when body (a, mean colour difference in the body mask) or fire (b, in the region above: % changed by more than ${CHANGE_THR}, or the mean colour difference, which does not saturate) is over ${NOISE_MARGIN} x its noise floor; smoking/burning needs both`,
      noiseBody: Object.fromEntries(names.map((k) => [k, +f2(nA[k])])), noiseFire: Object.fromEntries(names.map((k) => [k, +f2(nB[k])])), noiseBox: Object.fromEntries(names.map((k) => [k, +f2(r.noise[k])])),
      pairs: Object.fromEntries(checked.map((c) => [c.k, { body: +f2(c.A), bodyX: +f2(c.ra), fire: +f2(c.B), fireX: +f2(c.rb), pass: c.ok, fireMeanAbs: +f2(c.C), fireMeanAbsX: +f2(c.rc), boxPct: +f2(c.box), boxMeanAbs: +f2(c.mad) }])),
    };
    result(checked.every((c) => c.ok), `stages ${cam}`,
      `body mask ${bodyPx} px, fire region ${firePx} px; noise body ${names.map((k) => `${k} ${f2(nA[k])}`).join(", ")}; noise fire % ${names.map((k) => `${k} ${f2(nB[k])}`).join(", ")}`);
    for (const c of checked)
      console.log(`   ${c.ok ? "ok " : "LOW"} ${cam} ${c.k}: body ${f2(c.A)} (${f2(c.ra)} x noise${c.okA ? ", clears" : ""}), fire ${f2(c.B)}% (${f2(c.rb)} x${c.okB ? ", clears" : ""})${c.both ? " [needs both]" : ""}; information: fire mean ${f2(c.C)} (${f2(c.rc)} x), box ${f2(c.box)}%`);
    if (full) {
      const b = await W8(() => window.__wreck.bake());
      numbers.bake = b;
      const st = b.stats ?? {};
      const drew = r.dbg.burning?.source === "derived" && r.dbg.burning.frames >= 5;
      result(!!b.sheet && st.bakes >= 1 && drew && st.maxPumpMs < b.syncMs, "bake off the hot frame",
        `sheet ${b.sheet}: whole bake at once ${b.syncMs} ms (what the frame a vehicle first burnt paid before); now the longest slice on one frame ${st.maxPumpMs} ms (budget ${b.budgetMs}), the bake ${st.lastBakeMs} ms over ${st.lastBakeFrames} frames, ${st.bakes} bake(s); burning drew ${r.dbg.burning?.source} with ${r.dbg.burning?.frames} frames`);
    }
    if (full) {
      const burn = luminance(r.crops.burning);
      const peak = Math.max(...r.flash);
      const peakAt = r.flash.indexOf(peak);
      const debrisD = changedPct(r.debris, r.crops.burning, CHANGE_THR);
      const g0 = luminance(r.bg, ground), g1 = luminance(r.bg2, ground);
      numbers.blast = { burning: +f2(burn), flash: r.flash.map((v) => +f2(v)), debrisVsBurning: +f2(debrisD), groundBefore: +f2(g0), groundAfter: +f2(g1), scorch: r.scorch };
      result(peak - burn >= FLASH_MIN && peakAt <= 6 && r.flash[r.flash.length - 1] < peak, "blast flash",
        `burning ${f2(burn)}, peak ${f2(peak)} at frame ${peakAt * 2 + 2} (+${f2(peak - burn)}, at least ${FLASH_MIN}), last ${f2(r.flash[r.flash.length - 1])}; luminance ${r.flash.map((v) => v.toFixed(0)).join(" ")}`);
      result(debrisD > cal.thr, "blast debris and smoke", `crop 0.5 s after the blast differs from burning in ${f2(debrisD)}% of pixels (threshold ${f2(cal.thr)})`);
      result(!!r.scorch && r.scorch.n > 0 && r.scorch.visible && g0 - g1 >= SCORCH_MIN, "scorch decal",
        `pool ${JSON.stringify(r.scorch)}; ground under the wreck ${f2(g0)} before, ${f2(g1)} after (darker by ${f2(g0 - g1)}, at least ${SCORCH_MIN})`);
    }
    const h = headingStep(cam, "h1", r);
    result(h.ok, `heading ${cam} h1`, h.detail);
    if (full) {
      const h0 = await W8(() => window.__wreck.heading());
      await W8((k) => window.__wreck.heading(k), h0 + 0.9);
      const r2 = await cycle(cam, box, { all: false, noise: false, gap: 3 });
      const h2 = headingStep(cam, "h2", r2);
      result(h2.ok, `heading ${cam} h2`, h2.detail);
      await W8(() => window.__wreck.legacy(true));
      const r3 = await cycle(cam, box, { all: false, noise: false, gap: 3 });
      const neg = headingStep(cam, "legacy", r3);
      result(!neg.ok, "negative control", `legacy single-view wreck: heading check ${neg.ok ? "PASSED (the proof cannot fail)" : "fails as it must"}; ${neg.detail}`);
      await W8(() => window.__wreck.legacy(false));
    }
    console.log(`   ${cam}: ${Math.round((Date.now() - tc) / 1000)} s`);
  }
} catch (e) {
  result(false, "harness", String(e?.stack ?? e).slice(0, 400));
} finally {
  await browser.close();
  server.close();
}
if (!process.argv.includes("--no-regional") && !fireOnly) {
  const tr = Date.now();
  const rr = spawnSync(process.execPath, [join(root, "scripts/state-regional-flow.mjs"), "--out", join(out, "regional")], { encoding: "utf8", timeout: 600000 });
  const lines = `${rr.stdout ?? ""}`.split("\n").filter((l) => /^(PASS|FAIL) /.test(l) && !/regional state visuals:/.test(l));
  for (const l of lines) {
    if (l.startsWith("FAIL")) failed++;
    console.log(l.replace(/^(PASS|FAIL) /, "$1 regional "));
  }
  if (rr.status !== 0 && !lines.some((l) => l.startsWith("FAIL"))) result(false, "regional", `exit ${rr.status}: ${`${rr.stderr ?? ""}`.slice(-300)}`);
  numbers.regionalSeconds = Math.round((Date.now() - tr) / 1000);
}
numbers.seconds = Math.round((Date.now() - t0) / 1000);
await writeFile(join(out, "state-flow.json"), JSON.stringify(numbers, null, 1));
console.log(`${failed ? "FAIL" : "PASS"} state visuals: ${failed} failed, ${numbers.seconds} s (numbers in ${join(out, "state-flow.json")})`);
process.exit(failed ? 1 : 0);
