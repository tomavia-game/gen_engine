// Exercise <GamePlayer> in headless Chromium: verification mode (onShots) and
// a few seconds of live play with keyboard input.
// Usage: node scripts/player-check.mjs [--out DIR] [--engine scripted|real] [--game side_emberwake|top_lanternfox]
import { createRequire } from "node:module";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { serve } from "./serve.mjs";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const arg = (name, def) => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : def;
};
const out = arg("out", "/tmp/gen-player");
const engine = arg("engine", "scripted");
const game = arg("game", "side_emberwake");

await mkdir(out, { recursive: true });
await import("./build-dev.mjs");
const server = await serve(5181);
// --nowebgl: check the readable fallback when WebGL is unavailable.
const noGl = process.argv.includes("--nowebgl");
const browser = await chromium.launch({
  args: noGl ? ["--disable-3d-apis", "--disable-webgl", "--disable-webgpu"] : ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
if (noGl) {
  await page.goto(`http://localhost:5181/player.html?game=${game}`);
  await page.waitForTimeout(4000);
  await page.screenshot({ path: join(out, "nowebgl.png") });
  console.log(join(out, "nowebgl.png"), await page.evaluate(() => document.body.innerText.slice(0, 200)));
  await browser.close();
  server.close();
  process.exit(0);
}
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => m.type() === "error" && errors.push(m.text()));

const bundleArg = arg("bundle", "");
const q = `game=${game}${engine === "scripted" ? "&engine=scripted" : ""}${bundleArg ? `&bundle=${bundleArg}` : ""}`;
let t0 = Date.now();

// 1. Verification mode (skipped with --live).
if (!process.argv.includes("--live")) {
await page.goto(`http://localhost:5181/player.html?${q}&shots=1`);
await page.waitForFunction(() => window.__shots, null, { timeout: 300000 });
const shots = await page.evaluate(async () =>
  Promise.all(window.__shots.map(async (s) => {
    const b = await (await fetch(s.url)).blob();
    const buf = new Uint8Array(await b.arrayBuffer());
    let bin = "";
    for (const x of buf) bin += String.fromCharCode(x);
    return { label: s.label, data: btoa(bin) };
  })),
);
for (const s of shots) {
  const f = join(out, `shot_${game}_${s.label}.png`);
  await writeFile(f, Buffer.from(s.data, "base64"));
  console.log(f);
}
console.log(`onShots: ${shots.length} shots in ${Date.now() - t0}ms`);
}

// 2. Live play with the keyboard.
t0 = Date.now();
await page.goto(`http://localhost:5181/player.html?${q}`);
await page.waitForTimeout(2500);
await page.keyboard.press("Enter");
await page.keyboard.down("ArrowRight");
for (let i = 0; i < 4; i++) {
  await page.keyboard.press("Space");
  await page.keyboard.press("KeyJ");
  await page.waitForTimeout(500);
}
await page.keyboard.up("ArrowRight");
await page.screenshot({ path: join(out, `live_${game}.png`) });
const summary = await page.evaluate(() => {
  const s = document.querySelector("[data-gen-player]")?.__genPlayer?.state;
  if (!s) return null;
  const p = s.entities.find((e) => e.id === s.player.entity);
  const r = document.querySelector("[data-gen-player]")?.__genPlayer?.renderer;
  const g = r?.entities?.gfx?.get(s.player.entity);
  const dbg = g && { visible: g.root.visible, alpha: g.body.alpha, x: g.root.x, y: g.root.y, parent: !!g.root.parent, stageParent: !!r.entities.layer.parent, n: r.entities.gfx.size, cam: [r.cam.x, r.cam.y] };
  return { mode: s.mode, tick: s.tick, area: s.areaId, n: s.entities.length, player: p && { x: p.x, y: p.y, anim: p.anim, flags: p.flags }, camera: s.camera, dbg };
});
console.log("state", JSON.stringify(summary));
await page.keyboard.press("Escape");
await page.waitForTimeout(300);
await page.screenshot({ path: join(out, `paused_${game}.png`) });
console.log(join(out, `live_${game}.png`), `${Date.now() - t0}ms`);
if (errors.length) console.log("errors:\n  " + errors.slice(0, 10).join("\n  "));
await browser.close();
server.close();
