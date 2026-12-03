// G2: screenshot the open-world HUD of the dev variants with every fleshing-out system on
// (player.html?game=...&flesh=1, dev/flesh.ts) on a desktop and a phone (portrait and
// landscape), in the states that show the new parts: the start, the status column (needs,
// companions, sneaking, the street event card), the prompt stack at a property door and a
// side job (city) or by an animal (survival), the map with its legend, and "What now?".
// Also checks that no two HUD boxes overlap in each shot and prints any it finds.
//
// Usage (one browser at a time on the build machine):
//   scripts/heavy.sh --browser node packages/runtime/scripts/flesh-hud.mjs --out DIR
// Options: --games open_saltmarrow,open_sundered_vale  --sizes desktop,portrait,landscape
//   --renderer 3d|2d (default 3d)  --seed 1  --only start,status,...
// Headless software WebGL runs far below real time: every wait is on sim ticks.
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
const out = arg("out", "/tmp/gen-flesh-hud");
const games = arg("games", "open_saltmarrow,open_sundered_vale").split(",");
const sizes = arg("sizes", "desktop,portrait,landscape").split(",");
const renderer = arg("renderer", "3d");
const seed = Number(arg("seed", "1"));
const only = arg("only", "");
const port = Number(arg("port", "5189"));
const SIZES = {
  desktop: { width: 1440, height: 900, touch: false },
  portrait: { width: 390, height: 844, touch: true },
  landscape: { width: 844, height: 390, touch: true },
};

await mkdir(out, { recursive: true });
await import("./build-dev.mjs");
const server = await serve(port);
const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const report = [];

/** HUD boxes that must not overlap: every visible element of these classes, by bounding box. */
const BOXES = [
  ".gx-stack", ".gx-fl-col > *", ".gx-ow-mini", ".gx-ow-right", ".gx-ow-mbtns", ".gx-tbtn", ".gx-next", ".gx-city",
  ".gx-ow-actbanner", ".gx-cl-todo-wrap", ".gx-helpbtn", ".gx-pausebtn", ".gx-cl-lesson", ".gx-stick-base",
];

