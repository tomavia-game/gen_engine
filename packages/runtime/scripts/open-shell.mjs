// Play an open-world game in the real player shell (<GamePlayer>: the real world from buildWorld,
// the real sim, the real HUD, keyboard input) in headless Chromium, and screenshot it: the start,
// a minute of walking toward the guide's target (steering by turning the camera, so every step is
// camera-relative), dusk, night, driving (city), an interior (city), a turned camera. Also checks
// that "up" walks away from the camera at several camera headings, and records the renderer's
// counters at each shot.
//
// Usage (one browser at a time on the build machine):
//   scripts/heavy.sh --browser node packages/runtime/scripts/open-shell.mjs --game open_saltmarrow --seed 1 --out DIR
// Options: --size 1280x720, --renderer 3d|auto|2d (default 3d: no slow-frame fallback), --quality low|high,
//   --only start,walk,...  (step names), --minute <ticks of walking> (default 3600).
// Headless software WebGL runs far below real time: every wait is on sim ticks or renderer counters.
import { createRequire } from "node:module";
import { existsSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";
import { serve } from "./serve.mjs";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const arg = (name, def) => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : def;
};
const game = arg("game", "open_saltmarrow");
const seed = Number(arg("seed", "1"));
const out = arg("out", "/tmp/gen-open-shell");
const [W, H] = arg("size", "1280x720").split("x").map(Number);
const renderer = arg("renderer", "3d");
const quality = arg("quality", "");
const only = arg("only", "");
const minute = Number(arg("minute", "3600"));
const port = Number(arg("port", "5187"));
const city = game === "open_saltmarrow";

await mkdir(out, { recursive: true });
if (!existsSync(join(root, `dev/dist/open3d/${game}.json`))) execFileSync("npx", ["tsx", "scripts/build-open3d.ts"], { cwd: root, stdio: "inherit" });
await import("./build-dev.mjs");
const server = await serve(port);
const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const report = { game, seed, size: `${W}x${H}`, renderer, quality: quality || "auto", shots: {}, checks: {} };
const tag = `${game.replace("open_", "")}_s${seed}`;

