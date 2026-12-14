// Play a generated game in the REAL player on the LIVE play page in headless Chromium, the way a person
// would: keyboard input following the on-screen guide, and record what a person would see. Stream J's
// "Real player" step (docs/feedback/streams/j-study.md).
//
//   scripts/heavy.sh --browser node scripts/study/play-live.mjs <run-dir> [options]
//   scripts/heavy.sh --browser node scripts/study/play-live.mjs --url https://gen-engine-ten.vercel.app/g/<id> --out DIR
//
// <run-dir> is a study game folder (study-runs/<round>/<slug>/): the game id comes from state.json
// (`gameId`) and the creator's edit token from secret.json (`editToken`), put into the page's storage
// before it loads as the site does for the browser that made the game. The token is never printed.
//
// Options:
//   --url URL          play this page instead (a published game needs no token); --game-id ID with --site
//   --out DIR          where to write (default <run-dir>/live)
//   --budget MIN       wall-clock minutes for the whole run (default 40); the report is written when it ends
//   --fight-log        log every foe tell, attack and shot, and with each hurt the foes, shots and zones within
//                      6 tiles (their anim and telegraphs): what hit the player (scripts/study/live/fights.mjs reads it)
//   --size WxH         viewport (default 1280x720, deviceScaleFactor 1): every screenshot and DOM pass is at it
//   --play-size WxH    play at this smaller viewport (e.g. 640x360: software WebGL draws more frames a second,
//                      and the sim advances a few steps per drawn frame) and resize to --size only to take
//                      each screenshot and its DOM pass (live/size.mjs); the report gives frames per second
//                      and sim seconds per wall minute for the time spent at each size
//   --camera overhead|chase|first   the open-world camera, as the player's remembered choice
//   --renderer 3d|2d|auto           open worlds: the renderer choice (default 3d: what a person with a GPU
//                      sees; auto lets the slow-frame watch fall back to 2D as it would on a slow device)
//   --from-state X     start from saved states (live/state.mjs: botplay's state files, an Injection, a
//                      MissionStart, a Sim.save string). X is a file, a directory (every state in it, in the
//                      order botplay wrote them), a comma list, or names under <run-dir>/states/ ("hot_crates",
//                      "missions" for every mission start, "all"). With several, each is played for
//                      --per-state SEC sim seconds (default 90) or until its mission passes, then the next.
//   --mode guide|tour|passive  guide: play like a person and stop where stuck; tour: when stuck, jump ahead by
//                      injection (logged as an injected jump) so every part of the game gets seen; passive: a
//                      player who never attacks: pass the intro, dialogue and cards as guide mode does, then
//                      wait at the spot farthest from what the game asks to look after (defend targets, else
//                      the marker), step out of telegraphs and run from foes, until the game ends or the
//                      budget runs out (no stuck beats). A weapon that fires by itself still fires.
//   --passive-spot X,Y passive mode: wait here (tiles, in the area play starts in) instead of the computed spot
//   --touch            a phone: touch emulated (the HUD's touch layout); input is still keys
//   --shot-every SEC   a periodic screenshot every SEC sim seconds (default 30)
//   --max-shots N      cap on screenshots (default 300)
//   --stuck SEC        sim seconds without progress before a stuck beat (default 40, 25 in tour mode)
//   --choice first|vary  dialogue answers (default first)
//   --sim-limit SEC    stop after this many sim seconds of play (default none)
//   --scenario wreck   instead of following the guide: steal a car and destroy a second one by ramming,
//                      with a shot at each damage stage in each camera (live/wreck.mjs; writes wreck.md).
//                      --wreck-cameras chase,overhead,first  --wreck-start-hp 0.35 (weakened after the intact shot)
//                      --wreck-2d (a frame of the husk with the graphics set to 2D at the end)
//                      --wreck-time day|night: first bring the game clock there as a player can (wait, up to
//                      --wreck-wait-max sim seconds, default 900; for day also sleep at a safehouse or bed nearby)
//   --title-only       load the page, take the content notice and the title at --size with the DOM pass
//                      (anything drawn over the start or Continue button), and stop
//   --with-save        first play a minute (--with-save-sec) so a browser save exists, reload, then go on
//                      (with --title-only: the title with Continue)
//   --no-boss-touch    skip the boss-touch probe (on by default: at each boss's intro the player walks into
//                      its body for 1.5 s before fighting and the report says whether touching it hurt)
//   --react SEC        reaction delay before stepping out of a telegraphed attack (default 0.35 sim s)
//   --trace            log what the player does each slice (position, keys held, target) to log.jsonl
//
// Survival open worlds (live/survive.mjs): steps to craft are done on the crafting screen ({craft}, the row the
// guide names, its Make button as often as asked), steps to place in build mode ({build}, the block on the
// hotbar, the mouse over a free cell next to the player while the status line says yes, a click); a red Food
// bar is answered with the food row's Eat button and a red Warmth bar by standing at a torch (placing one
// from the bag). Beds are slept in when the guide says so, like any other {interact} step.
//
// Headless software WebGL plays far below real time: every wait is on sim ticks, durations are sim time.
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
  // A local build (http://localhost:PORT/player.html, the runtime's dev player) is reached directly; the
  // relay only tunnels HTTPS. The game's pictures still come from the CDN through the proxy.
  ...(process.env.HTTPS_PROXY ? { proxy: { server: process.env.HTTPS_PROXY, bypass: "localhost,127.0.0.1" } } : {}),
});
// Opened at the play size when there is one; the Sizer resizes to the shot size around each screenshot.
let sizer = null;
const context = await browser.newContext({
  viewport: playSize ? { width: playSize.w, height: playSize.h } : { width: W, height: H }, deviceScaleFactor: 1, ignoreHTTPSErrors: true,
  ...(touch ? { hasTouch: true, isMobile: true } : {}),
});
await context.addInitScript(initScript, { gameId, token, renderer: renderer === "auto" ? "" : renderer, camera, fight: flag("fight-log") });
const page = await context.newPage();
sizer = new Sizer(page, { shot: shotSize, play: playSize, log: (r) => log(r) });

