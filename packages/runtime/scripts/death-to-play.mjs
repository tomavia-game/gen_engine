import { createRequire } from "node:module";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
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
const GAMES = arg("games", "side_emberwake,top_lanternfox,open_saltmarrow").split(",");
const OPEN = new Set(["open_saltmarrow", "open_sundered_vale"]);
const queryOf = (game) => (OPEN.has(game) ? `bundle=../open3d/${game}&renderer=2d` : `game=${game}`);
const RUNS = Number(arg("runs", "5"));
const PRESS_MS = Number(arg("press", "50"));
const LIMIT_MS = Number(arg("limit", "900"));
const out = resolve(arg("out", "death-to-play"));
const port = Number(arg("port", "5197"));
mkdirSync(out, { recursive: true });

for (const game of GAMES.filter((g) => OPEN.has(g))) {
  if (!existsSync(join(root, `dev/dist/open3d/${game}.json`))) execFileSync("npx", ["tsx", "scripts/build-open3d.ts", game], { cwd: root, stdio: "inherit" });
}
await import("./build-dev.mjs");
const server = await serve(port);
const browser = await chromium.launch({ args: ["--disable-gpu"] });
const player = () => document.querySelector("[data-gen-player]")?.__genPlayer;
const rows = [["game", "kit", "run", "death_to_screen_ms", "death_to_play_ms", "presses", "frame_ms"].join("\t")];
const medians = [["game", "kit", "median_death_to_play_ms"].join("\t")];
let failed = 0;

async function enterPlay(page) {
  await page.waitForFunction(`(${player})()?.state`, null, { timeout: 600000 });
  for (let i = 0; i < 60; i++) {
    const s = await page.evaluate(`(() => { const s = (${player})().state; return { mode: s.mode, dlg: !!s.dialogue }; })()`);
    if (s.mode === "playing" && !s.dlg) return;
    await page.keyboard.press(s.dlg ? "KeyE" : "Enter");
    await page.waitForTimeout(400);
  }
  throw new Error("the game did not reach play");
}

const FOES = `(() => {
  const s = (${player})().state;
  const me = s.entities.find((e) => e.id === s.player.entity);
  return s.entities.filter((e) => e.kind === "enemy" || e.kind === "boss").sort((a, b) => Math.hypot(a.x - me.x, a.y - me.y) - Math.hypot(b.x - me.x, b.y - me.y));
})()`;

async function findFoes(page) {
  if (await page.evaluate(`!!(${player})().state.open`)) return;
  if (await page.evaluate(`${FOES}.length`)) return;
  const areas = await page.evaluate(`Object.keys((${player})().sim.world.areas)`);
  for (const area of areas) {
    await page.evaluate(`(${player})().sim.inject({ area: ${JSON.stringify(area)} })`);
    await page.waitForTimeout(500);
    if (await page.evaluate(`(${player})().state.mode === "playing" && ${FOES}.length > 0`)) return;
  }
  throw new Error("no area of this game has an enemy to die to");
}

async function die(page) {
  await findFoes(page);
  await page.evaluate(`(() => {
    const d = (window.__death = { dead: 0, screen: 0, play: 0, presses: 0, frames: 0 });
    const press = () => {
      if (d.play) return;
      for (const type of ["keydown", "keyup"]) window.dispatchEvent(new KeyboardEvent(type, { code: "Enter", key: "Enter", bubbles: true }));
      d.presses++;
      setTimeout(press, ${PRESS_MS});
    };
    const watch = () => {
      const m = (${player})().state.mode;
      const now = performance.now();
      if (m === "dead" && !d.dead) {
        d.dead = now;
        setTimeout(press, ${PRESS_MS});
      }
      if (d.dead) d.frames++;
      if (d.dead && !d.screen && document.querySelector(".gx-dead")) d.screen = now;
      if (d.dead && !d.play && m === "playing") d.play = now;
      if (!d.play) requestAnimationFrame(watch);
    };
    requestAnimationFrame(watch);
  })()`);
  const open = await page.evaluate(`!!(${player})().state.open`);
  for (let i = 0; i < 480; i++) {
    if (await page.evaluate("window.__death.dead > 0")) return;
    if (open) await page.evaluate(`(() => { const c = (${player})(); c.sim.inject({ godMode: false, hpPct: 1, ...((c.state.open.wanted?.level ?? 0) < 4 ? { wanted: 5 } : {}) }); })()`);
    else await page.evaluate(`(() => { const f = ${FOES}[0]; if (f) (${player})().sim.inject({ godMode: false, hpPct: 1, pos: { x: f.x, y: f.y } }); })()`);
    await page.waitForTimeout(250);
  }
  throw new Error("the player did not die in 120 s");
}

async function backToPlay(page) {
  await page.waitForFunction("window.__death.play > 0", null, { timeout: 20000, polling: 50 });
  return page.evaluate("window.__death");
}

for (const game of GAMES) {
  for (const kit of KITS) {
    const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
    const errors = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    try {
      await page.goto(`http://localhost:${port}/player.html?${queryOf(game)}&seed=1&hud=${kit}`);
      await enterPlay(page);
      await page.evaluate(`(${player})().sim.inject({ noTutorial: true })`);
      const times = [];
      for (let run = 1; run <= RUNS; run++) {
        await die(page);
        const d = await backToPlay(page);
        const screen = Math.round(d.screen - d.dead);
        const play = Math.round(d.play - d.dead);
        times.push(play);
        rows.push([game, kit, run, screen, play, d.presses, Math.round(play / Math.max(1, d.frames))].join("\t"));
        await page.waitForTimeout(700);
      }
      const sorted = [...times].sort((a, b) => a - b);
      const median = sorted[Math.floor(sorted.length / 2)];
      const ok = median <= LIMIT_MS && !errors.length;
      if (!ok) failed++;
      medians.push([game, kit, median].join("\t"));
      console.log(`${ok ? "PASS" : "FAIL"} ${game} ${kit}: death to play ${times.join(", ")} ms (median ${median}), pressing every ${PRESS_MS} ms${errors.length ? `; ${errors[0]}` : ""}`);
    } catch (e) {
      failed++;
      console.log(`FAIL ${game} ${kit}: ${String(e).slice(0, 240)}`);
      await page.screenshot({ path: join(out, `fail_${game}_${kit}.png`) }).catch(() => {});
    }
    await page.close();
  }
}

writeFileSync(join(out, "death-to-play.tsv"), `${rows.join("\n")}\n`);
writeFileSync(join(out, "death-to-play-medians.tsv"), `${medians.join("\n")}\n`);
console.log(`wrote ${join(out, "death-to-play.tsv")}`);
await browser.close();
server.close?.();
process.exit(failed ? 1 : 0);
