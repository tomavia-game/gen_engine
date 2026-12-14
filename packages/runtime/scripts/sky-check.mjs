// Open sky between floating islands (src/assets/skyFloor.ts, src/render3d/open/skyVoid.ts): screenshots
// from the real renderers and a pixel check, written to docs/feedback/streams/b-visuals/islands/.
//
// Needs a bundle of a sky-islands world: npx tsx scripts/build-open3d.ts --spec <spec.json> sky_probe
// (a spec with open.layout "islands" and a sky_islands district; see the README in the output folder).
// Usage: node scripts/sky-check.mjs [--game sky_probe] [--out DIR]
// Run it through scripts/heavy.sh --browser: only one headless browser may run on the machine.
//
// The check, on the 3D overhead view framed on a bridge: the same world is drawn twice, as it is and
// with `nosky=1` (every sky floor turned back into a plain floor, which is what the renderer drew before
// open sky: water). Samples are taken at screen points over the channel well away from any land, and on
// the bridge's deck. Passes when
//  (a) the channel's mean colour differs from the water render's by more than NOISE_MARGIN times the
//      noise floor (two captures of each render 30 frames apart, the sim held:
//      water and clouds move), and is not
//      water-coloured (its colour distance to the water mean exceeds the same bar);
//  (b) the bridge is visible over the void: its deck samples differ from the channel's mean by more than
//      the same bar.
import { createRequire } from "node:module";
import { existsSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import { serve } from "./serve.mjs";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const repo = join(root, "../..");
const arg = (name, def) => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : def;
};
const game = arg("game", "sky_probe");
const out = arg("out", join(repo, "docs/feedback/streams/b-visuals/islands"));
const port = Number(arg("port", "5187"));
const W = 960, H = 540;
const NOISE_MARGIN = 3;
// A floor under the noise bar: two identical frames give 0, and a mean colour moves by a unit or two
// from compression-free rendering differences alone.
const MIN_BAR = 6;

if (!existsSync(join(root, `dev/dist/open3d/${game}.json`))) throw new Error(`no bundle dev/dist/open3d/${game}.json: build it first (see the header)`);
for (const [name, entry] of [["harnessOpen", "dev/harnessOpen.ts"], ["open2d", "dev/open2d.ts"]])
  await build({
    entryPoints: { [name]: join(root, entry) }, outdir: join(root, "dev/dist"), bundle: true, format: "esm", platform: "browser", target: "es2022",
    sourcemap: true, define: { "process.env.NODE_ENV": '"development"' }, banner: { js: "globalThis.process ??= { env: {} };" }, logLevel: "warning",
  });
await mkdir(out, { recursive: true });
const server = await serve(port);
const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const page = await browser.newPage({ viewport: { width: W, height: H } });
const logs = [];
page.on("pageerror", (e) => logs.push(`[pageerror] ${e.message}`));

const open3d = async (q, frozen = true) => {
  await page.goto(`http://localhost:${port}/harnessOpen.html?game=${game}&sim=1&hour=11&${q}${frozen ? "&freeze=1" : ""}`);
  await page.waitForFunction(() => window.__ready || window.__error, null, { timeout: 900000 });
  const err = await page.evaluate(() => window.__error);
  if (err) throw new Error(err);
};
const open2d = async (q) => {
  await page.goto(`http://localhost:${port}/open2d.html?bundle=${game}&hour=11&${q}`);
  await page.waitForFunction(() => window.__ready || window.__error, null, { timeout: 900000 });
  const err = await page.evaluate(() => window.__error);
  if (err) throw new Error(err);
};
/** The page as RGBA (base64) and, when `file` is given, as a small webp. */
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
      s.width = 800;
      s.height = Math.round((img.height * 800) / img.width);
      s.getContext("2d").drawImage(img, 0, 0, s.width, s.height);
      small = s.toDataURL("image/webp", 0.72).split(",")[1];
    }
    return { w: c.width, h: c.height, data: btoa(bin), small };
  }, [png.toString("base64"), !!file]);
  if (file) {
    await writeFile(join(out, file), Buffer.from(r.small, "base64"));
    console.log("  wrote", join(out, file).replace(repo + "/", ""));
  }
  return { w: r.w, h: r.h, data: Buffer.from(r.data, "base64") };
};
const mean = (img, pts, R = 2) => {
  let s = [0, 0, 0], n = 0;
  for (const p of pts)
    for (let y = Math.round(p.y) - R; y <= Math.round(p.y) + R; y++)
      for (let x = Math.round(p.x) - R; x <= Math.round(p.x) + R; x++) {
        if (x < 0 || y < 0 || x >= img.w || y >= img.h) continue;
        const i = (y * img.w + x) * 4;
        s[0] += img.data[i]; s[1] += img.data[i + 1]; s[2] += img.data[i + 2]; n++;
      }
  return s.map((v) => v / Math.max(1, n));
};
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const f1 = (v) => v.map((x) => Math.round(x)).join(",");

