// Lit windows at night stand on the drawn windows (src/render3d/open/windowCell.ts): screenshots of the
// reference city and a pixel check, written to docs/feedback/streams/b-visuals/windows/.
//
// Usage: node scripts/window-check.mjs [--tag after] [--out DIR] [--cameras chase,overhead,first]
//        [--raw DIR] (also keep the frames as raw RGBA there)  [--from DIR] (measure frames kept by --raw, no browser)
// Builds the open-world bundles first if missing. Run it through scripts/heavy.sh --browser.
//
// The check, per camera: the same view of open_saltmarrow is drawn at noon and at 23:00 (the scripted state,
// so the player and the camera stand still). In the noon frame the drawn glass is found by colour (the city's
// facades are red brick and pale plaster with blue-grey glass); in the night frame the lit windows are the
// bright warm pixels on the facades. Each lit window (a connected group of lit pixels) is paired with the
// drawn glass group nearest it, and the offset between the two centroids is reported in pixels, with the
// glass group's width for scale. The check passes when every pair's horizontal offset is under
// TOL of that window's width (a half window lit on its own is about a third of a window off).
// Windows are listed with their screen position, so storeys can be told apart on the pictures.
import { createRequire } from "node:module";
import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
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
const tag = arg("tag", "after");
const out = arg("out", join(repo, "docs/feedback/streams/b-visuals/windows"));
const cameras = arg("cameras", "chase,overhead,first").split(",");
const port = Number(arg("port", "5188"));
const W = 1280, H = 720;
const TOL = 0.15;
const MIN_LIT = 60;
// Windows narrower than this on screen are too far off to measure to a fraction of their width.
const MIN_W = 12;

const raw = arg("raw", ""), from = arg("from", "");
let browser = null, page = null, server = null;
if (!from) {
if (!existsSync(join(root, "dev/dist/open3d/open_saltmarrow.json"))) execFileSync("npx", ["tsx", "scripts/build-open3d.ts"], { cwd: root, stdio: "inherit" });
await build({
  entryPoints: { harnessOpen: join(root, "dev/harnessOpen.ts") }, outdir: join(root, "dev/dist"), bundle: true, format: "esm", platform: "browser", target: "es2022",
  sourcemap: true, define: { "process.env.NODE_ENV": '"development"' }, banner: { js: "globalThis.process ??= { env: {} };" }, logLevel: "warning",
});
await mkdir(out, { recursive: true });
server = await serve(port);
browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
page = await browser.newPage({ viewport: { width: W, height: H } });
page.on("pageerror", (e) => console.log(`[pageerror] ${e.message}`));
}

const shot = async (q, file) => {
  const key = q.replace(/[^a-z0-9]+/g, "_");
  if (from) return { w: W, h: H, data: await readFile(join(from, `${key}.rgba`)) };
  await page.goto(`http://localhost:${port}/harnessOpen.html?game=open_saltmarrow&${q}&freeze=1`);
  await page.waitForFunction(() => window.__ready || window.__error, null, { timeout: 900000 });
  const err = await page.evaluate(() => window.__error);
  if (err) throw new Error(err);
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
      small = s.toDataURL("image/webp", 0.7).split(",")[1];
    }
    return { w: c.width, h: c.height, data: btoa(bin), small };
  }, [png.toString("base64"), !!file]);
  if (file) {
    await writeFile(join(out, file), Buffer.from(r.small, "base64"));
    console.log("  wrote", join(out, file).replace(repo + "/", ""));
  }
  const data = Buffer.from(r.data, "base64");
  if (raw) await mkdir(raw, { recursive: true }), await writeFile(join(raw, `${key}.rgba`), data);
  return { w: r.w, h: r.h, data };
};

/** Grow a mask by r pixels each way (a box): the panes of one window, split by glazing bars, become one group. */
function dilate(mask, w, h, r) {
  const a = new Uint8Array(w * h), b = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (mask[y * w + x]) for (let d = -r; d <= r; d++) if (x + d >= 0 && x + d < w) a[y * w + x + d] = 1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (a[y * w + x]) for (let d = -r; d <= r; d++) if (y + d >= 0 && y + d < h) b[(y + d) * w + x] = 1;
  return b;
}

/**
 * Connected groups (4-neighbour) of `grow` (or of the mask itself), each measured on the pixels of `mask` it holds:
 * pixel count, centroid and box.
 */
function groups(mask, w, h, grow = mask) {
  const seen = new Uint8Array(w * h);
  const res = [];
  const stack = [];
  for (let s = 0; s < w * h; s++) {
    if (!grow[s] || seen[s]) continue;
    let n = 0, sx = 0, sy = 0, x0 = w, x1 = 0, y0 = h, y1 = 0;
    seen[s] = 1;
    stack.push(s);
    while (stack.length) {
      const i = stack.pop();
      const x = i % w, y = (i - x) / w;
      if (mask[i]) (n++, sx += x, sy += y), (x0 = Math.min(x0, x), x1 = Math.max(x1, x), y0 = Math.min(y0, y), y1 = Math.max(y1, y));
      for (const j of [i - 1, i + 1, i - w, i + w]) {
        if (j < 0 || j >= w * h || seen[j] || !grow[j]) continue;
        if ((j === i - 1 && x === 0) || (j === i + 1 && x === w - 1)) continue;
        seen[j] = 1;
        stack.push(j);
      }
    }
    if (n) res.push({ n, cx: sx / n, cy: sy / n, x0, x1, y0, y1 });
  }
  return res;
}

