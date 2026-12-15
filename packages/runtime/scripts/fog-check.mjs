// Issue #143: weather "fog" reads as fog (distance haze, faint ground banks), never as smudges over
// the lens, and never hides the ground round the player. Serves dev/fog.html (the real sim and
// renderer on Fog and Rye's study bundle and the repo's library, the sim held so one view is drawn
// with and without fog; the renderer is told the weather, as the sim's `ambience` event tells it) and
// compares the same view drawn clear and drawn in the fog horn's full fog (weather "fog", lighting
// "eerie"; the clear view keeps "eerie" so only the fog differs).
//
//   scripts/heavy.sh --browser node packages/runtime/scripts/fog-check.mjs [--out DIR] [--handin --tag after]
//     --views overhead@21,chase@21,first@21,chase@13,2d@21   camera@hour; 2d is the 2D renderer (overhead)
//     --quality high|low   (default high, as the study played)
//
// Checks, one PASS or FAIL line each:
//   near <view>   within FOG_CLEAR (4) tiles of the player, the mean colour difference between the fog and
//                 the clear view (0 to 255 a channel, over 3 by 3 pixel patches at every projected point of
//                 a one-tile grid round the player, at 0.5 tiles up) is under NEAR_MAX, set from the noise
//                 of two clear views (traffic lights, idle motion) and a little drift: the player, enemies,
//                 telegraphs and the ground there must read the same in fog.
//   far <view>    (3D) far things fade into the haze; the camera is turned down the longest clear street. Chase
//                 and first person: points down it, 16 to 45 tiles out (the road and the house fronts either
//                 side), move toward the haze as drawn (read off the fog view at the street's far end): the
//                 median ratio of their colour's distance to it, fog over clear, is under FAR_MAX. Overhead
//                 (it sees about 11 tiles up the screen): the road 7 to 14 tiles up the street loses
//                 contrast: its luminance spread, fog over clear, is under FAR_MAX.
//   lens <view>   (3D) over a few seconds of fog, no visible weather particle (alpha 0.02 or more) covers more
//                 than LENS_MAX of the view (a camera-facing one as a disc of its size, one in front of the near
//                 plane as the whole view; a flat bank as its square on the ground, clipped to the view), and
//                 none is seen over more than LENS_SEEN_MAX (its share times its alpha): faint, small, off the lens.
import { createRequire } from "node:module";
import { mkdir, writeFile } from "node:fs/promises";
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { tmpdir } from "node:os";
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
const out = arg("out", join(process.env.TMPDIR || tmpdir(), "gen-flows/fog"));
const views = arg("views", "overhead@21,chase@21,first@21,chase@13,2d@21").split(",");
const bundlePath = arg("bundle", "docs/study/2026-12-14/data/cannery-row/bundle.json");
const tag = arg("tag", "after");
// High quality by default: the study's smudges were the high-quality look (more particles, and the
// overhead camera's tilt-shift blur turns them into out-of-focus discs).
const quality = arg("quality", "high");
const handin = process.argv.includes("--handin");
const handDir = join(repo, "docs/feedback/streams/b-visuals/fog");
const W = 640, H = 360, GW = 320;
const FOG_CLEAR = 4;
const NEAR_MAX = 12;
const FAR_MAX = 0.8;
const LENS_MAX = 0.25;
const LENS_SEEN_MAX = 0.01;

await mkdir(join(root, "dev/dist/fog"), { recursive: true });
await mkdir(out, { recursive: true });
if (handin) await mkdir(handDir, { recursive: true });
const bundle = JSON.parse(readFileSync(join(repo, bundlePath), "utf8"));
bundle.assets.base = "/library/";
await writeFile(join(root, "dev/dist/fog/game.json"), JSON.stringify(bundle));
await build({
  entryPoints: { fog: join(root, "dev/fog.ts") },
  outdir: join(root, "dev/dist"),
  bundle: true,
  format: "esm",
  platform: "browser",
  target: "es2022",
  define: { "process.env.NODE_ENV": '"development"' },
  banner: { js: "globalThis.process ??= { env: {} };" },
  logLevel: "warning",
});

