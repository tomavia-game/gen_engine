#!/usr/bin/env node
/**
 * The local end-to-end proof of play telemetry (docs/feedback/streams/h-telemetry.md, acceptance):
 * a fixture game made by the fake pipeline is played in a headless browser against the local
 * server, the raw batches land under <data>/telemetry/, and the export writes the files.
 *
 *   scripts/heavy.sh --browser node scripts/telemetry-e2e.mjs [--out <dir>] [--sessions 3] [--seconds 75]
 *
 * It starts `next dev` itself on a spare port with PIPELINE=fake and STORAGE=local in a temp
 * data directory, so it needs no keys and spends nothing. It also checks the off switch and the
 * browser's do-not-track signal (no batch may arrive), and measures the frame interval with
 * the collector on and off. Headless software WebGL is slow: the frame numbers are relative.
 * Playwright resolves from the machine's global NODE_PATH, as for the runtime's scripts.
 */
import { spawn, execFileSync } from "node:child_process";
import { mkdtempSync, mkdirSync, readdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const arg = (name, fallback) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] : fallback;
};
const SESSIONS = Number(arg("sessions", "3"));
const SECONDS = Number(arg("seconds", "75"));
const PROMPT = arg("prompt", "a fox who collects lanterns");
const port = 3100 + Math.floor(Math.random() * 400);
const base = `http://localhost:${port}`;
const data = mkdtempSync(join(tmpdir(), "gen-tel-e2e-"));
const out = arg("out", join(data, "telemetry-out"));
mkdirSync(out, { recursive: true });
const env = { ...process.env, PORT: String(port), STORAGE: "local", PIPELINE: "fake", API_ORIGIN: "local", DATA_DIR: data, SHOTS_WAIT_MS: "0", FAKE_PIPELINE_STEP_MS: "5", NEXT_TELEMETRY_DISABLED: "1", PUBLIC_BASE_URL: base };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const log = (...a) => console.log(`[e2e ${new Date().toISOString().slice(11, 19)}]`, ...a);

const server = spawn("pnpm", ["--filter", "@gen/web", "exec", "next", "dev", "-p", String(port)], { cwd: root, env, stdio: ["ignore", "pipe", "pipe"], detached: true });
let serverLog = "";
server.stdout.on("data", (d) => (serverLog += d));
server.stderr.on("data", (d) => (serverLog += d));
const stop = () => {
  try {
    process.kill(-server.pid, "SIGTERM");
  } catch {}
};
process.on("exit", stop);