try {
  const page = await browser.newPage({ viewport: { width: W, height: H } });
  const errors = [];
  const err = (t) => {
    if (!errors.includes(t)) console.log("   [page]", t.slice(0, 400));
    errors.push(t);
  };
  page.on("pageerror", (e) => err(e.stack || e.message));
  page.on("console", (m) => m.type() === "error" && err(m.text()));
  if (arg("probe", "")) await page.addInitScript(() => {
    window.__ins = [];
    const ib = Node.prototype.insertBefore, ac = Node.prototype.appendChild, rm = Element.prototype.remove;
    Node.prototype.insertBefore = function (n, r) { if (n.tagName === "CANVAS") window.__ins.push("ins " + new Error().stack.split("\n").slice(2, 5).join(" | ")); return ib.call(this, n, r); };
    Node.prototype.appendChild = function (n) { if (n.tagName === "CANVAS") window.__ins.push("app " + new Error().stack.split("\n").slice(2, 5).join(" | ")); return ac.call(this, n); };
    Element.prototype.remove = function () { if (this.tagName === "CANVAS") window.__ins.push("rm " + new Error().stack.split("\n").slice(2, 4).join(" | ")); return rm.call(this); };
  });
  const q = `bundle=../open3d/${game}&seed=${seed}&renderer=${renderer}${quality ? `&quality=${quality}` : ""}`;
  await page.goto(`http://localhost:${port}/player.html?${q}`);

  // Everything below reads the shell through the DOM hook GamePlayer leaves for tests.
  const ctl = (fn, a) => page.evaluate(fn, a);
  const S = () => ctl(() => {
    const c = document.querySelector("[data-gen-player]").__genPlayer;
    const s = c.state;
    const pe = s?.entities.find((e) => e.id === s.player.entity);
    const r = c.renderer;
    const o = r?.open;
    return {
      mode: s?.mode, tick: s?.tick ?? 0, area: s?.areaId, x: pe?.x, y: pe?.y, hour: s?.open?.clock.hour,
      yaw: c.view().yaw, kind: c.kind, driving: !!s?.open?.vehicle, ents: s?.entities.length ?? 0,
      pending: o ? o.pending(o.cam.fx, o.cam.fy) : 0, info: r?.info, cut: o?.stats.cut ?? 0, menu: s?.open?.menu ?? "",
      guide: s?.guide ? { text: s.guide.instruction, t: s.guide.target } : null, dlg: !!s?.dialogue,
    };
  });
  const waitTicks = async (n, limit = 240000) => {
    const t0 = (await S()).tick;
    try {
      await page.waitForFunction((t) => (document.querySelector("[data-gen-player]")?.__genPlayer?.state?.tick ?? 0) >= t, t0 + n, { timeout: limit, polling: 250 });
    } catch (e) {
      console.log("stalled waiting for ticks:", JSON.stringify(await S()), await ctl(() => ({ paused: document.querySelector("[data-gen-player]").__genPlayer.paused, hidden: document.visibilityState })));
      throw e;
    }
  };
  const settle = async () => {
    // Streaming has caught up around the camera and the open world's art has loaded.
    await page.waitForFunction(() => {
      const r = document.querySelector("[data-gen-player]")?.__genPlayer?.renderer;
      const o = r?.open;
      return !!r && (!o || o.pending(o.cam.fx, o.cam.fy) === 0);
    }, null, { timeout: 600000, polling: 500 });
    await ctl(() => document.querySelector("[data-gen-player]").__genPlayer.renderer?.open?.artReady);
    await waitTicks(20);
  };
  const shot = async (name) => {
    if (only && !only.split(",").includes(name)) return;
    await settle();
    const s = await S();
    const file = join(out, `${tag}_${name}.png`);
    await page.screenshot({ path: file });
    report.shots[name] = { file, ...s };
    console.log(file, JSON.stringify({ tick: s.tick, pos: [s.x?.toFixed(1), s.y?.toFixed(1)], yaw: +s.yaw.toFixed(2), hour: s.hour?.toFixed(1), kind: s.kind, calls: s.info?.calls, tris: s.info?.triangles, texMB: s.info?.texMB, ents: s.ents, cut: s.cut }));
  };
  const inject = (inj) => ctl((i) => document.querySelector("[data-gen-player]").__genPlayer.sim.inject(i), inj);
  const down = (k) => page.keyboard.down(k);
  const up = (k) => page.keyboard.up(k);

  // Title, intro and briefing: confirm until the game is playing and no dialogue is open.
  await page.waitForFunction(() => document.querySelector("[data-gen-player]")?.__genPlayer?.state, null, { timeout: 300000 });
  for (let i = 0; i < 40; i++) {
    const s = await S();
    if (s.mode === "playing" && !s.dlg) break;
    await page.keyboard.press(s.dlg ? "KeyE" : "Enter");
    await page.waitForTimeout(700);
  }
  await page.focus("[data-gen-player]");
  console.log("playing:", JSON.stringify(await S()));
  await shot("start");
  if (arg("probe", "")) {
    console.log((await ctl(() => window.__ins)).join("\n"));
    console.log(JSON.stringify(await ctl(() => [...document.querySelectorAll("canvas")].map((c) => `${c.width}x${c.height} parent=${c.parentElement?.tagName}.${c.parentElement?.className} mine=${c === document.querySelector("[data-gen-player]").__genPlayer.canvas} used=${c.dataset.used} ctx=${!!c.getContext("webgl2")}`)), null, 1));
    console.log(JSON.stringify(await ctl(() => document.elementsFromPoint(640, 360).map((e) => {
      const cs = getComputedStyle(e);
      return `${e.tagName}.${e.className} bg=${cs.backgroundColor} op=${cs.opacity} ${e.width ?? ""}x${e.height ?? ""}`;
    })), null, 1));
    throw new Error("probe done");
  }

  // "Up" walks away from the camera at any heading: turn, walk, compare.
  const dirs = [];
  for (const turnTicks of [0, 45, 45, 45]) {
    if (turnTicks) {
      await down("KeyX");
      await waitTicks(turnTicks);
      await up("KeyX");
    }
    await waitTicks(5);
    const a = await S();
    await down("KeyW");
    await waitTicks(50);
    await up("KeyW");
    await waitTicks(10);
    const b = await S();
    const dx = b.x - a.x, dy = b.y - a.y;
    const moved = Math.hypot(dx, dy);
    // Camera forward on the ground for yaw (clockwise from north, y down): (sin yaw, -cos yaw).
    const fx = Math.sin(b.yaw), fy = -Math.cos(b.yaw);
    const err = moved > 0.3 ? (Math.acos(Math.max(-1, Math.min(1, (dx * fx + dy * fy) / moved))) * 180) / Math.PI : null;
    dirs.push({ yawDeg: +((b.yaw * 180) / Math.PI).toFixed(1), moved: +moved.toFixed(2), errDeg: err === null ? null : +err.toFixed(1) });
  }
  report.checks.upIsAway = dirs;
  console.log("up is away from the camera:", JSON.stringify(dirs));
  await shot("turned");

  // A minute of play toward the guide's target, steering by turning the camera (X and Z) and holding W.
  const steer = async (ticks) => {
    let left = ticks;
    await down("KeyW");
    while (left > 0) {
      const s = await S();
      const t = s.guide?.t;
      let turn = 0;
      if (t && t.area === s.area && s.x !== undefined) {
        const bx = t.x - s.x, by = t.y - s.y;
        if (Math.hypot(bx, by) < 2.5) break;
        const fx = Math.sin(s.yaw), fy = -Math.cos(s.yaw);
        const cross = fx * by - fy * bx;
        const dot = fx * bx + fy * by;
        const ang = Math.atan2(cross, dot);
        if (Math.abs(ang) > 0.3) turn = ang > 0 ? 1 : -1;
      }
      if (turn) await down(turn > 0 ? "KeyX" : "KeyZ");
      await waitTicks(30);
      if (turn) await up(turn > 0 ? "KeyX" : "KeyZ");
      left -= 30;
    }
    await up("KeyW");
  };
  if (!only || only.includes("walk")) {
    await steer(minute);
    await shot("walk");
  }

  // Dusk and night where the player stands.
  await inject({ hour: city ? 19.2 : 19.4 });
  await shot("dusk");
  await inject({ hour: 23.2 });
  await shot("night");
  await inject({ hour: city ? 10 : 9 });

  if (city) {
    // Driving: a car of the game's own, owned, then accelerate and steer along the street.
    const veh = await ctl(() => document.querySelector("[data-gen-player]").__genPlayer.spec.vehicles?.find((v) => v.kind === "car")?.id);
    if (veh) {
      await inject({ vehicle: veh });
      await waitTicks(10);
      await down("KeyW");
      await waitTicks(150);
      await shot("drive");
      await inject({ hour: 20 });
      await waitTicks(120);
      await shot("drive_dusk");
      await up("KeyW");
      await inject({ hour: 10 });
    }
    // An interior entered through its door.
    const int = await ctl(() => Object.keys(document.querySelector("[data-gen-player]").__genPlayer.builtWorld.areas).find((a) => a.startsWith("int_")));
    if (int) {
      await inject({ area: int, anchor: "from:open" });
      await waitTicks(60);
      await shot("interior");
    }
  }
  report.errors = [...new Set(errors)].slice(0, 12);
  for (const e of report.errors) console.log("   ", e.slice(0, 300));
} catch (e) {
  if (e.message !== "probe done") throw e;
} finally {
  await writeFile(join(out, `${tag}_report.json`), JSON.stringify(report, null, 1));
  await browser.close();
  server.close();
}
