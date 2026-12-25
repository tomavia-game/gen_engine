import { createRequire } from "node:module";
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { serve } from "./serve.mjs";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const arg = (name, fallback) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] : fallback;
};
const out = resolve(arg("out", "open-play"));
const game = arg("game", "open_stillwater");
const steps = (await import(pathToFileURL(resolve(arg("steps", ""))).href)).default;
const port = Number(arg("port", "5198"));
mkdirSync(out, { recursive: true });

execFileSync("npx", ["tsx", "scripts/build-open3d.ts", game], { cwd: root, stdio: "inherit" });
const { spec, world } = JSON.parse(readFileSync(join(root, `dev/dist/open3d/${game}.json`), "utf8"));
await import("./build-dev.mjs");
const server = await serve(port);
const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const player = `document.querySelector("[data-gen-player]")?.__genPlayer`;
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));
const run = (body) => page.evaluate(`(() => { const c = ${player}; ${body} })()`);
const ticks = async (n) => {
  const t0 = await run("return c.state.tick;");
  await page.waitForFunction(`${player}.state.tick >= ${t0 + n}`, null, { timeout: 900000, polling: 200 });
};
const drawn = () => page.waitForFunction(`(() => { const o = ${player}.renderer?.open; return !o || !o.cam || o.pending(o.cam.fx, o.cam.fy) === 0; })()`, null, { timeout: 900000, polling: 500 });
const shot = async (name) => {
  await drawn();
  await page.waitForTimeout(700);
  await page.screenshot({ path: join(out, `${game}_${name}.png`), timeout: 240000 });
  console.log(`shot ${name}`);
};
let failed = 0;
try {
  await page.goto(`http://localhost:${port}/player.html?bundle=../open3d/${game}&renderer=3d&quality=high&seed=${spec.meta.seed}`);
  await page.waitForFunction(`${player}?.state`, null, { timeout: 600000 });
  await steps({ page, run, ticks, shot, spec, world, start: async () => {
    for (let i = 0; i < 40; i++) {
      const s = await run("return { mode: c.state.mode, dlg: !!c.state.dialogue };");
      if (s.mode === "playing" && !s.dlg) return;
      await page.keyboard.press(s.dlg ? "KeyE" : "Enter");
      await page.waitForTimeout(700);
    }
    throw new Error("the game did not start");
  } });
} catch (e) {
  failed = 1;
  console.log(`FAIL ${String(e).slice(0, 800)}`);
}
for (const e of errors.slice(0, 5)) console.log(`page error: ${e.slice(0, 400)}`);
await browser.close();
server.close?.();
process.exit(failed || errors.length ? 1 : 0);