const server = await serve(0);
const port = server.address().port;
const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
let failed = 0;
const result = (ok, step, detail) => {
  if (!ok) failed++;
  console.log(`${ok ? "PASS" : "FAIL"} ${step}: ${detail}`);
};
const rgbOf = (hex) => [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255];
const patch = (img, x, y) => {
  const s = img.w / W;
  const cx = Math.round(x * s), cy = Math.round(y * s);
  const acc = [0, 0, 0];
  let n = 0;
  for (let j = -1; j <= 1; j++)
    for (let i = -1; i <= 1; i++) {
      const px = cx + i, py = cy + j;
      if (px < 0 || py < 0 || px >= img.w || py >= img.h) continue;
      const k = (py * img.w + px) * 4;
      acc[0] += img.d[k];
      acc[1] += img.d[k + 1];
      acc[2] += img.d[k + 2];
      n++;
    }
  return n ? acc.map((v) => v / n) : null;
};
const absDiff = (a, b) => (Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2])) / 3;
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const median = (a) => {
  const s = [...a].sort((x, y) => x - y);
  return s.length ? s[Math.floor(s.length / 2)] : NaN;
};
try {
  const page = await browser.newPage({ viewport: { width: W, height: H } });
  page.on("pageerror", (e) => console.log("   [page]", (e.stack || e.message).slice(0, 300)));
  for (const v of views) {
    const [cam, hour] = v.split("@");
    const is2d = cam === "2d";
    const name = `${cam}-${hour}h`;
    await page.goto(`http://localhost:${port}/fog.html?bundle=dist/fog/game.json&camera=${is2d ? "overhead" : cam}&quality=${quality}&hour=${hour}${is2d ? "&r2d=1" : ""}`);
    await page.waitForFunction(() => window.__ready || window.__error, null, { timeout: 600000 });
    const err = await page.evaluate(() => window.__error);
    if (err) throw new Error(err);
    const E = (fn, a) => page.evaluate(fn, a);
    const grab = async () => {
      const g = await E((w) => window.__fog.grab(w), GW);
      return { w: g.w, h: g.h, d: Buffer.from(g.data, "base64") };
    };
    // Clear, twice (the noise floor), then the full fog, rolled in over 15 s of renderer time.
    await E(() => window.__fog.set("none", "eerie"));
    await E(() => window.__fog.settle(150, 0.1));
    const clear = await grab();
    const clearShot = await E((w) => window.__fog.shot(w), GW);
    await E(() => window.__fog.settle(20, 0.1));
    const clear2 = await grab();
    await E(() => window.__fog.set("fog", "eerie"));
    await E(() => window.__fog.settle(150, 0.1));
    let cover = { share: 0, alpha: 0 };
    for (let i = 0; i < 12; i++) {
      await E(() => window.__fog.settle(5, 0.1));
      const c = await E(() => window.__fog.cover());
      if (c.share * c.alpha > cover.share * cover.alpha || (c.share > cover.share && c.alpha >= cover.alpha)) cover = c;
    }
    const fog = await grab();
    const fogShot = await E((w) => window.__fog.shot(w), GW);
    const fogHex = await E(() => window.__fog.fogColor());
    for (const [k, url] of [["clear", clearShot], ["fog", fogShot]]) {
      const buf = Buffer.from(url.split(",")[1], "base64");
      const file = `${name}-${k}-${tag}.webp`;
      await writeFile(join(out, file), buf);
      if (handin) await writeFile(join(handDir, file), buf);
    }

    // (1) Near the player.
    const pl = await E(() => window.__fog.player());
    const pts = [];
    for (let dy = -FOG_CLEAR; dy <= FOG_CLEAR; dy++)
      for (let dx = -FOG_CLEAR; dx <= FOG_CLEAR; dx++) if (Math.hypot(dx, dy) <= FOG_CLEAR) pts.push([pl.x + dx, pl.y + dy]);
    const proj = (await E((ps) => ps.map(([x, y]) => window.__fog.project(x, y, 0.5)), pts)).filter(Boolean);
    const near = [], noise = [];
    for (const p of proj) {
      const a = patch(clear, p.x, p.y), b = patch(fog, p.x, p.y), c = patch(clear2, p.x, p.y);
      if (a && b && c) {
        near.push(absDiff(a, b));
        noise.push(absDiff(a, c));
      }
    }
    const nearD = near.reduce((s, x) => s + x, 0) / Math.max(1, near.length);
    const noiseD = noise.reduce((s, x) => s + x, 0) / Math.max(1, noise.length);
    result(near.length > 5 && nearD < NEAR_MAX, `near ${name}`, `mean difference ${nearD.toFixed(1)} (limit ${NEAR_MAX}; clear-to-clear noise ${noiseD.toFixed(1)}) over ${near.length} points within ${FOG_CLEAR} tiles`);

    if (!is2d) {
      // (2) Far things fade into the haze. The camera was turned down the longest clear street.
      // Chase and first person: points down it 16 to 45 tiles out (the road and the house fronts either
      // side) move toward the haze as drawn (graded by the post pass), read off the fog view at the far
      // end of the street (36 tiles and on, past the haze's far distance: the per-channel median there).
      // Overhead (no horizon; it sees about 11 tiles up the screen): the road 7 to 14 tiles up the street
      // loses contrast (the spread of its luminance, fog over clear).
      const face = await E(() => window.__fog.facing());
      const lum = (c) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
      const sd = (a) => {
        const m = a.reduce((x, y) => x + y, 0) / a.length;
        return Math.sqrt(a.reduce((x, y) => x + (y - m) ** 2, 0) / a.length);
      };
      const along = (d0, d1, sides) => {
        const out = [];
        for (let d = d0; d <= Math.min(d1, face.clear - 1); d += 1) for (const [side, h] of sides) out.push([pl.x + face.dx * d - face.dy * side, pl.y + face.dy * d + face.dx * side, h, d]);
        return out;
      };
      if (cam !== "overhead") {
        const far = along(16, 45, [[0, 0.3], [-3, 1.5], [3, 1.5]]);
        const ends = along(36, 60, [[0, 0.3]]);
        const pf = await E((ps) => ps.map(([x, y, h]) => window.__fog.project(x, y, h)), far);
        const pe2 = await E((ps) => ps.map(([x, y, h]) => window.__fog.project(x, y, h)), ends);
        const endCols = pe2.filter(Boolean).map((p) => patch(fog, p.x, p.y)).filter(Boolean);
        const fc = endCols.length >= 3 ? [0, 1, 2].map((k) => median(endCols.map((c) => c[k]))) : null;
        const ratios = [];
        if (fc) for (const p of pf) {
          if (!p) continue;
          const a = patch(clear, p.x, p.y), b = patch(fog, p.x, p.y);
          if (!a || !b) continue;
          const dc = dist(a, fc);
          if (dc > 8) ratios.push(dist(b, fc) / dc);
        }
        const m = median(ratios);
        result(ratios.length >= 3 && m < FAR_MAX, `far ${name}`, `median distance to the haze as drawn (rgb ${fc ? fc.map((x) => x.toFixed(0)).join(",") : "?"}; set #${fogHex.toString(16).padStart(6, "0")}), fog over clear, ${m.toFixed(2)} (limit ${FAR_MAX}) over ${ratios.length} far points down the street (${face.clear.toFixed(0)} tiles clear)`);
      } else {
        const far = along(7, 14, [[0, 0.1], [-1, 0.1], [1, 0.1]]);
        const bp = (await E((ps) => ps.map(([x, y, h]) => window.__fog.project(x, y, h)), far)).filter(Boolean);
        const a = [], b = [];
        for (const p of bp) {
          const pa = patch(clear, p.x, p.y), pb = patch(fog, p.x, p.y);
          if (pa && pb) a.push(lum(pa)), b.push(lum(pb));
        }
        const ratio = a.length ? sd(b) / Math.max(1e-6, sd(a)) : NaN;
        result(a.length >= 3 && ratio < FAR_MAX, `far ${name}`, `luminance spread of the road 7 to 14 tiles up the street, fog over clear, ${ratio.toFixed(2)} (limit ${FAR_MAX}) over ${a.length} points`);
      }
      // (3) Nothing over the lens.
      result(cover.share < LENS_MAX && cover.share * cover.alpha < LENS_SEEN_MAX, `lens ${name}`, `the weather particle seen most: ${(cover.share * 100).toFixed(1)}% of the view at alpha ${cover.alpha.toFixed(2)}, share times alpha ${(cover.share * cover.alpha).toFixed(3)} (limits ${LENS_MAX * 100}% and ${LENS_SEEN_MAX})`);
    }
  }
} finally {
  await browser.close();
  server.close();
}
console.log(failed ? `fog: ${failed} failed` : "fog: all passed");
process.exit(failed ? 1 : 0);
