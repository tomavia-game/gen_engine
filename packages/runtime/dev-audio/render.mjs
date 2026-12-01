#!/usr/bin/env node
/**
 * Offline audio check. Bundles harness.ts, renders in headless Chromium with
 * OfflineAudioContext through the real engine, writes WAVs and spectrograms,
 * and measures: NaN, silence, peak, integrated loudness (BS.1770 K-weighted,
 * gated), and energy per frequency band. Exits non-zero when a check fails.
 *
 *   node packages/runtime/dev-audio/render.mjs [outDir] [--seconds 20] [--only moods,kits,crowd,scenario] [--no-png] [--bundle-only]
 *
 * esbuild is resolved through tsx (a root devDependency) so no package.json changes are needed.
 */
import { createRequire } from "node:module";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const repo = path.resolve(here, "../../..");
const args = process.argv.slice(2);
const flag = (f) => args.includes(f);
const opt = (f, d) => (args.includes(f) ? args[args.indexOf(f) + 1] : d);
const outDir = path.resolve(args.find((a, i) => !a.startsWith("--") && !(i > 0 && ["--seconds", "--only"].includes(args[i - 1]))) ?? path.join(os.tmpdir(), "gen-audio-renders"));
const SECONDS = Number(opt("--seconds", "20"));
const only = opt("--only", "moods,kits,crowd,scenario").split(",");
const want = (k) => only.includes(k);
fs.mkdirSync(outDir, { recursive: true });

/* ------------------------------------------------------------------ bundle */

const req = createRequire(createRequire(path.join(repo, "package.json")).resolve("tsx/package.json"));
const esbuild = req("esbuild");
await esbuild.build({
  entryPoints: [path.join(here, "harness.ts")],
  bundle: true,
  format: "iife",
  platform: "browser",
  target: "es2022",
  outfile: path.join(outDir, "harness.js"),
  logLevel: "warning",
});
fs.copyFileSync(path.join(here, "index.html"), path.join(outDir, "index.html"));
console.log(`bundle: ${path.join(outDir, "index.html")}`);
if (flag("--bundle-only")) process.exit(0);

/* ------------------------------------------------------------------ render */

const { chromium } = createRequire(import.meta.url)("playwright");
const browser = await chromium.launch();
const page = await browser.newPage();
page.on("pageerror", (e) => console.error("page error:", e.message));
await page.goto(pathToFileURL(path.join(outDir, "index.html")).href);
await page.waitForFunction(() => !!window.audioHarness);

const decode = (r) => r.channels.map((b64) => {
  const buf = Buffer.from(b64, "base64");
  return new Float32Array(buf.buffer, buf.byteOffset, buf.byteLength / 4);
});

function writeWav(file, chans, sr) {
  const n = chans[0].length;
  const data = Buffer.alloc(44 + n * chans.length * 2);
  data.write("RIFF", 0); data.writeUInt32LE(36 + n * chans.length * 2, 4); data.write("WAVE", 8);
  data.write("fmt ", 12); data.writeUInt32LE(16, 16); data.writeUInt16LE(1, 20); data.writeUInt16LE(chans.length, 22);
  data.writeUInt32LE(sr, 24); data.writeUInt32LE(sr * chans.length * 2, 28); data.writeUInt16LE(chans.length * 2, 32); data.writeUInt16LE(16, 34);
  data.write("data", 36); data.writeUInt32LE(n * chans.length * 2, 40);
  let o = 44;
  for (let i = 0; i < n; i++) for (const c of chans) { data.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round((c[i] || 0) * 32767))), o); o += 2; }
  fs.writeFileSync(file, data);
}

/* ---------------------------------------------------------------- measures */

