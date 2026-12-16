// One look at the hero of a stored game in the dev player, with the library served from the tree under test.
// Usage: node hero-look.mjs <repo root> <out dir>
// The stored bundles point at the CDN; the copies made here point at /library so the file the deploy
// will publish (chr_chef_r1.webp) is the one the frames are cut from.
import { createRequire } from "node:module";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";

const root = process.argv[2];
const out = process.argv[3];
const require = createRequire(join(root, "packages/runtime/scripts/x.mjs"));
const { chromium } = require("playwright");

const games = [
  ["hero-da", "docs/study/2026-12-14-b/bundles/drowned-archive.json", 361983706],
  ["hero-ss", "docs/study/2026-12-14/bundles/sky-shepherd.json", 1719460051],
];

await mkdir(out, { recursive: true });
await import(join(root, "packages/runtime/scripts/build-dev.mjs"));
const { serve } = await import(join(root, "packages/runtime/scripts/serve.mjs"));
await mkdir(join(root, "packages/runtime/dev/dist/games"), { recursive: true });
for (const [name, p] of games) {
  const b = JSON.parse(await readFile(join(root, p), "utf8"));
  b.assets.base = "/library";
  await writeFile(join(root, "packages/runtime/dev/dist/games", `${name}.json`), JSON.stringify(b));
}

const server = await serve(5197);
const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 2 });
const page = await ctx.newPage();
const errors = [];
const failed = [];
const pictures = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
page.on("requestfailed", (r) => failed.push(`failed ${r.url()}`));
page.on("response", (r) => {
  if (r.status() >= 400) failed.push(`${r.status()} ${r.url()}`);
  if (/chef/.test(r.url())) pictures.push(`${r.status()} ${r.url()}`);
});

const centre = { x: 1280 / 2 - 220, y: 720 / 2 - 170, width: 440, height: 340 };
const state = () =>
  page.evaluate(() => {
    const s = document.querySelector("[data-gen-player]")?.__genPlayer?.state;
    return s ? { mode: s.mode, t: Math.round((s.t ?? 0) * 10) / 10, area: s.area, x: s.player?.x, y: s.player?.y } : null;
  });

for (const [name, , seed] of games) {
  errors.length = 0;
  failed.length = 0;
  pictures.length = 0;
  await page.goto(`http://localhost:5197/player.html?bundle=${name}&seed=${seed}`);
  await page.waitForTimeout(7000);
  await page.screenshot({ path: join(out, `${name}-0-title.png`) });
  console.log(name, "title", JSON.stringify(await state()));
  // Begin, then dismiss whatever the opening shows (intro lines, a first hint).
  for (let i = 0; i < 6; i++) {
    await page.keyboard.press("Enter");
    await page.waitForTimeout(900);
  }
  await page.waitForTimeout(1500);
  console.log(name, "after begin", JSON.stringify(await state()));
  await page.screenshot({ path: join(out, `${name}-1-idle.png`) });
  await page.screenshot({ path: join(out, `${name}-1-idle-centre.png`), clip: centre });
  await page.keyboard.down("ArrowRight");
  await page.waitForTimeout(450);
  await page.screenshot({ path: join(out, `${name}-2-walk-centre.png`), clip: centre });
  await page.waitForTimeout(160);
  await page.screenshot({ path: join(out, `${name}-2-walk2-centre.png`), clip: centre });
  await page.keyboard.up("ArrowRight");
  await page.keyboard.down("ArrowLeft");
  await page.waitForTimeout(500);
  await page.screenshot({ path: join(out, `${name}-3-left-centre.png`), clip: centre });
  await page.keyboard.up("ArrowLeft");
  await page.keyboard.down("KeyJ");
  await page.waitForTimeout(90);
  await page.screenshot({ path: join(out, `${name}-4-attack-centre.png`), clip: centre });
  await page.keyboard.up("KeyJ");
  await page.waitForTimeout(400);
  await page.screenshot({ path: join(out, `${name}-5-after.png`) });
  console.log(name, "end", JSON.stringify(await state()));
  console.log(name, "chef requests", JSON.stringify(pictures));
  console.log(name, "failed", JSON.stringify(failed.slice(0, 12)));
  console.log(name, "errors", JSON.stringify(errors.slice(0, 8)));
}
await browser.close();
server.close();
