import { createRequire } from "node:module";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync } from "node:fs";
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

const KITS = arg("kits", "classic,ghost,tactical,arcade,diegetic,storybook,pixel").split(",");
const SIZES = {
  desktop: { viewport: { width: 1280, height: 720 } },
  phone: { viewport: { width: 667, height: 375 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
};
const GAMES = {
  first: {
    query: "bundle=../open3d/open_saltmarrow&renderer=3d&quality=high", camera: "first", yaw: 1.2, settle: 480,
    inject: { noTutorial: true, hour: 12, items: { pistol_item: 1, pistol_ammo: 24, bat_item: 1 }, wanted: 2, hpPct: 72 },
    ui: { type: "select_weapon", weapon: "pistol" },
  },
  chase: {
    query: "bundle=../open3d/open_sundered_vale&renderer=3d&quality=high", camera: "chase", yaw: 2.356, settle: 480,
    inject: { noTutorial: true, hour: 17, hpPct: 80 },
  },
  drive: {
    query: "bundle=../open3d/open_saltmarrow&renderer=3d&quality=high", camera: "chase", yaw: 1.571, settle: 480,
    inject: { noTutorial: true, hour: 12, vehicle: "sedan", hpPct: 100 },
  },
  side: { query: "game=side_emberwake", settle: 420, inject: { hpPct: 70 } },
  top: { query: "game=top_lanternfox", settle: 420, inject: { hpPct: 70 } },
};

const out = resolve(arg("out", "hud-real"));
const sizes = arg("sizes", "desktop,phone").split(",");
const games = arg("games", "first,chase,side,top").split(",");
const cols = Number(arg("cols", "2"));
const port = Number(arg("port", "5196"));
mkdirSync(join(out, "shots"), { recursive: true });

const bundles = new Set(games.flatMap((g) => /open3d\/(\w+)/.exec(GAMES[g].query)?.[1] ?? []));
const missing = [...bundles].filter((b) => !existsSync(join(root, `dev/dist/open3d/${b}.json`)));
if (missing.length) execFileSync("npx", ["tsx", "scripts/build-open3d.ts", ...missing], { cwd: root, stdio: "inherit" });
await import("./build-dev.mjs");
const server = await serve(port);
const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
let failed = 0;

const player = () => document.querySelector("[data-gen-player]")?.__genPlayer;

async function shoot(page, game, kit, size, file) {
  const g = GAMES[game];
  const touch = size === "phone";
  await page.goto(`http://localhost:${port}/player.html?${g.query}&seed=1&hud=${kit}`);
  await page.waitForFunction(`(${player})()?.state`, null, { timeout: 600000 });
  for (let i = 0; i < 40; i++) {
    const s = await page.evaluate(`(() => { const s = (${player})().state; return { mode: s.mode, dlg: !!s.dialogue }; })()`);
    if (s.mode === "playing" && !s.dlg) break;
    const box = touch ? await page.locator("[data-gx-autofocus]").first().boundingBox().catch(() => null) : null;
    if (box) await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
    else if (touch) await page.touchscreen.tap(SIZES[size].viewport.width / 2, SIZES[size].viewport.height / 2);
    else await page.keyboard.press(s.dlg ? "KeyE" : "Enter");
    await page.waitForTimeout(700);
  }
  const started = await page.evaluate(`(${player})().state.mode`);
  if (started !== "playing") throw new Error(`the game did not start: mode ${started}`);
  const ticks = async (n) => {
    const t0 = await page.evaluate(`(${player})().state.tick`);
    await page.waitForFunction(`(${player})().state.tick >= ${t0 + n}`, null, { timeout: 900000, polling: 200 });
  };
  await page.evaluate(`(() => { const c = (${player})(); c.sim.inject({ noTutorial: true }); ${g.camera ? `c.camera.set(${JSON.stringify(g.camera)});` : ""} })()`);
  await ticks(g.settle);
  await page.evaluate(`(() => {
    const c = (${player})();
    c.sim.inject(${JSON.stringify(g.inject)});
    ${g.ui ? `c.input?.pushUi?.(${JSON.stringify(g.ui)});` : ""}
    ${g.yaw !== undefined ? `c.renderer.open.cam.yaw = ${g.yaw};` : ""}
  })()`);
  await ticks(12);
  if (g.camera) {
    await page.waitForFunction(`(() => { const c = (${player})(); const o = c.renderer?.open; return !!o && o.pending(o.cam.fx, o.cam.fy) === 0; })()`, null, { timeout: 900000, polling: 500 });
  }
  if (touch) {
    const at = await page.evaluate(() => {
      const free = (x, y) => {
        const el = document.elementFromPoint(x, y);
        return !!el && (el.tagName === "CANVAS" || !el.closest("button,a,[data-gx-ui],[data-gx-avoid],.gx-tl,.gx-tr,.gx-ow-left,.gx-ow-right"));
      };
      for (const x of [8, 40, 90, 150]) for (let y = 200; y > 90; y -= 10) if (free(x, y)) return [x, y];
      return null;
    });
    if (at) await page.touchscreen.tap(at[0], at[1]);
  }
  const menu = await page.evaluate(`(() => { const c = (${player})(); const m = c.state.mode === "menu" ? c.state.open?.menu ?? "?" : ""; if (m) c.input?.pushUi?.({ type: "menu", menu: "" }); return m; })()`);
  if (menu) {
    console.log(`note ${game} ${size} ${kit}: the ${menu} menu was open and was closed`);
    await ticks(6);
  }
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(900);
  const shown = await page.evaluate(`({ mode: (${player})().state.mode, title: !!document.querySelector(".gx-title") })`);
  if (shown.mode !== "playing" || shown.title) throw new Error(`not in play at the shot: mode ${shown.mode}${shown.title ? ", title up" : ""}`);
  await page.screenshot({ path: file, timeout: 240000 });
}

for (const size of sizes) {
  const ctx = await browser.newContext(SIZES[size]);
  for (const game of games) {
    const tiles = [];
    for (const kit of KITS) {
      const file = join(out, "shots", `${game}_${size}_${kit}.png`);
      if (!existsSync(file)) {
        const page = await ctx.newPage();
        const errors = [];
        page.on("pageerror", (e) => errors.push(String(e)));
        try {
          await shoot(page, game, kit, size, file);
          console.log(`${errors.length ? "FAIL" : "PASS"} ${game} ${size} ${kit}${errors.length ? `: ${errors[0]}` : ""}`);
          if (errors.length) failed++;
        } catch (e) {
          failed++;
          console.log(`FAIL ${game} ${size} ${kit}: ${String(e).slice(0, 300)}`);
        }
        await page.close();
      }
      if (existsSync(file)) tiles.push({ kit, file });
    }
    const vp = SIZES[size].viewport;
    const w = size === "phone" ? vp.width * 2 : vp.width;
    const html = `<body style="margin:0;background:#111;font:600 22px system-ui;color:#fff"><div style="display:grid;grid-template-columns:repeat(${cols},${w}px);gap:14px;padding:14px">${tiles
      .map((t) => `<figure style="margin:0"><figcaption style="padding:4px 2px 8px">${t.kit === "classic" ? "classic (today)" : t.kit}</figcaption><img src="data:image/png;base64,${readFileSync(t.file).toString("base64")}" style="display:block;width:${w}px"></figure>`)
      .join("")}</div></body>`;
    const sheet = await browser.newPage({ viewport: { width: cols * (w + 14) + 14, height: 600 } });
    await sheet.setContent(html);
    await sheet.evaluate(() => Promise.all([...document.images].map((i) => i.decode().catch(() => undefined))));
    await sheet.screenshot({ path: join(out, `sheet_${game}_${size}.png`), fullPage: true });
    await sheet.close();
    console.log(`PASS sheet_${game}_${size}.png`);
  }
  await ctx.close();
}
await browser.close();
server.close?.();
process.exit(failed ? 1 : 0);