const report = { game, rule: "", shots: [], check: {} };
try {
  // Find a bridge: the deck tile nearest the start whose deck runs across a channel.
  await open3d("camera=overhead");
  const bridge = await page.evaluate(() => {
    const o = window.__r3.open, V = o.skyVoid, a = o.o.area;
    const s = a.anchors.start;
    let best = null, bd = 1e9;
    for (let y = 4; y < a.h - 4; y++)
      for (let x = 4; x < a.w - 4; x++) {
        const i = y * a.w + x;
        if (!V.deck[i]) continue;
        // The middle of a deck: deck on both sides along the run, sky three tiles off to both sides across it.
        const ns = V.deck[i - a.w] && V.deck[i + a.w] && V.mask[i - 3] && V.mask[i + 3];
        const ew = V.deck[i - 1] && V.deck[i + 1] && V.mask[i - 3 * a.w] && V.mask[i + 3 * a.w];
        if (!ns && !ew) continue;
        const d = Math.hypot(x - s.x, y - s.y);
        if (d < bd) (bd = d), (best = { x: x + 0.5, y: y + 0.5, axis: ns ? "ns" : "ew" });
      }
    return best;
  });
  if (!bridge) throw new Error("no bridge over open sky in this world");
  console.log(`  bridge at ${bridge.x},${bridge.y} (${bridge.axis})`);
  const at = `at=${bridge.x},${bridge.y}`;
  // Screen points: deck tiles of the bridge, and channel tiles at least three tiles from any land.
  const points = () => page.evaluate((b) => {
    const r = window.__r3, o = r.open, V = o.skyVoid, a = o.o.area;
    const deck = [], sky = [];
    for (let y = Math.floor(b.y) - 14; y <= b.y + 14; y++)
      for (let x = Math.floor(b.x) - 14; x <= b.x + 14; x++) {
        if (x < 3 || y < 3 || x >= a.w - 3 || y >= a.h - 3) continue;
        const i = y * a.w + x;
        if (V.deck[i] && Math.abs(x + 0.5 - b.x) + Math.abs(y + 0.5 - b.y) <= 2) deck.push(r.worldToScreen(x + 0.5, y + 0.5));
        let open = true;
        for (let dy = -3; dy <= 3 && open; dy++) for (let dx = -3; dx <= 3; dx++) if (!V.mask[i + dy * a.w + dx]) { open = false; break; }
        if (open) sky.push(r.worldToScreen(x + 0.5, y + 0.5));
      }
    const on = (p) => p.x > 4 && p.y > 4 && p.x < innerWidth - 4 && p.y < innerHeight - 4;
    return { deck: deck.filter(on), sky: sky.filter(on) };
  }, bridge);

  // 3D after: overhead (live twice for the noise floor), chase and first person.
  await open3d(`camera=overhead&${at}`);
  const pts = await points();
  const sky1 = await grab("3d_overhead.webp");
  await page.evaluate(() => window.__frames(30));
  const sky2 = await grab();
  await open3d(`camera=overhead&${at}&nosky=1`);
  const wat1 = await grab("before_3d_overhead_water.webp");
  await page.evaluate(() => window.__frames(30));
  const wat2 = await grab();
  const yaw = bridge.axis === "ns" ? 90 : 0;
  for (const cam of ["chase", "first"]) {
    await open3d(`camera=${cam}&${at}&yaw=${yaw}`);
    await grab(`3d_${cam}.webp`);
  }
  await open3d(`camera=chase&${at}&yaw=${yaw}&nosky=1`);
  await grab("before_3d_chase_water.webp");
  await open2d(at);
  await grab("2d.webp");
  await open2d(`${at}&nosky=1`);
  await grab("before_2d_water.webp");

  const sA = mean(sky1, pts.sky), sB = mean(sky2, pts.sky), wA = mean(wat1, pts.sky), wB = mean(wat2, pts.sky);
  const dA = mean(sky1, pts.deck), dW = mean(wat1, pts.deck);
  const noise = Math.max(dist(sA, sB), dist(wA, wB), dist(dA, mean(sky2, pts.deck)));
  const bar = Math.max(MIN_BAR, noise * NOISE_MARGIN);
  const channel = dist(sA, wA), deck = dist(dA, sA);
  report.rule = `channel mean colour vs the water render's, and the bridge deck vs the channel, each over max(${MIN_BAR}, ${NOISE_MARGIN} x noise floor)`;
  report.check = {
    samples: { sky: pts.sky.length, deck: pts.deck.length },
    skyMean: f1(sA), waterMean: f1(wA), deckMean: f1(dA), deckMeanWater: f1(dW),
    noise: +noise.toFixed(2), bar: +bar.toFixed(2), channelVsWater: +channel.toFixed(2), deckVsChannel: +deck.toFixed(2),
    // Blue over red: water is blue-dominant here; the void is the haze and the cloud deck.
    waterBlueExcess: +(wA[2] - (wA[0] + wA[1]) / 2).toFixed(1), skyBlueExcess: +(sA[2] - (sA[0] + sA[1]) / 2).toFixed(1),
  };
  const ok = pts.sky.length >= 10 && pts.deck.length >= 3 && channel > bar && deck > bar;
  report.check.pass = ok;
  console.log(JSON.stringify(report.check));
  await writeFile(join(out, "check.json"), JSON.stringify(report, null, 1) + "\n");
  for (const l of [...new Set(logs)].slice(0, 6)) console.log("   ", l.slice(0, 300));
  if (!ok) process.exitCode = 1;
  console.log(ok ? "PASS" : "FAIL");
} finally {
  await browser.close();
  server.close();
}
