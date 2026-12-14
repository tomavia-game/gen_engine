// Screenshots of a vehicle being destroyed in the 3D open world (docs/feedback/streams/b-visuals.md):
// intact, damaged, critical, burning, the blast at about 80 and 300 ms, and the wreck with its scorch
// mark, in each camera, as small WebP files. Also prints the renderer's cost with a wreck burning.
// The vehicle's stages are forced on the way to the renderer (dev/wreck.ts says how and why).
//
// Usage (one browser at a time on the build machine):
//   scripts/heavy.sh --browser node packages/runtime/scripts/wreck-shots.mjs [options]
//   --bundle <file>      a bundle JSON (spec, assets, optionally world; a published game's bundle.json works;
//                        its library base is pointed at the repo's library unless --cdn)
//                        default: the open_saltmarrow fixture (built by build-open3d.ts if missing)
//   --art <git ref>      also inject stream I's state art from that ref (wreck classes with five views,
//                        fx:explosion, fx:fire, fx:smoke, fx:debris_metal, fx:scorch) into the bundle; shot names get "_art"
//   --stages smoking,burning,fresh,wreck   only these shots (the others still play, unshot)
//   --cameras overhead,chase,first   --veh <vehicle id>   --quality low|high   --out DIR   --name <tag>
//   --perf-only          skip the shots; print the cost at low quality with a vehicle burning
//   --old                the blast as the sim made it before the husks (the vehicle removed at the blast)
//   --inside             the vehicle is the player's own, at the player (first person sits inside it); shot names get "_inside"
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
const cameras = arg("cameras", "overhead,chase,first").split(",");
const quality = arg("quality", "high");
let port = Number(arg("port", "5191")); // 0: any free port
const artRef = arg("art", "");
const perfOnly = process.argv.includes("--perf-only");
const inside = process.argv.includes("--inside");
const only = arg("stages", "") ? new Set(arg("stages").split(",")) : null;
const want = (s) => !only || only.has(s);

// The bundle: written to dev/dist/wreck/<name>.json so the page can fetch it.
const dist = join(root, "dev/dist/wreck");
await mkdir(dist, { recursive: true });
let file = arg("bundle", "");
if (!file) {
  file = join(root, "dev/dist/open3d/open_saltmarrow.json");
  if (!existsSync(file)) execFileSync("npx", ["tsx", "scripts/build-open3d.ts", "open_saltmarrow"], { cwd: root, stdio: "inherit" });
}
const bundle = JSON.parse(readFileSync(file, "utf8"));
const name = arg("name", bundle.spec?.meta?.title ? bundle.spec.meta.title.toLowerCase().replace(/[^a-z0-9]+/g, "_") : "game") + (artRef ? "_art" : "");
if (!process.argv.includes("--cdn")) bundle.assets.base = "/library/";
if (artRef) injectArt(bundle, artRef);
await writeFile(join(dist, `${name}.json`), JSON.stringify(bundle));

/**
 * Stream I's state art from a git ref: the files go next to the bundle and the slots point at them
 * by URL, so the repo's library is not touched.
 */
function injectArt(b, ref) {
  const manifest = JSON.parse(execFileSync("git", ["show", `${ref}:library/manifest.json`], { cwd: repo, maxBuffer: 1 << 28 }).toString());
  const byId = new Map(manifest.assets.map((a) => [a.id, a]));
  const want = {
    "vehicle:_wreck_car": "veh_wreck_car_dirs", "vehicle:_wreck_heavy": "veh_wreck_truck_dirs", "vehicle:_wreck_bike": "veh_wreck_bike_dirs",
    "vehicle:_wreck_boat": "veh_wreck_boat_dirs", "vehicle:_wreck_cart": "veh_wreck_cart_dirs", "vehicle:_wreck_hover": "veh_wreck_hover_dirs",
    "fx:explosion": "fx_explosion_seq", "fx:fire": "fx_fire_loop", "fx:smoke": "fx_smoke_seq", "fx:debris_metal": "fx_debris_metal", "fx:scorch": "fx_scorch",
  };
  for (const [slot, id] of Object.entries(want)) {
    const a = byId.get(id);
    if (!a) continue;
    const dest = join(dist, "art", a.file);
    execFileSync("mkdir", ["-p", dirname(dest)]);
    execFileSync("sh", ["-c", `git show '${ref}:library/${a.file}' > '${dest}'`], { cwd: repo });
    b.assets.assets[id] = a;
    b.assets.slots[slot] = { asset: id, url: `/dist/wreck/art/${a.file}` };
  }
}

