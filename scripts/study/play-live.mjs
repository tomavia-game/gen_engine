import { createRequire } from "node:module";
import { existsSync, readFileSync, appendFileSync, writeFileSync, mkdirSync, readdirSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { initScript, snapshot, drainTap, domCheck, specIds, hudText } from "./live/page.mjs";
import { Player } from "./live/act.mjs";
import { loadState } from "./live/state.mjs";
import { writeReport } from "./live/report.mjs";
import { wreckScenario } from "./live/wreck.mjs";
import { pageBindings, makeTranslator, resolveKeyboard } from "./live/keys.mjs";
import { Sizer, parseSize } from "./live/size.mjs";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");

const argv = process.argv.slice(2);
const arg = (name, def) => {
  const i = argv.indexOf(`--${name}`);
  return i >= 0 ? argv[i + 1] : def;
};
const flag = (name) => argv.includes(`--${name}`);
const valued = new Set(["url", "game-id", "site", "out", "budget", "size", "play-size", "camera", "renderer", "from-state", "mode", "shot-every", "max-shots", "stuck", "choice", "sim-limit", "per-state", "scenario", "wreck-cameras", "wreck-start-hp", "wreck-time", "wreck-wait-max", "react", "with-save-sec", "passive-spot"]);
const positional = argv.filter((a, i) => !a.startsWith("--") && !(i > 0 && valued.has(argv[i - 1].replace(/^--/, ""))));
const runDir = positional[0] ? resolve(positional[0]) : "";
const site = (arg("site", process.env.STUDY_SITE ?? "https://gen-engine-ten.vercel.app")).replace(/\/$/, "");
let gameId = arg("game-id", "");
let token = "";
if (runDir) {
  const st = join(runDir, "state.json");
  if (existsSync(st)) gameId ||= JSON.parse(readFileSync(st, "utf8")).gameId ?? "";
  const sec = join(runDir, "secret.json");
  if (existsSync(sec)) token = JSON.parse(readFileSync(sec, "utf8")).editToken ?? "";
}
const url = arg("url", gameId ? `${site}/g/${gameId}` : "");
if (!url) {
  console.error("usage: play-live.mjs <run-dir> | --url URL | --game-id ID  [--out DIR] [--budget MIN] ...");
  process.exit(2);
}
gameId ||= /\/g\/([^/?#]+)/.exec(url)?.[1] ?? "";
const out = resolve(arg("out", runDir ? join(runDir, "live") : "study-live"));
const budgetMs = Number(arg("budget", "40")) * 60000;
const shotSize = parseSize(arg("size", "1280x720"));
const [W, H] = [shotSize.w, shotSize.h];
const playSize = parseSize(arg("play-size", ""));
const camera = arg("camera", "");
const renderer = arg("renderer", "3d");
const fromState = arg("from-state", "");
const mode = arg("mode", "guide");
if (!["guide", "tour", "passive"].includes(mode)) {
  console.error(`unknown --mode ${mode} (guide, tour or passive)`);
  process.exit(2);
}
const passiveSpot = (() => {
  const v = arg("passive-spot", "");
  if (!v) return null;
  const [x, y] = v.split(",").map(Number);
  return Number.isFinite(x) && Number.isFinite(y) ? { x, y } : null;
})();
const touch = flag("touch");
const shotEvery = Number(arg("shot-every", "30"));
const maxShots = Number(arg("max-shots", "300"));
const stuckSec = Number(arg("stuck", mode === "tour" ? "25" : "40"));
const choice = arg("choice", "first");
const perState = Number(arg("per-state", "90"));
const simLimit = Number(arg("sim-limit", "0"));

mkdirSync(out, { recursive: true });
const logFile = join(out, "log.jsonl");
writeFileSync(logFile, "");
const t0 = Date.now();
const deadline = t0 + budgetMs;
const run = {
  url, gameId, out, size: `${W}x${H}`, playSize: playSize ? `${playSize.w}x${playSize.h}` : "", camera: camera || "game default", renderer, mode, touch, fromState, startedAt: new Date(t0).toISOString(),
  beats: [], findings: [], errors: [], failedRequests: [], stuck: [], injected: [], deaths: [], dom: new Map(), shots: 0,
  title: "", view: "", open: false, family: "", ending: null, lastSnap: null, firstTick: null, simStart: 0, budgetHit: false, renderers: [],
  counts: {}, speed: [],
};

function log(rec) {
  appendFileSync(logFile, JSON.stringify({ wall: Date.now() - t0, ...rec }) + "\n");
}
const say = (m) => console.log(`[${((Date.now() - t0) / 1000).toFixed(0).padStart(5)}s] ${m}`);

const browser = await chromium.launch({
  args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
  ...(process.env.HTTPS_PROXY ? { proxy: { server: process.env.HTTPS_PROXY, bypass: "localhost,127.0.0.1" } } : {}),
});
let sizer = null;
const context = await browser.newContext({
  viewport: playSize ? { width: playSize.w, height: playSize.h } : { width: W, height: H }, deviceScaleFactor: 1, ignoreHTTPSErrors: true,
  ...(touch ? { hasTouch: true, isMobile: true } : {}),
});
await context.addInitScript(initScript, { gameId, token, renderer: renderer === "auto" ? "" : renderer, camera, fight: flag("fight-log") });
const page = await context.newPage();
sizer = new Sizer(page, { shot: shotSize, play: playSize, log: (r) => log(r) });

let lastTick = 0;
page.on("pageerror", (e) => {
  const rec = { kind: "pageerror", text: (e.stack || e.message || String(e)).slice(0, 800), tick: lastTick };
  run.errors.push(rec);
  log(rec);
});
page.on("console", (m) => {
  if (m.type() !== "error" && m.type() !== "warning") return;
  const text = m.text().slice(0, 800);
  if (token && text.includes(token)) return;
  const rec = { kind: `console-${m.type()}`, text, tick: lastTick };
  if (m.type() === "error") run.errors.push(rec);
  log(rec);
});
page.on("requestfailed", (r) => {
  const rec = { kind: "requestfailed", url: r.url().slice(0, 300), why: r.failure()?.errorText ?? "", tick: lastTick };
  if (/favicon|_vercel\/insights|speed-insights/.test(rec.url)) return;
  run.failedRequests.push(rec);
  log(rec);
});
page.on("response", (r) => {
  if (r.status() < 400) return;
  const rec = { kind: "http", status: r.status(), url: r.url().slice(0, 300), tick: lastTick };
  if (/favicon|_vercel\/insights/.test(rec.url)) return;
  run.failedRequests.push(rec);
  log(rec);
});

function resolveStates(x, dir) {
  if (!x) return [];
  const sdir = dir ? join(dir, "states") : "";
  const files = [];
  const inDir = (d, filter) => readdirSync(d).filter((f) => f.endsWith(".json") && filter(f)).map((f) => join(d, f))
    .sort((a, b) => statSync(a).mtimeMs - statSync(b).mtimeMs || a.localeCompare(b));
  for (const part of x.split(",")) {
    if (existsSync(part) && statSync(part).isDirectory()) files.push(...inDir(part, () => true));
    else if (existsSync(part)) files.push(resolve(part));
    else if (sdir && part === "all") files.push(...inDir(sdir, () => true));
    else if (sdir && part === "missions") files.push(...inDir(sdir, (f) => !/-\d+\.json$|~/.test(f)));
    else if (sdir && existsSync(join(sdir, `${part}.json`))) files.push(join(sdir, `${part}.json`));
    else throw new Error(`--from-state: no state "${part}"${sdir ? ` (looked in ${sdir})` : ""}`);
  }
  return files;
}

const S = async () => {
  try {
    const s = await page.evaluate(snapshot);
    if (s) {
      lastTick = s.tick;
      run.lastSnap = s;
    }
    return s;
  } catch (e) {
    if (/Execution context was destroyed|Target closed/.test(e.message)) return null;
    throw e;
  }
};
const simSec = (s) => +(((s?.tick ?? 0) - (run.firstTick ?? 0)) / 60).toFixed(1);
const left = () => deadline - Date.now();
class Budget extends Error {}
class TitleDone extends Error {}

async function waitTicks(n, wallCap = 180000) {
  const s0 = await S();
  if (!s0) return;
  const target = s0.tick + n;
  const cap = Math.min(wallCap, Math.max(1000, left()));
  try {
    await page.waitForFunction(
      (t) => {
        const c = document.querySelector("[data-gen-player]")?.__genPlayer;
        const s = c?.state;
        if (!s) return false;
        if (c.paused || window.__study?.hold || !["playing", "transition", "sleep"].includes(s.mode)) return true;
        return s.tick >= t;
      },
      target,
      { timeout: cap, polling: 100 },
    );
  } catch (e) {
    if (left() <= 0) throw new Budget();
    const s = await S();
    log({ kind: "stall", note: `waited ${cap} ms for ${n} ticks`, tick: s?.tick, mode: s?.mode, paused: s?.paused });
    say(`stalled waiting for ticks (mode ${s?.mode}, tick ${s?.tick})`);
  }
  if (left() <= 0) throw new Budget();
}

async function settle(wall = 30000) {
  try {
    await page.waitForFunction(() => {
      const c = document.querySelector("[data-gen-player]")?.__genPlayer;
      const r = c?.renderer;
      if (!r || !c.state) return false;
      if (r.cur !== undefined && r.cur?.area?.id !== c.state.areaId) return false;
      if (typeof r.fadeAmt === "number" && r.fadeAmt > 0.05) return false;
      if (r.loading) return false;
      const o = r.open;
      return !o || c.state.areaId !== "open" || o.pending(o.cam.fx, o.cam.fy) === 0;
    }, null, { timeout: wall, polling: 300 });
  } catch {
    log({ kind: "settle-timeout", wall });
  }
}

let ids = [];
const shotNames = new Set();
async function shot(beat, note = "", opts = {}) {
  const s = await S();
  const periodic = beat === "periodic";
  if (run.shots >= maxShots || (periodic && run.shots >= maxShots * 0.8)) {
    record(beat, note, "", s);
    return "";
  }
  if (!opts.raw) await keys.release();
  const file = await sizer.atShot(() => shootNow(beat, s, opts));
  record(beat, note, file, s);
  return file;
}

async function shootNow(beat, s, opts) {
  if (!opts.raw) await settle(opts.settle ?? (s?.open ? 20000 : 8000));
  if (touch && !opts.raw && s?.mode === "playing") {
    await page.touchscreen.tap(W * 0.5, H * 0.32).catch(() => {});
    await page.waitForTimeout(400);
  }
  const n = String(++run.shots).padStart(3, "0");
  const safe = beat.replace(/[^a-zA-Z0-9_-]+/g, "_").slice(0, 48);
  const file = `${n}-${safe}.png`;
  try {
    await page.screenshot({ path: join(out, file), timeout: 180000 });
  } catch (e) {
    log({ kind: "shot-failed", beat, why: e.message.slice(0, 200) });
    return "";
  }
  shotNames.add(file);
  let found = [];
  try {
    found = await page.evaluate(domCheck, ids);
  } catch {
  }
  for (const f of found) {
    if (run.dom.has(f.key)) {
      run.dom.get(f.key).count++;
      continue;
    }
    run.dom.set(f.key, { ...f, first: file, count: 1, tick: s?.tick });
    log({ kind: "dom", finding: f, shot: file, tick: s?.tick });
  }
  return file;
}

function record(beat, note, file, s) {
  const rec = {
    kind: "beat", beat, note, shot: file, tick: s?.tick, sim: simSec(s), mode: s?.mode, area: s?.area, region: s?.o?.region,
    pos: s?.x !== undefined ? [+s.x.toFixed(1), +s.y.toFixed(1)] : null, hp: s ? `${Math.round(s.hp)}/${s.maxHp}` : "",
    fps: s?.fps, renderer: s?.kind, info: s?.info ?? undefined,
    guide: s?.guide ? { text: s.guide.text, how: s.guide.how, why: s.guide.why, target: s.guide.t } : null,
    stage: s?.quests?.filter((q) => q.state === "active").map((q) => `${q.id}#${q.stage} ${q.progress}/${q.goal}`).join(", "),
  };
  run.beats.push(rec);
  log(rec);
  say(`${file || "(no shot)"} ${beat}${note ? `: ${note.slice(0, 120)}` : ""}`);
}

const MOUSE = { Mouse0: "left", Mouse1: "middle", Mouse2: "right" };
const keys = {
  held: new Set(),
  tr: (k) => ({ "@exit": "KeyE", "@handbrake": "ShiftLeft", "@horn": "KeyG" })[k] ?? k,
  async down(k) {
    const t = this.tr(k);
    if (!t) return;
    if (MOUSE[t]) await page.mouse.down({ button: MOUSE[t] });
    else await page.keyboard.down(t);
  },
  async up(k) {
    const t = this.tr(k);
    if (!t) return;
    if (MOUSE[t]) await page.mouse.up({ button: MOUSE[t] });
    else await page.keyboard.up(t);
  },
  async hold(list) {
    for (const k of [...this.held]) if (!list.includes(k)) {
      await this.up(k);
      this.held.delete(k);
    }
    for (const k of list) if (!this.held.has(k)) {
      await this.down(k);
      this.held.add(k);
    }
  },
  async release() {
    await this.hold([]);
  },
  async tap(k, ticks = 0) {
    await this.down(k);
    if (ticks) await waitTicks(ticks);
    else await page.waitForTimeout(60);
    await this.up(k);
  },
  async press(k) {
    const t = this.tr(k);
    if (!t) return;
    const vw = page.viewportSize() ?? { width: W, height: H };
    if (MOUSE[t]) await page.mouse.click(vw.width / 2, vw.height / 2, { button: MOUSE[t] });
    else await page.keyboard.press(t);
  },
};

const h = {
  page, S, waitTicks, shot, record, log, say, keys, settle, simSec, run, left, Budget,
  atShotSize: (fn) => sizer.atShot(fn),
  inject: async (inj) => {
    await sizer.mark();
    const r = await page.evaluate((i) => document.querySelector("[data-gen-player]").__genPlayer.sim.inject(i), inj);
    await sizer.mark({ ticks: false });
    return r;
  },
  opts: { mode, stuckSec, choice, shotEvery, touch, W, H, simLimit, trace: flag("trace"), react: Number(arg("react", "0.35")), bossTouch: !flag("no-boss-touch") && mode !== "passive", passiveSpot },
};

let exitCode = 0;
const onSignal = (sig) => {
  run.stopped = typeof sig === "string" ? sig : "a signal";
  say(`stopped from outside (${run.stopped}): writing the report`);
  finish().finally(() => process.exit(130));
};
process.on("SIGINT", onSignal);
process.on("SIGTERM", onSignal);
let finished = false;
async function finish() {
  if (finished) return;
  finished = true;
  run.wallMs = Date.now() - t0;
  await sizer?.mark().catch(() => {});
  if (sizer) run.sizes = sizer.summary();
  try {
    const tap = await page.evaluate(drainTap);
    run.counts = tap.counts;
  } catch {
  }
  writeReport(run, out);
  say(`report: ${join(out, "report.md")}`);
  await page.goto("about:blank", { timeout: 15000 }).catch(() => {});
  await new Promise((r) => setTimeout(r, 1000));
  await browser.close().catch(() => {});
}

async function enterPage(reload = false, tag = "") {
  await sizer.mark();
  if (reload) await page.reload({ waitUntil: "domcontentloaded", timeout: 120000 });
  else await page.goto(url, { waitUntil: "domcontentloaded", timeout: 120000 });
  await page.waitForTimeout(2500);
  const pre = await page.evaluate(() => ({
    notice: !!document.querySelector("[data-testid='content-notice']"),
    priv: /isn.t public yet/i.test(document.body.innerText),
    title: document.title,
  }));
  run.title = pre.title;
  if (pre.priv) {
    await shot("private", "the page says the game is not public: no token or the wrong token", { raw: true });
    throw new Error("the game is private to its creator and no valid token was given");
  }
  if (pre.notice) {
    await shot(`content_notice${tag}`, await page.evaluate(() => document.querySelector("[data-testid='content-notice']").innerText.replace(/\s+/g, " ")), { raw: true });
    await page.click("[data-testid='content-notice'] button, [data-testid='content-notice'] a").catch(async () => {
      await page.getByRole("button", { name: /play/i }).first().click();
    });
  } else await shot(`page${tag}`, pre.title, { raw: true });
  await page.waitForFunction(() => !!document.querySelector("[data-gen-player]")?.__genPlayer?.state, null, { timeout: 300000, polling: 500 });
  await page.waitForFunction(() => !!document.querySelector("[data-gen-player]")?.__genPlayer?.renderer, null, { timeout: 300000, polling: 500 });
}

try {
  say(`opening ${url.replace(/\?.*$/, "")}${token ? " (with the creator's token)" : ""}`);
  if (playSize) say(`playing at ${run.playSize}, screenshots and the DOM pass at ${run.size}`);
  await enterPage();
  ids = await page.evaluate(specIds);
  const b = await page.evaluate(pageBindings);
  if (b) {
    keys.tr = makeTranslator(b.kind, b.keyboard ?? resolveKeyboard(b.kind, b.game));
    run.bindings = { source: b.source, kind: b.kind, game: b.game?.keyboard ?? null, changed: keys.tr.map };
    log({ kind: "bindings", ...run.bindings });
    if (Object.keys(keys.tr.map).length) say(`bindings (${b.source}): ${Object.entries(keys.tr.map).map(([a, c]) => `${a}->${c || "(none)"}`).join(" ")}`);
  }
  let s = await S();
  run.view = s.view;
  run.open = s.open;
  run.family = s.family;
  run.renderers.push({ kind: s.kind, tick: s.tick });
  run.gameTitle = await page.evaluate(() => document.querySelector("[data-gen-player]").__genPlayer.spec.meta?.title ?? "");
  say(`game "${run.gameTitle}": view ${s.view}${s.open ? ` open world (${s.family})` : ""}, renderer ${s.kind}`);
  await page.waitForTimeout(1500);
  if (touch) await page.touchscreen.tap((playSize?.w ?? W) / 2, (playSize?.h ?? H) / 2);
  else await page.focus("[data-gen-player]").catch(() => {});

  if (flag("with-save")) {
    const p0 = new Player(h);
    await p0.opening();
    await p0.play({ limitSec: Number(arg("with-save-sec", "60")) });
    const saved = await page.evaluate(() => {
      const keysNow = () => Object.keys(localStorage).filter((k) => k.startsWith("gen:save:"));
      if (keysNow().length) return "a save point was reached in play";
      const c = document.querySelector("[data-gen-player]").__genPlayer;
      if (!c.saves) return "this game keeps no browser saves (only open worlds do)";
      c.saves.handle([{ t: "save", label: "" }]);
      return keysNow().length ? "no save point in the minute: written through the game's own save handler" : "the save handler wrote nothing";
    });
    run.save = saved;
    log({ kind: "save", what: saved });
    say(`save: ${saved}`);
    await enterPage(true, "_after_save");
    await page.waitForTimeout(1500);
  }
  if (flag("title-only")) {
    await page.waitForTimeout(1500);
    const st = await S();
    await shot(st?.mode === "title" ? "title" : `title_${st?.mode}`, await page.evaluate(hudText), { raw: true });
    run.titleOnly = true;
    throw new TitleDone();
  }
  const player = new Player(h);
  await player.opening();
  s = await S();
  run.firstTick = 0;
  const scenario = arg("scenario", "");
  if (scenario === "wreck") {
    await wreckScenario(h, player, { cameras: arg("wreck-cameras", "chase,overhead,first").split(","), startHp: Number(arg("wreck-start-hp", "0")), out, also2d: flag("wreck-2d"), time: arg("wreck-time", ""), waitMax: Number(arg("wreck-wait-max", "900")) });
  } else if (scenario) throw new Error(`unknown --scenario ${scenario}`);
  const states = scenario ? [] : resolveStates(fromState, runDir);
  if (states.length) run.segments = [];
  if (!states.length && !scenario) await player.play();
  for (const [i, file] of states.entries()) {
    s = await S();
    await sizer.mark();
    const what = await loadState(page, file, h);
    await sizer.mark({ ticks: false });
    run.injected.push({ tick: s.tick, sim: simSec(s), what: `start from ${file.replace(/^.*\//, "")}: ${what}`, state: true });
    log({ kind: "injected", what: `start from state ${file}: ${what}`, tick: s.tick });
    await waitTicks(10);
    const mission0 = (await S())?.quests?.find((q) => q.state === "active" && q.kind)?.id ?? "";
    const seg = { mission: mission0, file: file.replace(/^.*\//, ""), what, startTick: (await S())?.tick, injectedBefore: run.injected.length };
    run.segments.push(seg);
    await shot(`state_${seg.file.replace(/\.json$/, "")}`, what);
    player.reset();
    const r = await player.play({ limitSec: states.length > 1 ? perState : 0, segment: seg.file });
    const e = await S();
    const passed = !!e?.quests?.some((q) => q.state === "done" && seg.mission && q.id === seg.mission);
    Object.assign(seg, { endTick: e?.tick, result: r, sim: e ? +((e.tick - seg.startTick) / 60).toFixed(1) : 0, passed: r === "passed" || passed, jumps: run.injected.length - seg.injectedBefore });
    if (run.ending) break;
    if (i < states.length - 1) say(`state ${i + 1}/${states.length} done (${r}); next`);
  }
} catch (e) {
  if (e instanceof TitleDone) {
    say("title taken (--title-only)");
  } else if (e instanceof Budget) {
    run.budgetHit = true;
    say("budget reached: writing the report");
  } else if (run.stopped) {
    say(`after the stop: ${(e.message || String(e)).slice(0, 120)}`);
  } else {
    exitCode = 1;
    run.crash = (e.stack || e.message || String(e)).slice(0, 1500);
    log({ kind: "crash", text: run.crash });
    console.error(e);
    try {
      await page.screenshot({ path: join(out, "crash.png") });
    } catch {
    }
  }
} finally {
  await finish();
}
process.exit(exitCode);