function biquad(x, [b0, b1, b2, a0, a1, a2]) {
  const y = new Float32Array(x.length);
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < x.length; i++) {
    const v = (b0 * x[i] + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2) / a0;
    x2 = x1; x1 = x[i]; y2 = y1; y1 = v; y[i] = v;
  }
  return y;
}
function kWeight(x, sr) {
  // BS.1770 pre-filter (high shelf) and RLB high-pass, derived for any rate.
  let w = 2 * Math.PI * 1681.9744509555319 / sr, A = 10 ** (3.99984385397 / 40), al = Math.sin(w) / (2 * 0.7071752369554193), c = Math.cos(w), s = 2 * Math.sqrt(A) * al;
  const shelf = [A * ((A + 1) + (A - 1) * c + s), -2 * A * ((A - 1) + (A + 1) * c), A * ((A + 1) + (A - 1) * c - s), (A + 1) - (A - 1) * c + s, 2 * ((A - 1) - (A + 1) * c), (A + 1) - (A - 1) * c - s];
  w = 2 * Math.PI * 38.13547087613982 / sr; al = Math.sin(w) / (2 * 0.5003270373253953); c = Math.cos(w);
  const hp = [(1 + c) / 2, -(1 + c), (1 + c) / 2, 1 + al, -2 * c, 1 - al];
  return biquad(biquad(x, shelf), hp);
}
function lufs(chans, sr) {
  const k = chans.map((c) => kWeight(c, sr));
  const block = Math.round(0.4 * sr), hop = Math.round(0.1 * sr);
  const z = [];
  for (let s = 0; s + block <= k[0].length; s += hop) {
    let sum = 0;
    for (const c of k) for (let i = s; i < s + block; i++) sum += c[i] * c[i];
    z.push(sum / block);
  }
  const L = (p) => -0.691 + 10 * Math.log10(p);
  const abs = z.filter((p) => L(p) > -70);
  if (!abs.length) return -Infinity;
  const rel = L(abs.reduce((a, b) => a + b, 0) / abs.length) - 10;
  const gated = abs.filter((p) => L(p) > rel);
  return L(gated.reduce((a, b) => a + b, 0) / gated.length);
}
function fft(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = -2 * Math.PI / len;
    for (let i = 0; i < n; i += len) for (let j = 0; j < len / 2; j++) {
      const wr = Math.cos(ang * j), wi = Math.sin(ang * j);
      const ur = re[i + j], ui = im[i + j];
      const vr = re[i + j + len / 2] * wr - im[i + j + len / 2] * wi, vi = re[i + j + len / 2] * wi + im[i + j + len / 2] * wr;
      re[i + j] = ur + vr; im[i + j] = ui + vi; re[i + j + len / 2] = ur - vr; im[i + j + len / 2] = ui - vi;
    }
  }
}
const BANDS = [["sub", 20, 60], ["bass", 60, 250], ["lowmid", 250, 1000], ["mid", 1000, 4000], ["high", 4000, 10000], ["air", 10000, 22050]];
function bands(chans, sr) {
  const N = 4096, e = BANDS.map(() => 0);
  const mono = chans[0].map((v, i) => (v + chans[1][i]) / 2);
  for (let s = 0; s + N <= mono.length; s += N * 2) {
    const re = new Float64Array(N), im = new Float64Array(N);
    for (let i = 0; i < N; i++) re[i] = mono[s + i] * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N));
    fft(re, im);
    for (let b = 1; b < N / 2; b++) {
      const f = (b * sr) / N, p = re[b] * re[b] + im[b] * im[b];
      const k = BANDS.findIndex(([, lo, hi]) => f >= lo && f < hi);
      if (k >= 0) e[k] += p;
    }
  }
  // dB relative to the total, so quiet but audible bands (hats, air) still show.
  const tot = e.reduce((a, b) => a + b, 0) || 1;
  return Object.fromEntries(BANDS.map(([n], i) => [n, Math.max(-99, Math.round(10 * Math.log10(e[i] / tot + 1e-12)))]));
}
function measure(chans, sr) {
  let peak = 0, nan = 0, silentRun = 0, longestSilence = 0;
  const n = chans[0].length;
  for (let i = 0; i < n; i++) {
    let v = 0;
    for (const c of chans) { if (!Number.isFinite(c[i])) nan++; v = Math.max(v, Math.abs(c[i])); }
    peak = Math.max(peak, v);
    if (v < 1e-4) { silentRun++; longestSilence = Math.max(longestSilence, silentRun); } else silentRun = 0;
  }
  return { peak, peakDb: 20 * Math.log10(peak || 1e-9), lufs: lufs(chans, sr), nan, longestSilence: longestSilence / sr, bands: bands(chans, sr) };
}