async function run(game, sizeName) {
  const sz = SIZES[sizeName];
  const tag = `${game.replace("open_", "")}_${sizeName}${renderer === "2d" ? "_2d" : ""}`;
  const page = await browser.newPage({ viewport: { width: sz.width, height: sz.height }, ...(sz.touch ? { hasTouch: true, isMobile: true, deviceScaleFactor: 2 } : {}) });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.stack || e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await page.goto(`http://localhost:${port}/player.html?game=${game}&flesh=1&seed=${seed}&renderer=${renderer}&quality=low`);
  const ctl = (fn, a) => page.evaluate(fn, a);
  const S = () => ctl(() => {
    const c = document.querySelector("[data-gen-player]")?.__genPlayer;
    const s = c?.state;
    return { mode: s?.mode, tick: s?.tick ?? 0, dlg: !!s?.dialogue, area: s?.areaId };
  });
  const waitTicks = async (n) => {
    const t0 = (await S()).tick;
    await page.waitForFunction((t) => (document.querySelector("[data-gen-player]")?.__genPlayer?.state?.tick ?? 0) >= t, t0 + n, { timeout: 600000, polling: 250 });
  };
  const settle = async () => {
    await page.waitForFunction(() => {
      const r = document.querySelector("[data-gen-player]")?.__genPlayer?.renderer;
      const o = r?.open;
      return !!r && (!o || o.pending(o.cam.fx, o.cam.fy) === 0);
    }, null, { timeout: 600000, polling: 500 });
    await waitTicks(10);
  };
  const inject = (i) => ctl((x) => document.querySelector("[data-gen-player]").__genPlayer.sim.inject(x), i);
  const touchBack = async () => {
    if (!sz.touch) return;
    await page.touchscreen.tap(sz.width * 0.5, sz.height * 0.3);
    await page.waitForTimeout(300);
  };
  const overlaps = () => ctl((sel) => {
    const els = [];
    // Faded out itself or through an ancestor (the status column steps aside for the act banner).
    const faded = (e) => {
      for (let n = e; n && n.nodeType === 1; n = n.parentElement) if (Number(getComputedStyle(n).opacity) < 0.05) return true;
      return false;
    };
    for (const s of sel) for (const e of document.querySelectorAll(s)) {
      const r = e.getBoundingClientRect();
      const cs = getComputedStyle(e);
      if (r.width < 2 || r.height < 2 || cs.visibility === "hidden" || cs.display === "none" || faded(e) || e.closest("[hidden]")) continue;
      els.push({ s: s + (e.getAttribute("aria-label") ? `[${e.getAttribute("aria-label")}]` : ""), r, e });
    }
    const hits = [];
    for (let i = 0; i < els.length; i++) for (let j = i + 1; j < els.length; j++) {
      const a = els[i], b = els[j];
      if (a.e.contains(b.e) || b.e.contains(a.e)) continue;
      const w = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left);
      const h = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top);
      if (w > 4 && h > 4) hits.push(`${a.s} x ${b.s} (${Math.round(w)}x${Math.round(h)})`);
    }
    const off = els.filter((x) => x.r.left < -1 || x.r.top < -1 || x.r.right > innerWidth + 1 || x.r.bottom > innerHeight + 1).map((x) => `${x.s} off screen`);
    return [...hits, ...off];
  }, BOXES);
  const shot = async (name, opts = {}) => {
    if (only && !only.split(",").includes(name)) return;
    // A menu or "What now?" pauses the sim: no ticks to wait for then.
    if (opts.keepKind) await page.waitForTimeout(1200);
    else await settle();
    if (!opts.keepKind) await touchBack();
    const file = join(out, `${tag}_${name}.png`);
    await page.screenshot({ path: file, timeout: 240000 });
    const o = opts.noOverlap ? [] : await overlaps();
    report.push({ game, size: sizeName, name, file, overlaps: o });
    console.log(file, o.length ? `OVERLAPS: ${o.join("; ")}` : "no overlaps");
  };
  const click = (sel) => ctl((s) => {
    const e = document.querySelector(s);
    if (e) e.click();
    return !!e;
  }, sel);

  await page.waitForFunction(() => document.querySelector("[data-gen-player]")?.__genPlayer?.state, null, { timeout: 600000 });
  if (sz.touch) await page.touchscreen.tap(sz.width / 2, sz.height / 2);
  for (let i = 0; i < 40; i++) {
    const s = await S();
    if (s.mode === "playing" && !s.dlg) break;
    await page.keyboard.press(s.dlg ? "KeyE" : "Enter");
    await page.waitForTimeout(700);
  }
  await page.focus("[data-gen-player]");
  // A portrait phone is asked to turn sideways first; a player can play on anyway.
  await ctl(() => [...document.querySelectorAll("button")].find((b) => /play anyway/i.test(b.textContent || ""))?.click());
  await inject({ godMode: true });
  await shot("start");

  const city = game === "open_saltmarrow";
  // The status column, the event card and (city) the companion: what the new systems show at once.
  if (city) {
    await inject({ companions: ["benny_quill"], worldEvent: "mugging", abilities: ["sneak"] });
    await page.keyboard.press("KeyQ");
  } else {
    await inject({ needs: { hunger: 0.2, warmth: 0.3 }, items: { raw_venison: 2, wheat: 3 }, worldEvent: "supply_drop" });
  }
  await waitTicks(40);
  await shot("status");
  if (city) await page.keyboard.press("KeyQ");

  // The prompt stack at a place: the property and a side job (city), an animal (survival).
  const spots = await ctl((isCity) => {
    const c = document.querySelector("[data-gen-player]").__genPlayer;
    const a = c.builtWorld.areas.open;
    const poi = (id) => a.open.pois.find((p) => p.id === id);
    if (isCity) return ["quay_loft", "cab_rank"].map((id) => ({ id, p: poi(id)?.door ?? (poi(id) ? { x: poi(id).x, y: poi(id).y } : null) }));
    const goat = c.state.entities.find((e) => e.kind === "creature");
    return goat ? [{ id: "creature", p: { x: goat.x + 1, y: goat.y } }] : [];
  }, city);
  for (const s of spots) {
    if (!s.p) continue;
    await inject({ pos: { x: s.p.x + 0.5, y: s.p.y + 0.5 }, ...(city ? { items: { [await ctl(() => document.querySelector("[data-gen-player]").__genPlayer.spec.progression.currency)]: 5 } } : {}) });
    await waitTicks(30);
    await shot(`prompt_${s.id}`);
  }

  // The map with its legend, and "What now?" with the controls list.
  if (sz.touch) await click('.gx-ow-mbtn[aria-label="Map"]');
  else await page.keyboard.press("KeyM");
  await waitTicks(10);
  await shot("map", { keepKind: true, noOverlap: true });
  await page.keyboard.press("Escape");
  await waitTicks(10);
  if (sz.touch) await click('.gx-helpbtn');
  else await page.keyboard.press("KeyH");
  await page.waitForTimeout(800);
  await shot("help", { keepKind: true, noOverlap: true });
  if (errors.length) console.log("page errors:", errors.slice(0, 5).join("\n"));
  report.push({ game, size: sizeName, errors });
  await page.close();
}

try {
  for (const g of games) for (const s of sizes) {
    try {
      await run(g, s);
    } catch (e) {
      console.log(`${g} ${s} failed:`, e.message);
      report.push({ game: g, size: s, failed: e.message });
    }
  }
} finally {
  await writeFile(join(out, "report.json"), JSON.stringify(report, null, 1));
  await browser.close();
  server.close();
}
