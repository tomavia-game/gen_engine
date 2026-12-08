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
//   --only start,walk,...  (step names), --minute <ticks of walking> (default 3600),
//   --beats (play the first ten minutes beat by beat instead: open-beats.mjs; then night, barriers, interior),
//   --touch (a phone: touch emulated, the HUD in its touch layout; use with --size 390x844 or 844x390),
//   --camera overhead|chase|first (F1: the camera mode, set as the player's remembered choice; the
//   shot names get the mode; survival games add a "mine" shot facing a block).
// Headless software WebGL runs far below real time: every wait is on sim ticks or renderer counters.
import { createRequire } from "node:module";
import { existsSync, readFileSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";
import { serve } from "./serve.mjs";
import { playBeats, barriers } from "./open-beats.mjs";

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
// Generated games (build-open3d.ts --spec <file> <name>) play the city or the survival beats by their family.
const bundleFile = join(root, `dev/dist/open3d/${game}.json`);
const city = game === "open_saltmarrow" || (existsSync(bundleFile) && JSON.parse(readFileSync(bundleFile, "utf8")).spec?.open?.family === "city");
const beats = process.argv.includes("--beats");
const touch = process.argv.includes("--touch");
const camera = arg("camera", "");

await mkdir(out, { recursive: true });
if (!existsSync(join(root, `dev/dist/open3d/${game}.json`))) execFileSync("npx", ["tsx", "scripts/build-open3d.ts"], { cwd: root, stdio: "inherit" });
await import("./build-dev.mjs");
const server = await serve(port);
const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const report = { game, seed, size: `${W}x${H}`, renderer, quality: quality || "auto", shots: {}, checks: {}, beats: {} };
const tag = `${game.replace("open_", "")}_s${seed}${touch ? `_${W > H ? "land" : "port"}` : ""}${camera ? `_${camera}` : ""}`;
report.camera = camera || "default";

try {
  const page = await browser.newPage({ viewport: { width: W, height: H }, ...(touch ? { hasTouch: true, isMobile: true, deviceScaleFactor: 2 } : {}) });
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
  // The camera choice is the remembered one a player makes in the pause menu, kept per game
  // (player/camera.ts): answer every game's key with the mode asked for.
  if (camera) await page.addInitScript((m) => { const g = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return String(k).startsWith("gx.camera:") ? m : g.call(this, k); }; }, camera);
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
      yaw: c.view().yaw, pitch: c.view().pitch ?? 0, cam: c.view().mode ?? "overhead", kind: c.kind, driving: !!s?.open?.vehicle, ents: s?.entities.length ?? 0,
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
      // Back from an interior the open world is rebuilt: wait for it, not for the room's renderer.
      const c = document.querySelector("[data-gen-player]").__genPlayer;
      const wantOpen = !!c.builtWorld?.areas[c.state?.areaId]?.open;
      if (wantOpen && !o) return false;
      return !!r && (!o || o.pending(o.cam.fx, o.cam.fy) === 0);
    }, null, { timeout: 600000, polling: 500 });
    await ctl(() => document.querySelector("[data-gen-player]").__genPlayer.renderer?.open?.artReady);
    await waitTicks(20);
  };
  // On a phone the keys the script plays with switch the HUD to keyboard; a touch on an empty spot of
  // the world before each shot brings back the touch layout a player would see.
  const touchBack = async () => {
    if (!touch) return;
    await page.touchscreen.tap(W * 0.5, H * 0.32);
    await page.waitForTimeout(400);
  };
  const shot = async (name) => {
    if (only && !only.split(",").includes(name)) return;
    await settle();
    await touchBack();
    const s = await S();
    const file = join(out, `${tag}_${name}.png`);
    await page.screenshot({ path: file, timeout: 240000 });
    report.shots[name] = { file, ...s };
    console.log(file, JSON.stringify({ tick: s.tick, cam: s.cam, pos: [s.x?.toFixed(1), s.y?.toFixed(1)], yaw: +s.yaw.toFixed(2), hour: s.hour?.toFixed(1), kind: s.kind, calls: s.info?.calls, tris: s.info?.triangles, texMB: s.info?.texMB, ents: s.ents, cut: s.cut }));
  };
  const inject = (inj) => ctl((i) => document.querySelector("[data-gen-player]").__genPlayer.sim.inject(i), inj);
  const down = (k) => page.keyboard.down(k);
  const up = (k) => page.keyboard.up(k);

  // Title, intro and briefing: confirm until the game is playing and no dialogue is open.
  await page.waitForFunction(() => document.querySelector("[data-gen-player]")?.__genPlayer?.state, null, { timeout: 300000 });
  const raw = async (name) => {
    await touchBack();
    const file = join(out, `${tag}_${name}.png`);
    await page.screenshot({ path: file, timeout: 240000 });
    const s = await S();
    report.shots[name] = { file, ...s };
    console.log(file, JSON.stringify({ tick: s.tick, mode: s.mode, menu: s.menu }));
  };
  if (beats) {
    // The title card and the intro as the player first sees them.
    await page.waitForFunction(() => !!document.querySelector("[data-gen-player]")?.__genPlayer?.renderer, null, { timeout: 600000, polling: 500 });
    await page.waitForTimeout(1500);
    await raw("title");
  }
  if (touch) await page.touchscreen.tap(W / 2, H / 2);
  let introShot = false;
  for (let i = 0; i < 40; i++) {
    const s = await S();
    if (s.mode === "playing" && !s.dlg) break;
    if (beats && !introShot && s.mode !== "title") {
      introShot = true;
      await raw(`intro_${s.mode}`);
    }
    await page.keyboard.press(s.dlg ? "KeyE" : "Enter");
    await page.waitForTimeout(700);
  }
  // On a phone the input switches to touch with the first touch on the game.
  if (touch) await page.touchscreen.tap(W / 2, H * 0.45);
  await page.focus("[data-gen-player]", { timeout: 300000 });
  console.log("playing:", JSON.stringify(await S()));
  await shot("start");
  if (only === "start") throw new Error("probe done");
  if (renderer === "auto") {
    // Software GL is always slow: the shell must fall back to 2D by itself, keep the game, say so once
    // and offer the way back; then the pause menu setting switches again.
    const before = await S();
    await page.waitForFunction(() => document.querySelector("[data-gen-player]")?.__genPlayer?.kind === "2d", null, { timeout: 600000, polling: 500 });
    await page.waitForSelector("[data-gen-fallback]", { timeout: 60000 });
    // The notice stays 15 s of real time; headless software rendering is slow, so read it at once.
    const notice = await page.textContent("[data-gen-fallback]");
    await page.screenshot({ path: join(out, `${tag}_fallback_2d.png`) });
    // Keep the notice for the Back to 3D click below (it would time out while the slow page answers).
    const back = await ctl(() => !!document.querySelector("[data-gen-fallback] button"));
    const after = await S();
    report.checks.fallback = {
      notice, kind: after.kind, tickBefore: before.tick, tickAfter: after.tick, areaKept: before.area === after.area,
      moved: Math.hypot(after.x - before.x, after.y - before.y), canvases: await ctl(() => document.querySelectorAll("[data-gen-player] > canvas").length),
    };
    console.log("fallback:", JSON.stringify(report.checks.fallback), "button still shown:", back);
    // Back to 3D through the pause menu's setting, which keeps the same choice as the notice's button.
    await page.keyboard.press("Escape");
    await page.waitForSelector("[data-gx-graphics]", { timeout: 120000 });
    await page.click("[data-gx-graphics]");
    await page.keyboard.press("Escape");
    await page.waitForFunction(() => document.querySelector("[data-gen-player]")?.__genPlayer?.kind === "3d", null, { timeout: 300000, polling: 500 });
    await settle();
    report.checks.backTo3d = { kind: (await S()).kind, notice: !!(await page.$("[data-gen-fallback]")) };
    await page.screenshot({ path: join(out, `${tag}_back_3d.png`) });
    // The pause menu's Graphics setting again, to 2D.
    await page.keyboard.press("Escape");
    await page.waitForSelector("[data-gx-graphics]", { timeout: 60000 });
    await page.screenshot({ path: join(out, `${tag}_pause_graphics.png`) });
    await page.click("[data-gx-graphics]");
    await page.waitForFunction(() => document.querySelector("[data-gen-player]")?.__genPlayer?.kind === "2d", null, { timeout: 300000, polling: 500 });
    report.checks.pauseSetting = { kind: (await S()).kind, label: await page.textContent("[data-gx-graphics]") };
    console.log("back to 3D, then the pause setting:", JSON.stringify([report.checks.backTo3d, report.checks.pauseSetting]));
    throw new Error("probe done");
  }
  if (arg("probe", "")) {
    console.log((await ctl(() => window.__ins)).join("\n"));
    console.log(JSON.stringify(await ctl(() => [...document.querySelectorAll("canvas")].map((c) => `${c.width}x${c.height} parent=${c.parentElement?.tagName}.${c.parentElement?.className} mine=${c === document.querySelector("[data-gen-player]").__genPlayer.canvas} used=${c.dataset.used} ctx=${!!c.getContext("webgl2")}`)), null, 1));
    console.log(JSON.stringify(await ctl(() => document.elementsFromPoint(640, 360).map((e) => {
      const cs = getComputedStyle(e);
      return `${e.tagName}.${e.className} bg=${cs.backgroundColor} op=${cs.opacity} ${e.width ?? ""}x${e.height ?? ""}`;
    })), null, 1));
    throw new Error("probe done");
  }

  if (beats) {
    const aimAt = async (p) => {
      const sp = await ctl(([x, y]) => {
        const c = document.querySelector("[data-gen-player]").__genPlayer;
        const r = c.renderer.worldToScreen(x, y);
        const b = c.canvas.getBoundingClientRect();
        return { x: b.left + r.x, y: b.top + r.y };
      }, [p.x, p.y]);
      await page.mouse.move(sp.x, sp.y);
    };
    const selectBuild = (item) => ctl((id) => {
      const c = document.querySelector("[data-gen-player]").__genPlayer;
      const name = c.spec.items.find((i) => i.id === id)?.name;
      const b = name && [...document.querySelectorAll(".gx-ow-hot")].find((x) => (x.getAttribute("aria-label") || "").startsWith(`${name},`));
      if (b) b.click();
      return !!b;
    }, item);
    const h = { page, ctl, S, shot, raw, inject, waitTicks, down, up, steer: (t, target) => steer(t, target), aimAt, selectBuild, report, city };
    // --after-play: only what follows the play (night, barriers, the interior), for a quick look.
    if (!process.argv.includes("--after-play")) await playBeats(h);
    // Night where the player stands, then (city) in the towers of the centre.
    await inject({ hour: city ? 21.5 : 22.5 });
    await waitTicks(20);
    await shot("night_here");
    if (city) {
      const dt = await ctl(() => {
        const a = document.querySelector("[data-gen-player]").__genPlayer.builtWorld.areas.open;
        const d = a.open.districts.find((x) => x.biome === "downtown");
        const sub = a.open.districts.find((x) => x.biome === "suburbs");
        const node = (dd) => {
          if (!dd) return null;
          const cols = Math.ceil(a.w / a.open.districtCell);
          const idx = a.open.districts.indexOf(dd);
          let best = null, n = 0, sx = 0, sy = 0;
          a.open.districtMap.forEach((v, i) => { if (v === idx) { sx += (i % cols) + 0.5; sy += Math.floor(i / cols) + 0.5; n++; } });
          const cx = (sx / n) * a.open.districtCell, cy = (sy / n) * a.open.districtCell;
          let bd = Infinity;
          for (const q of a.open.roads.nodes) { const k = Math.hypot(q.x - cx, q.y - cy); if (k < bd) (bd = k), (best = { x: q.x, y: q.y }); }
          return best;
        };
        return { downtown: node(d), suburbs: node(sub) };
      });
      for (const [k, p] of Object.entries(dt)) {
        if (!p) continue;
        await inject({ pos: p });
        await waitTicks(20);
        await shot(`night_${k}`);
      }
      await inject({ hour: 10 });
      // A cut-away building by day: walk along a street with buildings between camera and player.
    }
    await inject({ hour: city ? 11 : 10 });
    await barriers(h);
  }
  // "Up" walks away from the camera at any heading: turn, walk, compare. In the open (the middle of the
  // widest road near the start, or the start in the wilds), so no wall deflects the walk.
  const home = await S();
  const open = beats ? null : await ctl(([sx, sy]) => {
    const a = document.querySelector("[data-gen-player]").__genPlayer.builtWorld.areas.open;
    const g = a.open.roads;
    let best = null, bs = Infinity;
    g.edges.forEach((e) => {
      if (e.kind !== "avenue" && e.kind !== "street") return;
      const A = g.nodes[e.a], B = g.nodes[e.b];
      const mx = (A.x + B.x) / 2, my = (A.y + B.y) / 2;
      const s = Math.hypot(mx - sx, my - sy) - e.w * 4 - Math.hypot(B.x - A.x, B.y - A.y) * 0.3;
      if (s < bs) (bs = s), (best = { x: mx, y: my, a: { x: A.x, y: A.y }, b: { x: B.x, y: B.y } });
    });
    return best;
  }, [home.x, home.y]);
  if (open) await inject({ pos: { x: open.x, y: open.y } });
  await waitTicks(10);
  const dirs = [];
  for (const turnTicks of beats ? [] : [0, 45, 45, 45]) {
    if (turnTicks) {
      await down("KeyX");
      await waitTicks(turnTicks);
      await up("KeyX");
    }
    await waitTicks(5);
    const a = await S();
    await down("KeyW");
    await waitTicks(20);
    await up("KeyW");
    const b = await S();
    const dx = b.x - a.x, dy = b.y - a.y;
    const moved = Math.hypot(dx, dy);
    // Camera forward on the ground for the heading held when the walk began (clockwise from north,
    // y down): (sin yaw, -cos yaw). A wall in the way deflects the walk, so the start is in the open.
    const fx = Math.sin(a.yaw), fy = -Math.cos(a.yaw);
    const err = moved > 0.3 ? (Math.acos(Math.max(-1, Math.min(1, (dx * fx + dy * fy) / moved))) * 180) / Math.PI : null;
    dirs.push({ yawDeg: +((b.yaw * 180) / Math.PI).toFixed(1), moved: +moved.toFixed(2), errDeg: err === null ? null : +err.toFixed(1) });
  }
  report.checks.upIsAway = dirs;
  console.log("up is away from the camera:", JSON.stringify(dirs));
  if (!beats) await shot("turned");
  if (open) await inject({ pos: { x: home.x, y: home.y } });

  // A minute of play toward the guide's target, steering by turning the camera (X and Z) and holding W.
  async function steer(ticks, target = null, stopArea = null) {
    let left = ticks;
    await down("KeyW");
    while (left > 0) {
      const s = await S();
      if (stopArea && s.area !== stopArea) break;
      const t = target ? { ...target, area: s.area } : s.guide?.t;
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
  }
  if (!beats && (!only || only.includes("walk"))) {
    await steer(minute);
    await shot("walk");
  }

  // Dusk and night where the player stands.
  if (!beats) {
    await inject({ hour: city ? 19.2 : 19.4 });
    await shot("dusk");
    await inject({ hour: 23.2 });
    await shot("night");
    await inject({ hour: city ? 10 : 9 });
  }

  if (!city && !beats && camera) {
    // Survival: face the nearest block and mine it (first person shows the tool swing).
    const blk = await ctl(() => {
      const c = document.querySelector("[data-gen-player]").__genPlayer;
      const s = c.state, pe = s.entities.find((e) => e.id === s.player.entity);
      const a = c.builtWorld.areas[s.areaId];
      const bl = a.open?.block;
      if (!bl || !pe) return null;
      let best = null, bd = Infinity;
      for (let y = Math.max(1, Math.floor(pe.y) - 14); y < Math.min(a.h - 1, pe.y + 14); y++) {
        for (let x = Math.max(1, Math.floor(pe.x) - 14); x < Math.min(a.w - 1, pe.x + 14); x++) {
          if (!bl[y * a.w + x]) continue;
          const d = Math.hypot(x + 0.5 - pe.x, y + 0.5 - pe.y);
          if (d > 2.5 && d < bd) (bd = d), (best = { x: x + 0.5, y: y + 0.5 });
        }
      }
      return best;
    });
    if (blk) {
      await steer(400, blk);
      await down("KeyK");
      await waitTicks(40);
      await shot("mine");
      await up("KeyK");
    }
  }

  if (city) {
    // Driving: a car of the game's own, owned, then accelerate and steer along the street.
    const veh = await ctl(() => document.querySelector("[data-gen-player]").__genPlayer.spec.vehicles?.find((v) => v.kind === "car")?.id);
    if (veh && open) {
      // From one end of that road toward the other, steering by "where I want to go" as a pad player does.
      await inject({ pos: open.a });
      await inject({ vehicle: veh });
      await waitTicks(10);
      await steer(200, open.b);
      await down("KeyW");
      await shot("drive");
      await up("KeyW");
      await inject({ hour: 20.5 });
      await inject({ pos: open.b });
      await inject({ vehicle: veh });
      await waitTicks(10);
      await steer(200, open.a);
      await down("KeyW");
      await shot("drive_night");
      await up("KeyW");
      await inject({ hour: 10 });
    }
    // An interior entered on foot through its door, as a player does.
    const door = await ctl(() => {
      const w = document.querySelector("[data-gen-player]").__genPlayer.builtWorld;
      const a = w.areas.open;
      const ex = a.exits.find((e) => e.toArea.startsWith("int_"));
      const poi = ex && a.open.pois.find((p) => p.interior === ex.toArea);
      return ex && poi ? { door: poi.door, to: ex.toArea, exit: { x: ex.rect.x + ex.rect.w / 2, y: ex.rect.y + ex.rect.h / 2 } } : null;
    });
    if (door) {
      await up("KeyW");
      await inject({ pos: door.door });
      await waitTicks(30);
      await steer(600, door.exit, "open");
      // A parked vehicle or a passer-by can block the door: then go in by injection, as a test would.
      if ((await S()).area === "open") await inject({ area: door.to });
      await waitTicks(90);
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
