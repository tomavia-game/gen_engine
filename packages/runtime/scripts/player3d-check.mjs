// Mount the real <GamePlayer> (React StrictMode: mount, unmount, mount) on a 3D game bundle,
// start it, play a few seconds with keys held, and screenshot. Checks that the shell picks the
// 3D renderer, survives the remount and keeps one live WebGL canvas.
// Usage: node scripts/player3d-check.mjs [bundle=town_day] [--out DIR]
import { createRequire } from "node:module";
import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import { serve } from "./serve.mjs";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const arg = (name, def) => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : def;
};
const out = arg("out", "/tmp/gen-shots3d");
const bundle = process.argv[2] && !process.argv[2].startsWith("--") ? process.argv[2] : "town_day";
await mkdir(out, { recursive: true });
await import("./build-dev.mjs");
const server = await serve(5183);
const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  // The player page fetches ./dist/games/<bundle>.json; the 3D bundles sit beside that folder.
  await page.goto(`http://localhost:5183/player.html?bundle=../games3d/${bundle}`);
  await page.waitForFunction(() => document.querySelector("[data-gen-player]")?.__genPlayer?.state, null, { timeout: 180000 });
  await page.waitForTimeout(4000);
  await page.keyboard.press("Enter");
  await page.waitForTimeout(1500);
  await page.keyboard.press("Space");
  await page.keyboard.down("ArrowUp");
  await page.waitForTimeout(5000);
  await page.keyboard.up("ArrowUp");
  const info = await page.evaluate(() => {
    const host = document.querySelector("[data-gen-player]");
    const ctrl = host.__genPlayer;
    const canvases = [...document.querySelectorAll("canvas")];
    return {
      canvases: canvases.length,
      renderer: ctrl.renderer?.constructor?.name,
      mode: ctrl.state?.mode,
      tick: ctrl.state?.tick,
      calls: ctrl.renderer?.info?.calls,
    };
  });
  const file = join(out, `player3d_${bundle}.png`);
  await page.screenshot({ path: file });
  console.log(file, JSON.stringify(info));
  for (const e of [...new Set(errors)].slice(0, 8)) console.log("   ", e.slice(0, 300));
} finally {
  await browser.close();
  server.close();
}
