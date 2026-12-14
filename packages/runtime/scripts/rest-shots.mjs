// Proofs for the open3d rest (render3d/open/feedback.ts; docs/feedback/streams/b-visuals.md): the
// player's own parked vehicle marked, skid marks behind a skidding vehicle, a first-person status
// tint, a placed bed standing as its prop art, a sneaking crouch, race and secret bursts. Runs the
// wreck harness (dev/wreck.ts) on the city and the survival fixtures and writes 640 px WebP shots
// named rest_<what>.webp, then the renderer's cost at low quality.
//
// Usage (one browser at a time on the build machine):
//   scripts/heavy.sh --browser node packages/runtime/scripts/rest-shots.mjs [--out DIR] [--only own,skid,status,bed,perf]
import { createRequire } from "node:module";
import { existsSync, readFileSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";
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
const out = arg("out", join(repo, "docs/feedback/streams/b-visuals/open3d"));
const only = new Set(arg("only", "own,skid,status,bed,perf").split(","));
const port = Number(arg("port", "5193"));
// Flag bits (packages/spec/src/sim.ts).
const F = { Burning: 1 << 2, Chilled: 1 << 3, Owned: 1 << 17, Sneaking: 1 << 21 };

const dist = join(root, "dev/dist/wreck");
await mkdir(dist, { recursive: true });
for (const g of ["open_saltmarrow", "open_sundered_vale"]) {
  const file = join(root, `dev/dist/open3d/${g}.json`);
  if (!existsSync(file)) execFileSync("npx", ["tsx", "scripts/build-open3d.ts", g], { cwd: root, stdio: "inherit" });
  const b = JSON.parse(readFileSync(file, "utf8"));
  b.assets.base = "/library/";
  await writeFile(join(dist, `rest_${g}.json`), JSON.stringify(b));
}
await build({
  entryPoints: { wreck: join(root, "dev/wreck.ts") }, outdir: join(root, "dev/dist"), bundle: true, format: "esm", platform: "browser",
  target: "es2022", sourcemap: false, define: { "process.env.NODE_ENV": '"development"' }, banner: { js: "globalThis.process ??= { env: {} };" }, logLevel: "warning",
});

const server = await serve(port);
const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const W = 960, H = 540;
const report = {};
try {
  const page = await browser.newPage({ viewport: { width: W, height: H } });
  page.on("pageerror", (e) => console.log("   [page]", (e.stack || e.message).slice(0, 400)));
  page.on("console", (m) => m.type() === "error" && console.log("   [console]", m.text().slice(0, 300)));
  const open = async (game, q) => {
    const t0 = Date.now();
    await page.goto(`http://localhost:${port}/wreck.html?bundle=dist/wreck/rest_${game}.json&${q}`);
    await page.waitForFunction(() => window.__ready || window.__error, null, { timeout: 900000 });
    const err = await page.evaluate(() => window.__error);
    if (err) throw new Error(err);
    console.log(`  ${game} ${q} ready in ${Math.round((Date.now() - t0) / 1000)} s`);
  };
  let crop = null;
  const shot = async (what) => {
    const png = await page.screenshot({ timeout: 300000, ...(crop ? { clip: crop } : {}) });
    const b64 = await page.evaluate(async (data) => {
      const img = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob());
      const c = document.createElement("canvas");
      c.width = 640;
      c.height = Math.round((img.height * 640) / img.width);
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      return c.toDataURL("image/webp", 0.7).split(",")[1];
    }, png.toString("base64"));
    const file = join(out, `rest_${what}.webp`);
    await writeFile(file, Buffer.from(b64, "base64"));
    console.log("   wrote", file.replace(repo + "/", ""));
  };
  const w = (fn, a) => page.evaluate(([f, x]) => window.__wreck[f](...x), [fn, a]);
  await mkdir(out, { recursive: true });
  const mid = { x: (W - 640) / 2, y: (H - 360) / 2, width: 640, height: 360 };

  if (only.has("own") || only.has("skid")) {
    await open("open_saltmarrow", "camera=overhead&quality=high&dist=4");
    crop = mid;
    if (only.has("own")) {
      await w("vflags", [F.Owned]);
      await w("run", [80]);
      await shot("own_vehicle_overhead");
      await w("vflags", [0]);
    }
    if (only.has("skid")) {
      await w("drive", [50]);
      await w("run", [6]);
      await shot("skid_marks_overhead");
    }
  }
  if (only.has("own")) {
    await open("open_saltmarrow", "camera=chase&quality=high");
    crop = null;
    await w("vflags", [F.Owned]);
    await w("pflags", [F.Sneaking]);
    await w("run", [80]);
    await shot("own_vehicle_chase");
  }
  if (only.has("status")) {
    await open("open_saltmarrow", "camera=first&quality=high");
    crop = null;
    await w("pflags", [F.Burning]);
    await w("run", [8]);
    await shot("status_burning_first");
    await w("pflags", [F.Chilled]);
    await w("run", [8]);
    await shot("status_chilled_first");
  }
  if (only.has("bed")) {
    await open("open_sundered_vale", "camera=chase&quality=high");
    crop = null;
    await w("place", ["bed", 2, -2]);
    await w("place", ["bed", 3, -2]);
    await w("place", ["workbench", -2, -2]);
    await w("run", [120]);
    await shot("bed_prop_chase");
  }
  if (only.has("perf")) {
    // The measured spot of the wreck shots: overhead, low quality, a vehicle burning; then with the own mark and skid marks showing.
    await open("open_saltmarrow", "camera=overhead&quality=low");
    await w("stage", ["burning"]);
    await w("run", [60]);
    report.burning = await page.evaluate(() => window.__wreck.perf(30));
    await w("stage", ["intact"]);
    await w("run", [150]);
    report.intact = await page.evaluate(() => window.__wreck.perf(30));
    await w("vflags", [F.Owned]);
    await w("drive", [40]);
    report.ownAndSkids = await page.evaluate(() => window.__wreck.perf(30));
    console.log("cost at low quality:", JSON.stringify(report));
  }
} finally {
  await browser.close();
  server.close();
}
await writeFile(join(dist, "rest.report.json"), JSON.stringify(report, null, 1));
