import { createRequire } from "node:module";
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { serve } from "./serve.mjs";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const arg = (name, fallback) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] : fallback;
};
const out = resolve(arg("out", "open-scars"));
const game = arg("game", "open_saltmarrow");
const kinds = arg("kinds", "burned,flooded,collapsed,frozen,overgrown,emptied,rebuilt,occupied").split(",");
const cameras = arg("cameras", "chase,overhead,first").split(",");
const flat = process.argv.includes("--flat");
const hour = Number(arg("hour", "12"));
const port = Number(arg("port", "5199"));
mkdirSync(out, { recursive: true });

const name = `${game}_scars`;
execFileSync("npx", ["tsx", "scripts/scar-bundle.ts", game, name, kinds.join(",")], { cwd: root, stdio: "inherit" });
const { spec, world } = JSON.parse(readFileSync(join(root, `dev/dist/open3d/${name}.json`), "utf8"));
await import("./build-dev.mjs");
const server = await serve(port);
const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const player = () => document.querySelector("[data-gen-player]")?.__genPlayer;
let failed = 0;

const seen = (area, change) => {
  const all = [...change.opens, ...change.closes];
  const at = all[0] ?? { x: (change.tiles[0]?.[0] ?? 0) % area.w, y: Math.floor((change.tiles[0]?.[0] ?? 0) / area.w) };
  const cut = new Map(change.tiles);
  for (let r = 4; r < 30; r++) for (const [dx, dy] of [[0, 1], [1, 1], [-1, 1], [1, 0], [-1, 0], [0, -1]]) {
    const x = Math.floor(at.x + dx * r), y = Math.floor(at.y + dy * r);
    const i = y * area.w + x;
    if (area.tiles[i] === 0 && !cut.has(i)) return { x: x + 0.5, y: y + 0.5, yaw: Math.atan2(at.y - y, at.x - x) };
  }
  return { ...at, yaw: 0 };
};

for (const kind of kinds) {
  const area = world.areas.open;
  const stand = seen(area, area.scars[`scar_${kind}`]);
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  const evalIn = (body) => page.evaluate(`(() => { const c = (${player})(); ${body} })()`);
  const ticks = async (n) => {
    const t0 = await evalIn("return c.state.tick;");
    await page.waitForFunction(`(${player})().state.tick >= ${t0 + n}`, null, { timeout: 900000, polling: 200 });
  };
  try {
    await page.goto(`http://localhost:${port}/player.html?bundle=../open3d/${name}&renderer=${flat ? "2d" : "3d"}&quality=high&seed=${spec.meta.seed}`);
    await page.waitForFunction(`(${player})()?.state`, null, { timeout: 600000 });
    for (let i = 0; i < 40; i++) {
      const s = await evalIn("return { mode: c.state.mode, dlg: !!c.state.dialogue };");
      if (s.mode === "playing" && !s.dlg) break;
      await page.keyboard.press(s.dlg ? "KeyE" : "Enter");
      await page.waitForTimeout(700);
    }
    const shoot = async (when) => {
      for (const camera of flat ? ["flat"] : cameras) {
        await evalIn(`c.sim.inject({ pos: ${JSON.stringify({ x: stand.x, y: stand.y })}, godMode: true, hour: ${hour}, noTutorial: true }); ${flat ? "" : `c.camera.set("${camera}"); c.renderer.open.cam.yaw = ${stand.yaw};`}`);
        await ticks(30);
        if (!flat) await page.waitForFunction(`(() => { const o = (${player})().renderer?.open; return !!o && o.pending(o.cam.fx, o.cam.fy) === 0; })()`, null, { timeout: 900000, polling: 500 });
        await page.waitForTimeout(600);
        await page.screenshot({ path: join(out, `${game}_${kind}_${camera}_${when}.png`), timeout: 240000 });
      }
    };
    await shoot("before");
    await evalIn(`c.sim.inject({ flags: { shot_${kind}: true } });`);
    await ticks(90);
    const on = await evalIn("return (c.state.scars ?? []).map((s) => s.kind);");
    if (!on.includes(kind)) throw new Error(`the change did not happen: ${JSON.stringify(on)}`);
    await shoot("after");
    console.log(`${errors.length ? "FAIL" : "PASS"} ${kind}${errors.length ? `: ${errors[0]}` : ""}`);
    if (errors.length) failed++;
  } catch (e) {
    failed++;
    console.log(`FAIL ${kind}: ${String(e).slice(0, 400)} ${errors.join(" | ").slice(0, 400)}`);
  }
  await page.close();
}
writeFileSync(join(out, `${game}.json`), JSON.stringify(kinds));
await browser.close();
server.close?.();
process.exit(failed ? 1 : 0);