const failures = [];
const check = (ok, msg) => { if (!ok) failures.push(msg); };
const pngs = !flag("--no-png");
function spectrogram(wav) {
  if (!pngs) return;
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-i", wav, "-lavfi", "showspectrumpic=s=1024x512:legend=1:scale=log:fscale=log", wav.replace(/\.wav$/, ".png")]);
}
const fmt = (m) => `peak ${m.peakDb.toFixed(1).padStart(5)} dBFS  ${m.lufs.toFixed(1).padStart(5)} LUFS  silence ${m.longestSilence.toFixed(2)}s  bands ${JSON.stringify(m.bands)}`;
const results = { moods: {}, kits: {}, sounds: {}, crowd: {}, scenario: null };

/* moods */
const moods = await page.evaluate(() => window.audioHarness.moods);
const kits = await page.evaluate(() => window.audioHarness.kits);
if (want("moods")) {
for (const mood of moods) {
  const r = await page.evaluate(([m, s]) => window.audioHarness.renderMood(m, s), [mood, SECONDS]);
  const chans = decode(r);
  const wav = path.join(outDir, `mood_${mood}.wav`);
  writeWav(wav, chans, r.sampleRate);
  spectrogram(wav);
  const m = measure(chans, r.sampleRate);
  results.moods[mood] = m;
  console.log(`mood ${mood.padEnd(11)} ${fmt(m)}`);
  check(m.nan === 0, `${mood}: NaN samples`);
  check(m.peak < 0.99, `${mood}: peak ${m.peakDb.toFixed(2)} dBFS clips`);
  check(m.longestSilence < 2.5, `${mood}: ${m.longestSilence.toFixed(1)}s of silence`);
}
const ml = Object.values(results.moods).map((m) => m.lufs);
const mean = ml.reduce((a, b) => a + b, 0) / ml.length;
console.log(`mood loudness mean ${mean.toFixed(1)} LUFS, spread ${(Math.max(...ml) - Math.min(...ml)).toFixed(1)} dB`);
check(Math.max(...ml) - Math.min(...ml) <= 4, `mood loudness spread ${(Math.max(...ml) - Math.min(...ml)).toFixed(1)} dB exceeds 4 dB`);
check(mean > -26 && mean < -14, `mood loudness mean ${mean.toFixed(1)} LUFS out of -26..-14`);
}

/* kits: a tour of every sound, plus per-sound stats */
if (want("kits")) {
for (const kit of kits) {
  const r = await page.evaluate((k) => window.audioHarness.renderTour(k), kit);
  const chans = decode(r);
  const wav = path.join(outDir, `sfx_tour_${kit}.wav`);
  writeWav(wav, chans, r.sampleRate);
  spectrogram(wav);
  const m = measure(chans, r.sampleRate);
  results.kits[kit] = m;
  console.log(`kit  ${kit.padEnd(11)} ${fmt(m)}`);
  check(m.nan === 0, `kit ${kit}: NaN`);
  check(m.peak < 0.99, `kit ${kit}: clips`);
  const stats = await page.evaluate((k) => window.audioHarness.soundStats(k), kit);
  results.sounds[kit] = stats;
  for (const [s, st] of Object.entries(stats)) {
    check(!st.nan, `${kit}/${s}: NaN`);
    check(st.peak > 0.005, `${kit}/${s}: silent (peak ${st.peak.toFixed(4)})`);
    check(st.peak < 0.99, `${kit}/${s}: clips (peak ${st.peak.toFixed(3)})`);
  }
  const quiet = Object.entries(stats).sort((a, b) => a[1].peak - b[1].peak).slice(0, 3).map(([s, st]) => `${s} ${(20 * Math.log10(st.peak)).toFixed(0)}dB`);
  const loud = Object.entries(stats).sort((a, b) => b[1].peak - a[1].peak).slice(0, 3).map(([s, st]) => `${s} ${(20 * Math.log10(st.peak)).toFixed(0)}dB`);
  console.log(`     quietest ${quiet.join(", ")}; loudest ${loud.join(", ")}`);
}
const kl = Object.values(results.kits).map((m) => m.lufs);
console.log(`kit loudness spread ${(Math.max(...kl) - Math.min(...kl)).toFixed(1)} dB`);
check(Math.max(...kl) - Math.min(...kl) <= 4, `kit loudness spread exceeds 4 dB`);
}

