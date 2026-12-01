// Build and screenshot the 3D harness in headless Chromium (WebGL through SwiftShader).
// Usage: node scripts/shots3d.mjs [--out DIR] [--only a,b] [--size 1280x720] [--q name:query ...]
// Needs the game bundles: npx tsx scripts/build-games3d.ts
import { createRequire } from "node:module";
import { mkdir } from "node:fs/promises";
import { join, dirname } from "node:path";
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
const out = arg("out", "/tmp/gen-shots3d");
const only = arg("only", "");
const [W, H] = arg("size", "1280x720").split("x").map(Number);

export const SHOTS3D = [
  ["town_day", "game=town_day&t=5"],
  ["town_dusk_fixture", "game=top_lanternfox&t=4"],
  ["forest_night", "game=forest_night&t=6"],
  ["swamp_night_fixture", "game=top_lanternfox&area=marsh_road&t=5"],
  ["dungeon_dark", "game=dungeon_dark&t=5"],
  ["cellars_dark_fixture", "game=top_lanternfox&area=mill_cellars&t=5"],
  ["boss_telegraphs", "game=snow_arena&boss=1&t=1"],
  ["boss_volcano", "game=volcano_arena&boss=1&t=1"],
  ["desert_dusk", "game=desert_dusk&t=6"],
  ["crystal_eerie", "game=crystal_eerie&t=5"],
  ["castle_interior", "game=castle_interior&t=5"],
  ["swamp_storm", "game=swamp_rain&t=5"],
  ["mole_burrow", "game=ex_cozy_mole_post_office&t=4"],
  ["mole_meadow", "game=ex_cozy_mole_post_office&area=dewdrop_meadow&t=5"],
  ["town_day_low", "game=town_day&t=5&quality=low"],
];

async function shoot(list) {
  await mkdir(out, { recursive: true });
  await build({
    entryPoints: { harness3d: join(root, "dev/harness3d.ts") },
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
  const browser = await chromium.launch({
    args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
  });
  try {
    const page = await browser.newPage({ viewport: { width: W, height: H } });
    const logs = [];
    page.on("console", (m) => {
      if (m.type() === "error" || m.type() === "warning") logs.push(`[${m.type()}] ${m.text()}`);
    });
    page.on("pageerror", (e) => logs.push(`[pageerror] ${e.message}`));
    for (const [name, query] of list) {
      if (only && !only.split(",").some((o) => name.includes(o))) continue;
      logs.length = 0;
      const t0 = Date.now();
      await page.goto(`http://localhost:5181/harness3d.html?${query}&freeze=1`);
      await page.waitForFunction(() => window.__ready || window.__error, null, { timeout: 240000 });
      const err = await page.evaluate(() => window.__error);
      const file = join(out, `${name}.png`);
      await page.screenshot({ path: file });
      const perf = await page.evaluate(() => window.__perf3);
      console.log(`${file} ${Date.now() - t0}ms${err ? " ERROR " + err.split("\n").slice(0, 3).join(" | ") : ""}${perf ? " perf " + JSON.stringify(perf) : ""}`);
      for (const l of [...new Set(logs)].slice(0, 6)) console.log("   ", l.slice(0, 300));
    }
  } finally {
    await browser.close();
    server.close();
  }
}

const custom = [];
process.argv.forEach((a, i) => {
  if (a === "--q") {
    const v = process.argv[i + 1];
    const k = v.indexOf(":");
    custom.push([v.slice(0, k), v.slice(k + 1)]);
  }
});
await shoot(custom.length ? custom : SHOTS3D);
