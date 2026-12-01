// Screenshots of the open-world 2D harness (dev/open2d.ts) in headless Chromium.
// Usage: node scripts/open2d-shots.mjs [--out DIR] [--only substring] [--q name:query ...]
// Run scripts/open2d-assets.ts first for library art (else everything draws its fallback).
import { createRequire } from "node:module";
import { mkdir } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import { serve } from "./serve.mjs";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const root = join(dirname(fileURLToPath(import.meta.url)), "..");

const arg = (name, def) => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : def;
};
const out = arg("out", "/tmp/gen-open2d");
const only = arg("only", "");
const [W, H] = arg("size", "1280x720").split("x").map(Number);

const SHOTS = [
  ["city_day", "game=open_saltmarrow&hour=12"],
  ["city_dusk", "game=open_saltmarrow&hour=19"],
  ["city_night", "game=open_saltmarrow&hour=23"],
  ["city_drive_night", "game=open_saltmarrow&hour=22&drive=1&at=40,63"],
  ["city_harbor_day", "game=open_saltmarrow&hour=11&at=100,96"],
  ["city_placeholders", "game=open_saltmarrow&hour=12&assets=none"],
  ["vale_day", "game=open_sundered_vale&hour=10"],
  ["vale_night", "game=open_sundered_vale&hour=23"],
  ["vale_highlands", "game=open_sundered_vale&hour=14&at=94,36"],
  ["vale_edits", "game=open_sundered_vale&hour=10&edits=1"],
  ["vale_low", "game=open_sundered_vale&hour=10&quality=low"],
];

const custom = [];
process.argv.forEach((a, i) => {
  if (a === "--q") {
    const v = process.argv[i + 1];
    const k = v.indexOf(":");
    custom.push([v.slice(0, k), v.slice(k + 1)]);
  }
});

await mkdir(out, { recursive: true });
await build({
  entryPoints: { open2d: join(root, "dev/open2d.ts") },
  outdir: join(root, "dev/dist"),
  bundle: true,
  format: "esm",
  platform: "browser",
  target: "es2022",
  sourcemap: true,
  define: { "process.env.NODE_ENV": '"development"' },
  banner: { js: "globalThis.process ??= { env: {} };" },
  logLevel: "warning",
});
const server = await serve(5181);
const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
try {
  const page = await browser.newPage({ viewport: { width: W, height: H } });
  const logs = [];
  page.on("console", (m) => { if (m.type() === "error" || m.type() === "warning") logs.push(`[${m.type()}] ${m.text()}`); });
  page.on("pageerror", (e) => logs.push(`[pageerror] ${e.message}`));
  for (const [name, query] of custom.length ? custom : SHOTS) {
    if (only && !only.split(",").some((o) => name.includes(o))) continue;
    logs.length = 0;
    const t0 = Date.now();
    await page.goto(`http://localhost:5181/open2d.html?${query}`);
    await page.waitForFunction(() => window.__ready || window.__error, null, { timeout: 120000 });
    const err = await page.evaluate(() => window.__error);
    const file = join(out, `${name}.png`);
    await page.screenshot({ path: file });
    const perf = await page.evaluate(() => window.__open);
    console.log(`${file} ${Date.now() - t0}ms${err ? " ERROR " + err.split("\n").slice(0, 3).join(" | ") : ""}${perf ? " " + JSON.stringify(perf) : ""}`);
    for (const l of logs.slice(0, 6)) console.log("   ", l);
  }
} finally {
  await browser.close();
  server.close();
}