/* crowd stress */
if (want("crowd")) for (const kit of kits) {
  const r = await page.evaluate((k) => window.audioHarness.renderCrowd(k), kit);
  const chans = decode(r);
  const wav = path.join(outDir, `crowd_${kit}.wav`);
  writeWav(wav, chans, r.sampleRate);
  const m = measure(chans, r.sampleRate);
  results.crowd[kit] = m;
  console.log(`crowd ${kit.padEnd(10)} ${fmt(m)}`);
  check(m.nan === 0 && m.peak < 0.99, `crowd ${kit}: peak ${m.peakDb.toFixed(2)} dBFS`);
}

/* full scenario through handle() */
if (want("scenario")) {
  const r = await page.evaluate(() => window.audioHarness.renderScenario());
  const chans = decode(r);
  const wav = path.join(outDir, "scenario.wav");
  writeWav(wav, chans, r.sampleRate);
  spectrogram(wav);
  const m = measure(chans, r.sampleRate);
  results.scenario = { ...m, timeline: r.timeline };
  console.log(`scenario         ${fmt(m)}`);
  for (const [t, what] of r.timeline) console.log(`  ${t.toFixed(1).padStart(5)}s ${what}`);
  check(m.nan === 0 && m.peak < 0.99, `scenario clips or NaN`);
  // Music must be present every second apart from the stinger hold.
  const sr = r.sampleRate;
  const perSec = [];
  for (let s = 0; s + 1 <= chans[0].length / sr; s++) {
    let sum = 0;
    for (let i = s * sr; i < (s + 1) * sr; i++) sum += chans[0][i] ** 2 + chans[1][i] ** 2;
    perSec.push(10 * Math.log10(sum / (2 * sr) + 1e-12));
  }
  console.log(`  dB per second: ${perSec.map((d) => d.toFixed(0)).join(" ")}`);
  const winAt = r.timeline.find(([, w]) => w === "win")?.[0] ?? Infinity;
  const at = (what) => r.timeline.find(([, w]) => w === what)?.[0];
  const pausedAt = at("paused"), resumedAt = at("resumed"), duckAt = at("dialogue (duck)");
  const inPause = (s) => pausedAt !== undefined && s >= Math.ceil(pausedAt + 0.2) && s + 1 <= resumedAt;
  perSec.forEach((d, s) => {
    if (inPause(s)) check(d < -40, `scenario: music still playing while paused at ${s}s (${d.toFixed(0)} dB)`);
    else if (!(s >= winAt && s < winAt + 4) && !(pausedAt !== undefined && s >= pausedAt && s < resumedAt + 1)) check(d > -50, `scenario: silent second at ${s}s (${d.toFixed(0)} dB)`);
  });
  if (duckAt !== undefined) {
    const avg = (a, b) => 10 * Math.log10(perSec.slice(a, b).reduce((x, d) => x + 10 ** (d / 10), 0) / (b - a));
    const before = avg(resumedAt + 1, duckAt), during = avg(duckAt + 1, duckAt + 4);
    console.log(`  dialogue duck: ${before.toFixed(1)} -> ${during.toFixed(1)} dB`);
    check(during < before - 2, `scenario: dialogue did not duck the music`);
  }
  results.scenario.perSecond = perSec;
}

await browser.close();
fs.writeFileSync(path.join(outDir, "metrics.json"), JSON.stringify(results, null, 1));
console.log(`\nwrote ${outDir}`);
if (failures.length) {
  console.log(`\n${failures.length} check(s) failed:\n  ${failures.join("\n  ")}`);
  process.exit(1);
}
console.log("all checks passed");