// ---------------------------------------------------------------- what the page reports
let lastTick = 0;
page.on("pageerror", (e) => {
  const rec = { kind: "pageerror", text: (e.stack || e.message || String(e)).slice(0, 800), tick: lastTick };
  run.errors.push(rec);
  log(rec);
});
page.on("console", (m) => {
  if (m.type() !== "error" && m.type() !== "warning") return;
  const text = m.text().slice(0, 800);
  // A token must never reach the log: the page does not print it, but be sure.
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

/** The state files --from-state names, in play order. */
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

// ---------------------------------------------------------------- helpers handed to the player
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

/** Wait until the sim has run n more ticks (or the world is frozen by a menu, or the budget ends). */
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
        // Frozen worlds do not tick: menus, offers, the failed card, dialogue in open worlds, pause, and the
        // wreck scenario's blast hold (page.mjs) until the script releases it.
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

/**
 * The picture is ready: the renderer has built the area the sim is in and faded back in (Renderer2D and
 * Renderer3D: `cur.area`, `fadeAmt`; after an area change the old area or a blank plane shows until then),
 * and an open world's streaming has caught up around the camera. Bounded wait; fields a build does not
 * have count as ready.
 */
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
/** A screenshot with the DOM pass and a log line. Returns the file name, or "" past the cap. */
async function shot(beat, note = "", opts = {}) {
  const s = await S();
  const periodic = beat === "periodic";
  // Leave room for the beats that matter: periodic shots stop at 80% of the cap.
  if (run.shots >= maxShots || (periodic && run.shots >= maxShots * 0.8)) {
    record(beat, note, "", s);
    return "";
  }
  // Let go of the keys first: a shot takes wall seconds, and keys held through it keep the player walking
  // (and a chase or first-person view turning, by the page's clock) with nobody looking. The next slice
  // presses what it needs again.
  if (!opts.raw) await keys.release();
  const file = await sizer.atShot(() => shootNow(beat, s, opts));
  record(beat, note, file, s);
  return file;
}

/** Settle, shoot and run the DOM pass, at the shot size (shot() puts the page there first). */
async function shootNow(beat, s, opts) {
  if (!opts.raw) await settle(opts.settle ?? (s?.open ? 20000 : 8000));
  // On a phone the keys the script plays with switch the HUD to its keyboard layout; a touch on an empty
  // spot of the world brings back the touch layout a player would see (as open-shell.mjs does).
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
    /* the page navigated */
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

// Every key the player presses goes through the game's own bindings (live/keys.mjs): the player is
// written with the default keys and `tr` maps each to what this game binds to the same action.
const MOUSE = { Mouse0: "left", Mouse1: "middle", Mouse2: "right" };
const keys = {
  held: new Set(),
  // Until the game's bindings are read: the defaults, with the named actions keys.mjs adds.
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
  // Screenshots taken outside shot() (the wreck scenario) go through this so they are at the shot size too.
  atShotSize: (fn) => sizer.atShot(fn),
  inject: async (inj) => {
    // A jump moves the sim's clock without play: close the time played so far, and do not count the jump.
    await sizer.mark();
    const r = await page.evaluate((i) => document.querySelector("[data-gen-player]").__genPlayer.sim.inject(i), inj);
    await sizer.mark({ ticks: false });
    return r;
  },
  opts: { mode, stuckSec, choice, shotEvery, touch, W, H, simLimit, trace: flag("trace"), react: Number(arg("react", "0.35")), bossTouch: !flag("no-boss-touch") && mode !== "passive", passiveSpot },
};

// ---------------------------------------------------------------- the run
let exitCode = 0;
const onSignal = (sig) => {
  // Stopped from outside (a queue's timeout, Ctrl-C): not a crash of the script, whatever fails after.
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
    /* closed */
  }
  writeReport(run, out);
  say(`report: ${join(out, "report.md")}`);
  // Leave the page as a person closing the tab does, so the player's telemetry batch is sent.
  // (navigator.webdriver is never masked: the site can tell this is a scripted session.)
  await page.goto("about:blank", { timeout: 15000 }).catch(() => {});
  await new Promise((r) => setTimeout(r, 1000));
  await browser.close().catch(() => {});
}

/** Load the page (or reload it), pass the content notice as a person does, and wait for the player. */
async function enterPage(reload = false, tag = "") {
  await sizer.mark();
  if (reload) await page.reload({ waitUntil: "domcontentloaded", timeout: 120000 });
  else await page.goto(url, { waitUntil: "domcontentloaded", timeout: 120000 });
  await page.waitForTimeout(2500);
  // The page before the game: a private-game card, a load error, or a content notice with a Play button.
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
  // The game's bindings: from the player when it exposes them, else the kind's defaults with spec.controls on top.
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
    // A browser save from a minute of play in this same context, then a reload: the title offers Continue.
    const p0 = new Player(h);
    await p0.opening();
    await p0.play({ limitSec: Number(arg("with-save-sec", "60")) });
    const saved = await page.evaluate(() => {
      const keysNow = () => Object.keys(localStorage).filter((k) => k.startsWith("gen:save:"));
      if (keysNow().length) return "a save point was reached in play";
      const c = document.querySelector("[data-gen-player]").__genPlayer;
      if (!c.saves) return "this game keeps no browser saves (only open worlds do)";
      // No save point in that minute: the game's own save handler, as a save point would call it.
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
    // The title as a person first sees it, with the DOM pass (a card or notice over the start or Continue button).
    await page.waitForTimeout(1500);
    const st = await S();
    await shot(st?.mode === "title" ? "title" : `title_${st?.mode}`, await page.evaluate(hudText), { raw: true });
    run.titleOnly = true;
    throw new TitleDone();
  }
  const player = new Player(h);
  await player.opening();
  s = await S();
  // Sim time is the game's own clock (the tick starts at 0 when play begins).
  run.firstTick = 0;
  const scenario = arg("scenario", "");
  if (scenario === "wreck") {
    await wreckScenario(h, player, { cameras: arg("wreck-cameras", "chase,overhead,first").split(","), startHp: Number(arg("wreck-start-hp", "0")), out, also2d: flag("wreck-2d"), time: arg("wreck-time", ""), waitMax: Number(arg("wreck-wait-max", "900")) });
  } else if (scenario) throw new Error(`unknown --scenario ${scenario}`);
  const states = scenario ? [] : resolveStates(fromState, runDir);
  if (states.length) run.segments = [];
  if (!states.length && !scenario) await player.play();
  for (const [i, file] of states.entries()) {
    // Each saved state is played for --per-state sim seconds (or until its mission passes), then the next.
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
    // The game's ending ends the run (keys are blocked from the end event on; no "Play again").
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
      /* closed */
    }
  }
} finally {
  await finish();
}
process.exit(exitCode);