async function api(path, body) {
  const res = await fetch(`${base}${path}`, body === undefined ? {} : { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const text = await res.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {}
  return { status: res.status, json, text };
}

function batches() {
  const dir = join(data, "telemetry");
  if (!existsSync(dir)) return [];
  return readdirSync(dir).flatMap((day) => readdirSync(join(dir, day)).filter((f) => f.endsWith(".json")).sort().map((f) => JSON.parse(readFileSync(join(dir, day, f), "utf8")).batch));
}

const fail = [];
const check = (ok, what) => {
  log(ok ? "ok  " : "FAIL", what);
  if (!ok) fail.push(what);
};

try {
  // ------------------------------------------------------------ server up
  for (let i = 0; ; i++) {
    try {
      if ((await api("/api/health")).status === 200) break;
    } catch {}
    if (i > 180) throw new Error(`server did not start:\n${serverLog.slice(-2000)}`);
    await sleep(1000);
  }
  const health = (await api("/api/health")).json;
  log("server up", JSON.stringify(health));
  check(health.telemetry === true, "health reports telemetry: true");

  // ------------------------------------------------------------ a game from the fixture pipeline
  const made = await api("/api/jobs", { prompt: PROMPT });
  if (made.status !== 201) throw new Error(`create job: ${made.status} ${made.text}`);
  const jobId = made.json.job.id;
  const started = await api(`/api/jobs/${jobId}/start`, { answers: {} });
  if (started.status !== 200) throw new Error(`start job: ${started.status} ${started.text}`);
  const editToken = started.json.job.editToken;
  let job = started.json.job;
  for (let i = 0; i < 240 && !["done", "failed"].includes(job.status); i++) {
    await sleep(500);
    job = (await api(`/api/jobs/${jobId}`)).json.job;
    if (job.status === "needs_shots") await api(`/api/jobs/${jobId}/shots`, { shots: [] });
    if (job.status === "review") await api(`/api/jobs/${jobId}/approve`, { editToken });
  }
  if (job.status !== "done") throw new Error(`job ended ${job.status}: ${job.error ?? ""}`);
  const gameId = job.gameId;
  let game = (await api(`/api/games/${gameId}`)).json.game;
  if (!game.published) {
    const pub = await api(`/api/games/${gameId}/publish`, { editToken });
    if (pub.status !== 200) throw new Error(`publish: ${pub.status} ${pub.text}`);
    game = pub.json.game;
  }
  log(`game ${gameId} "${game.title}" v${game.version} view=${game.view}`);

  // ------------------------------------------------------------ play it
  const browser = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
  const frames = {};

  /** One visit: load the play page, play with scripted keys for `seconds`, leave. Returns the median frame interval. */
  async function visit(label, { seconds, contextOptions = {}, before, during, idle = false }) {
    const context = await browser.newContext({ viewport: { width: 640, height: 400 }, ...contextOptions });
    const page = await context.newPage();
    const posts = [];
    page.on("request", (r) => {
      if (r.url().endsWith("/api/telemetry")) posts.push(r.postData()?.length ?? 0);
    });
    page.on("pageerror", (e) => log(`[${label}] page error: ${e.message}`));
    if (before) await context.addInitScript(before);
    await page.goto(`${base}/g/${gameId}`, { waitUntil: "domcontentloaded" });
    // The notice: in full on the curtain before the game draws, and as a line in the bar after (on wide screens).
    const notice = await page
      .waitForSelector('[data-testid="telemetry-note"], [data-testid="telemetry-tag"]', { state: "attached", timeout: 180_000 })
      .then(async (el) => /anonymous play data/i.test((await el.textContent()) ?? ""))
      .catch(() => false);
    await page.waitForSelector("[data-gen-player] canvas", { timeout: 180_000 });
    await page.locator("[data-gen-player]").click({ position: { x: 320, y: 200 } }).catch(() => {});
    const mode = () => page.evaluate(() => document.querySelector("[data-gen-player]")?.__genPlayer?.state?.mode ?? "none");
    // Through the title and intro screens.
    for (let i = 0; i < 60 && (await mode()) !== "playing"; i++) {
      await page.keyboard.press("Enter");
      await sleep(400);
      await page.keyboard.press("Space");
      await sleep(400);
    }
    log(`[${label}] mode ${await mode()}, notice on page: ${notice}`);
    await page.evaluate(() => {
      const w = window;
      w.__gaps = [];
      let last = performance.now();
      const tick = (now) => {
        w.__gaps.push(now - last);
        last = now;
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
    const t0 = Date.now();
    let step = 0;
    while (Date.now() - t0 < seconds * 1000) {
      if (idle) {
        // A player who does not know what to do: stands still, so "stuck" must be reported.
        await sleep(700);
      } else {
        // Head for where the guide points (as a player reading the tracker would), jumping and
        // attacking on the way; now and then a step back, so the path is not a straight line.
        const to = await page.evaluate(() => {
          const s = document.querySelector("[data-gen-player]")?.__genPlayer?.state;
          const me = s?.entities.find((e) => e.id === s.player.entity);
          const g = s?.guide?.target;
          return me && g ? Math.sign(g.x - me.x) : 1;
        });
        const dir = step % 9 === 8 ? (to >= 0 ? "ArrowLeft" : "ArrowRight") : to >= 0 ? "ArrowRight" : "ArrowLeft";
        await page.keyboard.down(dir);
        await sleep(350);
        await page.keyboard.press(step % 2 ? "Space" : "KeyZ");
        await page.keyboard.press("KeyX");
        await sleep(350);
        await page.keyboard.up(dir);
      }
      if (during) await during(page, step, (Date.now() - t0) / 1000);
      step++;
    }
    const gaps = await page.evaluate(() => window.__gaps.slice(10));
    gaps.sort((a, b) => a - b);
    const med = gaps.length ? gaps[Math.floor(gaps.length / 2)] : NaN;
    const p90 = gaps.length ? gaps[Math.floor(gaps.length * 0.9)] : NaN;
    const state = await page.evaluate(() => {
      const s = document.querySelector("[data-gen-player]")?.__genPlayer?.state;
      return s ? { mode: s.mode, tick: s.tick, deaths: s.stats.deaths, area: s.areaId } : null;
    });
    // Leaving the page is what a player does last: the collector must get its last batch out by beacon.
    await page.goto("about:blank");
    await sleep(1500);
    await context.close();
    log(`[${label}] ${JSON.stringify(state)} posts=${posts.length} frame median ${med.toFixed(2)} ms p90 ${p90.toFixed(2)} ms (${gaps.length} frames)`);
    return { med, p90, posts: posts.length, frames: gaps.length, state, notice };
  }

  const before0 = batches().length;
  check(before0 === 0, "no telemetry before play");
  for (let s = 1; s <= SESSIONS; s++) {
    const n0 = batches().length;
    const r = await visit(`play ${s}`, {
      seconds: s === SESSIONS ? SECONDS * 3 : SECONDS,
      // The last visit plays for a while and then stands still for good.
      idle: false,
      ...(s === SESSIONS ? { during: async (page, step) => (step === 30 ? void (await sleep(SECONDS * 2400)) : undefined) } : {}),
      // The second visit opens "What now?" once and hides the tab once, as a player might.
      during:
        s === 2
          ? async (page, step) => {
              if (step === 8) {
                await page.keyboard.press("KeyH");
                await sleep(800);
                await page.keyboard.press("Escape");
              }
            }
          : undefined,
    });
    if (s === 1) frames.on = r;
    if (s === 1) check(r.notice, "the play page says that anonymous play data is recorded");
    check(batches().length > n0, `visit ${s} stored telemetry (${batches().length - n0} batches)`);
  }
  const stored = batches();
  const sessions = new Set(stored.map((b) => b.s));
  check(sessions.size === SESSIONS, `${SESSIONS} visits made ${sessions.size} distinct session ids`);
  check(stored.every((b) => b.g === gameId && b.gv === game.version), "every batch names the game and its version");
  const kinds = {};
  for (const b of stored) for (const e of b.ev) kinds[e.e] = (kinds[e.e] ?? 0) + 1;
  log("events", JSON.stringify(kinds));
  check(kinds.begin === SESSIONS, "one begin per session");
  check((kinds.stage ?? 0) >= SESSIONS, "stage starts recorded");
  check((kinds.quit ?? 0) >= SESSIONS, "a quit per session when the page was left");
  check((kinds.help ?? 0) >= 1, "the What now? help was recorded");
  check((kinds.stuck ?? 0) >= 1, "a spell without progress was recorded as stuck");
  check(stored.some((b) => b.grid?.length), "position grids recorded");
  check(stored.some((b) => b.acts && Object.keys(b.acts).length), "action counts recorded");
  check(stored.some((b) => b.fps), "frame-rate buckets recorded");
  const text = JSON.stringify(stored);
  check(!/Mozilla|HeadlessChrome|127\.0\.0\.1|::1|localhost/.test(text), "no user agent, address or host in any stored batch");

  // ------------------------------------------------------------ the off switch and do-not-track
  let n0 = batches().length;
  frames.off = await visit("switched off", { seconds: Math.min(SECONDS, 45), before: () => {
      try {
        localStorage.setItem("gx.telemetry", "off");
      } catch {}
    } });
  check(batches().length === n0 && frames.off.posts === 0, "nothing is sent with the pause-menu switch off");
  n0 = batches().length;
  const dnt = await visit("do-not-track", { seconds: 12, before: () => Object.defineProperty(Navigator.prototype, "doNotTrack", { get: () => "1" }) });
  check(batches().length === n0 && dnt.posts === 0, "nothing is sent when the browser asks not to be tracked");
  n0 = batches().length;
  const gpc = await visit("global privacy control", { seconds: 12, before: () => Object.defineProperty(Navigator.prototype, "globalPrivacyControl", { get: () => true }) });
  check(batches().length === n0 && gpc.posts === 0, "nothing is sent with Global Privacy Control on");
  await browser.close();

  // ------------------------------------------------------------ raw data is not public
  const day = readdirSync(join(data, "telemetry"))[0];
  const file = readdirSync(join(data, "telemetry", day))[0];
  for (const p of [`telemetry/${day}/${file}`, `../telemetry/${day}/${file}`, `..%2Ftelemetry%2F${day}%2F${encodeURIComponent(file)}`]) {
    const res = await fetch(`${base}/api/files/${p}`);
    check(res.status === 404, `raw telemetry is not served at /api/files/${p} (${res.status})`);
  }
  check((await api("/api/telemetry")).status === 405, "the route has no GET");

  // ------------------------------------------------------------ the export
  const run = () => execFileSync("pnpm", ["--filter", "@gen/server", "telemetry:export"], { cwd: root, env: { ...env, TELEMETRY_DIR: out, TELEMETRY_SETTLE_MS: "0" }, encoding: "utf8" });
  const exp = run();
  log("export:", exp.split("\n").filter((l) => /^(notice|warning|wrote)/.test(l)).join(" | "));
  const gameFile = join(out, "games", `${gameId}.json`);
  check(existsSync(gameFile), `the export wrote games/${gameId}.json`);
  for (const f of ["index.json", "lessons.json", "LESSONS.md", "calibration.json", "state.json"]) check(existsSync(join(out, f)), `the export wrote ${f}`);
  const summary = JSON.parse(readFileSync(gameFile, "utf8"));
  const index = JSON.parse(readFileSync(join(out, "index.json"), "utf8"));
  check(summary.fared.sessions === SESSIONS, `the summary counts ${SESSIONS} sessions (${summary.fared.sessions})`);
  check(index.games.length === 1 && index.games[0].game === gameId, "the index lists the game");
  const files = ["index.json", "lessons.json", "LESSONS.md", "calibration.json", "state.json", join("games", `${gameId}.json`)].map((f) => readFileSync(join(out, f), "utf8")).join("\n");
  check(![...sessions].some((s) => files.includes(s)), "no session id appears in any exported file");
  const again = run();
  check(/read 0 batches/.test(again) && !/^wrote /m.test(again), "a second export with nothing new writes nothing");

  const { acc: _acc, ...readable } = summary;
  writeFileSync(join(out, "e2e-report.json"), JSON.stringify({ gameId, title: game.title, events: kinds, batches: stored.length, frames, summary: readable, index }, null, 2));
  log(`frame interval, collector on : median ${frames.on.med.toFixed(2)} ms, p90 ${frames.on.p90.toFixed(2)} ms (${frames.on.frames} frames)`);
  log(`frame interval, collector off: median ${frames.off.med.toFixed(2)} ms, p90 ${frames.off.p90.toFixed(2)} ms (${frames.off.frames} frames)`);
  log(`files in ${out}`);
} catch (err) {
  fail.push(String(err?.stack ?? err));
  console.error(err);
} finally {
  stop();
}
if (fail.length) {
  console.error(`\n${fail.length} check(s) failed:\n- ${fail.join("\n- ")}`);
  process.exit(1);
}
console.log("\nall checks passed");
process.exit(0);