await build({
  entryPoints: { wreck: join(root, "dev/wreck.ts") },
  outdir: join(root, "dev/dist"),
  bundle: true,
  format: "esm",
  platform: "browser",
  target: "es2022",
  sourcemap: false,
  define: { "process.env.NODE_ENV": '"development"' },
  banner: { js: "globalThis.process ??= { env: {} };" },
  logLevel: "warning",
});

const server = await serve(port);
port = server.address().port;
const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const W = 960, H = 540;
const report = { bundle: name, quality, shots: {}, perf: {} };
try {
  const page = await browser.newPage({ viewport: { width: W, height: H } });
  page.on("pageerror", (e) => console.log("   [page]", (e.stack || e.message).slice(0, 400)));
  page.on("console", (m) => m.type() === "error" && console.log("   [console]", m.text().slice(0, 300)));
  const open = async (q) => {
    await page.goto(`http://localhost:${port}/wreck.html?bundle=dist/wreck/${name}.json&${q}`);
    await page.waitForFunction(() => window.__ready || window.__error, null, { timeout: 600000 });
    const err = await page.evaluate(() => window.__error);
    if (err) throw new Error(err);
  };
  // A WebP about 640 px wide at quality 70, encoded by the browser from the screenshot.
  // The overhead camera sees a lot of street: its shots are the middle 640 by 360 at full size.
  let crop = null;
  const shot = async (file) => {
    const png = await page.screenshot({ timeout: 300000, ...(crop ? { clip: crop } : {}) });
    const b64 = await page.evaluate(async (data) => {
      const img = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob());
      const c = document.createElement("canvas");
      c.width = 640;
      c.height = Math.round((img.height * 640) / img.width);
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      return c.toDataURL("image/webp", 0.7).split(",")[1];
    }, png.toString("base64"));
    await writeFile(file, Buffer.from(b64, "base64"));
    return file;
  };
  const run = (n) => page.evaluate((k) => window.__wreck.run(k), n);
  const stage = (s) => page.evaluate((k) => window.__wreck.stage(k), s);

  if (!perfOnly) {
    await mkdir(out, { recursive: true });
    for (const cam of cameras) {
      const t0 = Date.now();
      await open(`camera=${cam}&quality=${quality}${arg("veh", "") ? `&veh=${arg("veh")}` : ""}${process.argv.includes("--old") ? "&old=1" : ""}${inside ? "&inside=1" : ""}`);
      crop = cam === "overhead" ? { x: (W - 640) / 2, y: (H - 360) / 2, width: 640, height: 360 } : null;
      const info = await page.evaluate(() => window.__wreck.info());
      const tag = `${name}_${cam}${inside ? "_inside" : ""}`;
      const files = [];
      // Each stage runs long enough for its smoke and flames to build up (about 1.5 s of play).
      for (const s of ["intact", "dented", "smoking", "burning"]) {
        await stage(s);
        await run(s === "intact" ? 4 : 90);
        if (want(s)) files.push(await shot(join(out, `${tag}_${s}.webp`)));
      }
      await stage("blast");
      await run(5); // about 80 ms
      if (want("blast")) files.push(await shot(join(out, `${tag}_blast080.webp`)));
      await run(13); // about 300 ms
      if (want("blast")) files.push(await shot(join(out, `${tag}_blast300.webp`)));
      await run(60);
      await stage("wreck");
      await run(20);
      // A fresh wreck: its embers still burn (they die out over about four seconds of the husk).
      if (want("fresh")) files.push(await shot(join(out, `${tag}_wreck_fresh.webp`)));
      await run(130);
      if (want("wreck")) files.push(await shot(join(out, `${tag}_wreck.webp`)));
      console.log("  after the wreck:", JSON.stringify(await page.evaluate(() => window.__wreck.info().scorch)));
      report.shots[cam] = { info, files: files.map((f) => f.replace(repo + "/", "")) };
      console.log(`${cam}: ${files.length} shots in ${Math.round((Date.now() - t0) / 1000)} s, ${JSON.stringify(info)}`);
    }
  }
  // Renderer cost at low quality, overhead, with the vehicle burning (the most effects at once).
  await open(`camera=overhead&quality=low`);
  await stage("burning");
  await run(60);
  report.perf.burning = await page.evaluate(() => window.__wreck.perf(30));
  await stage("intact");
  await run(150);
  report.perf.intact = await page.evaluate(() => window.__wreck.perf(30));
  console.log("cost at low quality:", JSON.stringify(report.perf));
} finally {
  await browser.close();
  server.close();
}
await writeFile(join(dist, `${name}.report.json`), JSON.stringify(report, null, 1));