const px = (img, i) => [img.data[i * 4], img.data[i * 4 + 1], img.data[i * 4 + 2]];
/** Drawn glass by day: blue-grey, cooler than the brick and plaster around it, not the bright sky. */
const glassMask = (img) => {
  const m = new Uint8Array(img.w * img.h);
  for (let i = 0; i < m.length; i++) {
    const [r, g, b] = px(img, i);
    m[i] = b > r + 6 && b < 200 && g > 50 && Math.max(r, g, b) - Math.min(r, g, b) < 90 ? 1 : 0;
  }
  return m;
};
/** Lit windows by night: bright and warm (lamplight) or bright and cool (screens), well above the dark wall. */
const litMask = (img) => {
  const m = new Uint8Array(img.w * img.h);
  for (let i = 0; i < m.length; i++) {
    const [r, g, b] = px(img, i);
    m[i] = 0.299 * r + 0.587 * g + 0.114 * b > 150 ? 1 : 0;
  }
  return m;
};

const report = { tag, rule: `each lit window's centroid within ${TOL} of its drawn window's width (horizontally) of the drawn glass centroid`, cameras: {} };
try {
  for (const cam of cameras) {
    const noon = await shot(`hour=12&camera=${cam}`, `noon_${cam}.webp`);
    const night = await shot(`hour=23&camera=${cam}`, `night_${cam}_${tag}.webp`);
    const gm = glassMask(noon);
    // The sky and a blue car are not windows: a drawn window is narrower than 150 pixels in these views.
    const glass = groups(gm, W, H, dilate(gm, W, H, 3)).filter((g) => g.n >= 40 && g.x1 - g.x0 < 150 && g.y1 - g.y0 < 150);
    const lm = litMask(night);
    const pairs = [];
    for (const g of glass) {
      const gw = g.x1 - g.x0 + 1, gh = g.y1 - g.y0 + 1;
      // The city's windows stand upright; flat blue bits (a car's roof, a puddle of sky in the cobbles) are not windows.
      if (gw < MIN_W || gh < gw) continue;
      // The light that belongs to this window: lit pixels in its box widened by most of a window each way (a
      // half window lit on its own, with its share of lintel and sill, lies inside) and by a third of it up and down.
      const bx0 = Math.max(0, Math.floor(g.x0 - 0.75 * gw)), bx1 = Math.min(W - 1, Math.ceil(g.x1 + 0.75 * gw));
      const by0 = Math.max(0, Math.floor(g.y0 - 0.35 * gh)), by1 = Math.min(H - 1, Math.ceil(g.y1 + 0.35 * gh));
      let n = 0, sx = 0, sy = 0;
      for (let y = by0; y <= by1; y++) for (let x = bx0; x <= bx1; x++) if (lm[y * W + x]) n++, (sx += x), (sy += y);
      if (process.env.DEBUG_WIN) console.log("    glass", Math.round(g.cx), Math.round(g.cy), gw, gh, g.n, "lit", n);
      // An unlit window is not measured, nor one with a lamp or a sign beside it: a lit window (glass, frame,
      // lintel and sill) covers about twice the box of the glass found by day, a lit half about one box.
      if (n < Math.max(MIN_LIT, 0.4 * gw * gh) || n > 3.5 * gw * gh) continue;
      const cx = sx / n, cy = sy / n;
      pairs.push({ at: [Math.round(g.cx), Math.round(g.cy)], dx: +(cx - g.cx).toFixed(1), dy: +(cy - g.cy).toFixed(1), glassW: gw, litN: n, glassN: g.n, ok: Math.abs(cx - g.cx) <= TOL * gw });
    }
    pairs.sort((a, b) => a.at[1] - b.at[1] || a.at[0] - b.at[0]);
    const bad = pairs.filter((p) => !p.ok).length;
    report.cameras[cam] = { windows: pairs.length, off: bad, meanAbsDx: +(pairs.reduce((s, p) => s + Math.abs(p.dx), 0) / Math.max(1, pairs.length)).toFixed(1), pairs };
    console.log(`${cam}: ${pairs.length} lit windows paired, ${bad} off by more than ${TOL} of a window, mean |dx| ${report.cameras[cam].meanAbsDx}px`);
    for (const p of pairs) console.log(`   at ${p.at.join(",").padEnd(9)} dx ${String(p.dx).padStart(6)} dy ${String(p.dy).padStart(6)}  glass w ${p.glassW}${p.ok ? "" : "  OFF"}`);
  }
} finally {
  await browser?.close();
  server?.close();
}
await writeFile(join(out, `window-check-${tag}.json`), JSON.stringify(report, null, 1));
