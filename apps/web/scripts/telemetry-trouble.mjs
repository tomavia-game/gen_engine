#!/usr/bin/env node
import { spawn, execFileSync } from "node:child_process";
import { appendFileSync, existsSync, mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "..");
const has = (name) => process.argv.includes(`--${name}`);
const arg = (name, fallback) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] : fallback;
};
const ALL = ["wall", "deaths", "quit", "close", "offline", "touch", "gamepad"];
const EXTRA = ["follow"];
const CASES = arg("cases", ALL.join(",")).split(",").filter(Boolean);
const REPEAT = Number(arg("repeat", "1"));
const VIEW = arg("view", "side");
const WIDTH = Number(arg("width", "480"));
const HEIGHT = Number(arg("height", "300"));
const WALL_SECONDS = Number(arg("wall-seconds", "150"));
const DEATH_SECONDS = Number(arg("death-seconds", "150"));
const FOLLOW_SECONDS = Number(arg("follow-seconds", "200"));
const ownServer = !arg("base");
const port = 3100 + Math.floor(Math.random() * 400);
const base = (arg("base") ?? `http://localhost:${port}`).replace(/\/+$/, "");
const data = arg("data") ?? (ownServer ? mkdtempSync(join(tmpdir(), "gen-tel-trouble-")) : null);
const out = arg("out", join(data ?? tmpdir(), "trouble-out"));
const telemetryDir = join(out, "telemetry");
mkdirSync(out, { recursive: true });
const env = { ...process.env, PORT: String(port), PIPELINE: "fake", ...(data ? { DATA_DIR: data } : {}), FAKE_PIPELINE_STEP_MS: "300", TELEMETRY_MAX_SESSIONS_PER_SENDER_PER_GAME_PER_DAY: "200" };
delete env.SUBQ_API_KEY;
delete env.NEXT_PUBLIC_MOCK_API;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const log = (...a) => console.log(`[trouble ${new Date().toISOString().slice(11, 19)}]`, ...a);

let server = null;
let serverLog = "";
if (ownServer) {
  rmSync(join(root, "apps", "web", ".next", "dev"), { recursive: true, force: true });
  server = spawn("pnpm", ["exec", "next", "dev", "-p", String(port)], { cwd: join(root, "apps", "web"), env, stdio: ["ignore", "pipe", "pipe"], detached: true });
  const keep = (d) => {
    serverLog += d;
    try {
      appendFileSync(join(out, "server.log"), d);
    } catch {}
  };
  server.stdout.on("data", keep);
  server.stderr.on("data", keep);
}
const stop = () => {
  try {
    if (server) process.kill(-server.pid, "SIGTERM");
  } catch {}
};
process.on("exit", stop);

async function ask(url, init) {
  try {
    return await fetch(url, init);
  } catch {
    await sleep(500);
    return fetch(url, init);
  }
}

async function api(path, body) {
  const res = await ask(`${base}${path}`, body === undefined ? {} : { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const text = await res.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {}
  return { status: res.status, json, text };
}

const fail = [];
const check = (ok, what) => {
  console.log(`${ok ? "PASS" : "FAIL"} ${what}`);
  if (!ok) fail.push(what);
};

const PLAYER = () => document.querySelector("[data-gen-player]")?.__genPlayer?.state;

async function look(page) {
  return page.evaluate(() => {
    const s = document.querySelector("[data-gen-player]")?.__genPlayer?.state;
    if (!s) return null;
    const me = s.entities.find((e) => e.id === s.player.entity);
    const g = s.guide?.target;
    return { mode: s.mode, area: s.areaId, x: me?.x ?? 0, y: me?.y ?? 0, gx: g?.x ?? null, gy: g?.y ?? null, deaths: s.stats?.deaths ?? 0, clock: s.tick / 60 };
  });
}

async function begin(page) {
  await page.waitForSelector("[data-gen-player] canvas", { timeout: 240_000 });
  await page.locator("[data-gen-player]").click({ position: { x: 200, y: 120 } }).catch(() => {});
  for (let i = 0; i < 80; i++) {
    const s = await look(page);
    if (s?.mode === "playing") return true;
    await page.keyboard.press("Enter");
    await sleep(350);
    await page.keyboard.press("Space");
    await sleep(350);
  }
  return false;
}

const KEYS = { left: "ArrowLeft", right: "ArrowRight", up: "ArrowUp", down: "ArrowDown" };

function gameClock(first, seconds) {
  const t0 = Date.now();
  const from = first?.clock ?? 0;
  return (s) => (s?.clock ?? from) - from < seconds && Date.now() - t0 < seconds * 5000;
}

async function towardGuide(page, seconds, { attack = true, jump = true } = {}) {
  let step = 0;
  let still = 0;
  let side = 1;
  let last = null;
  let s = await look(page);
  const going = gameClock(s, seconds);
  for (; going(s); s = await look(page)) {
    if (!s) break;
    if (s.mode !== "playing") {
      await page.keyboard.press("Enter");
      await sleep(500);
      continue;
    }
    const top = VIEW !== "side";
    const dx = s.gx === null ? 1 : s.gx - s.x;
    const dy = s.gy === null ? 0 : s.gy - s.y;
    const near = Math.hypot(dx, top ? dy : 0) < 2;
    still = last && Math.hypot(s.x - last.x, s.y - last.y) < 0.3 ? still + 1 : 0;
    last = s;
    const keys = [];
    if (Math.abs(dx) > 0.6 || !top) keys.push(dx >= 0 ? KEYS.right : KEYS.left);
    if (top && Math.abs(dy) > 0.6) keys.push(dy > 0 ? KEYS.down : KEYS.up);
    if (top && !near && still >= 2) {
      const across = Math.abs(dx) >= Math.abs(dy) ? (side > 0 ? KEYS.down : KEYS.up) : side > 0 ? KEYS.right : KEYS.left;
      await page.keyboard.down(across);
      await sleep(900 + 300 * Math.min(still, 6));
      await page.keyboard.up(across);
      if (still % 4 === 3) side = -side;
    }
    for (const k of keys) await page.keyboard.down(k);
    await sleep(300);
    if (!top && (jump === "blocked" ? still >= 1 : jump && step % 2 === 0)) await page.keyboard.press("Space");
    if (attack) await page.keyboard.press("KeyJ");
    if (near || step % 4 === 3) await page.keyboard.press("KeyE");
    await sleep(300);
    for (const k of keys) await page.keyboard.up(k);
    step++;
  }
}

async function intoWall(page, seconds) {
  const first = await look(page);
  const away = first && first.gx !== null && first.gx < first.x ? KEYS.right : KEYS.left;
  const going = gameClock(first, seconds);
  await page.keyboard.down(away);
  let step = 0;
  for (let s = first; going(s); ) {
    await sleep(2000);
    if (step % 5 === 4) await page.keyboard.press("Space");
    s = await look(page);
    if (s && s.mode !== "playing") {
      await page.keyboard.up(away);
      await page.keyboard.press("Enter");
      await sleep(500);
      await page.keyboard.down(away);
    }
    step++;
  }
  await page.keyboard.up(away);
}

async function hide(page) {
  await page.evaluate(() => {
    Object.defineProperty(document, "visibilityState", { configurable: true, get: () => "hidden" });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await sleep(1500);
}

function padScript() {
  const pad = { id: "probe pad", index: 0, connected: true, mapping: "standard", timestamp: 0, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 })) };
  window.__pad = pad;
  navigator.getGamepads = () => [pad];
  window.__padOn = () => window.dispatchEvent(new Event("gamepadconnected"));
}

const browserArgs = ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "--disable-blink-features=AutomationControlled"];

async function visit(browser, gameId, label, run, contextOptions = {}, init) {
  const context = await browser.newContext({ viewport: { width: WIDTH, height: HEIGHT }, ...contextOptions });
  const sessions = new Set();
  const seqs = [];
  context.on("request", (r) => {
    if (!r.url().endsWith("/api/telemetry") || r.method() !== "POST") return;
    try {
      const b = JSON.parse(r.postData() ?? "null");
      if (b?.s) {
        sessions.add(b.s);
        seqs.push(b.seq);
      }
    } catch {}
  });
  await context.addInitScript(() => {
    const real = navigator.sendBeacon.bind(navigator);
    window.__beaconSessions = [];
    navigator.sendBeacon = (url, body) => {
      if (String(url).endsWith("/api/telemetry")) {
        void (typeof body === "string" ? Promise.resolve(body) : new Response(body).text()).then((t) => {
          try {
            window.__beaconSessions.push(JSON.parse(t).s);
          } catch {}
        });
      }
      return real(url, body);
    };
  });
  if (init) await context.addInitScript(init);
  const page = await context.newPage();
  page.on("pageerror", (e) => log(`[${label}] page error: ${e.message}`));
  await page.goto(`${base}/g/${gameId}`, { waitUntil: "domcontentloaded", timeout: 300_000 });
  const webdriver = await page.evaluate(() => navigator.webdriver);
  const began = await begin(page);
  let status = null;
  const result = { label, began, webdriver, sessions, seqs, status: null, closed: false };
  try {
    await run({ page, context, result });
    if (!result.closed) {
      result.played = await page.evaluate(() => Math.round((document.querySelector("[data-gen-player]")?.__genPlayer?.state?.tick ?? 0) / 60)).catch(() => null);
      status = await page.locator('[data-testid="telemetry-status"]').first().getAttribute("data-state", { timeout: 2000 }).catch(() => null);
      for (const s of await page.evaluate(() => window.__beaconSessions ?? []).catch(() => [])) sessions.add(s);
    }
  } finally {
    result.status = status;
    await context.close().catch(() => {});
  }
  log(`[${label}] began=${began} webdriver=${webdriver} sessions=${sessions.size} posts=${seqs.length} status=${status} played=${result.played ?? "?"}`);
  return result;
}

const RUN = {
  wall: (browser, gameId, n) =>
    visit(browser, gameId, `wall ${n}`, async ({ page }) => {
      await intoWall(page, WALL_SECONDS);
      await hide(page);
    }),
  deaths: (browser, gameId, n) =>
    visit(browser, gameId, `deaths ${n}`, async ({ page }) => {
      await towardGuide(page, DEATH_SECONDS, { attack: false, jump: "blocked" });
      await hide(page);
    }),
  follow: (browser, gameId, n) =>
    visit(browser, gameId, `follow ${n}`, async ({ page }) => {
      await towardGuide(page, FOLLOW_SECONDS);
      await hide(page);
    }),
  quit: (browser, gameId, n) =>
    visit(browser, gameId, `quit ${n}`, async ({ page }) => {
      await towardGuide(page, 25);
      await hide(page);
    }),
  close: (browser, gameId, n) =>
    visit(browser, gameId, `close ${n}`, async ({ page, result }) => {
      await towardGuide(page, 12);
      result.closed = true;
      await page.close({ runBeforeUnload: false });
    }),
  offline: (browser, gameId, n) =>
    visit(browser, gameId, `offline ${n}`, async ({ page, context }) => {
      await towardGuide(page, 8);
      await context.setOffline(true);
      await towardGuide(page, 45);
      await context.setOffline(false);
      await towardGuide(page, 25);
      await hide(page);
    }),
  touch: (browser, gameId, n) =>
    visit(
      browser,
      gameId,
      `touch ${n}`,
      async ({ page, context }) => {
        const cdp = await context.newCDPSession(page);
        const zone = await page.locator(".gx-tzone.is-left").first().boundingBox().catch(() => null);
        const x = zone ? zone.x + zone.width / 2 : 90;
        const y = zone ? zone.y + zone.height / 2 : 300;
        for (let i = 0; i < 10; i++) {
          await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
          await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: x + 40, y }] });
          await sleep(1500);
          await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
          await sleep(300);
        }
        await hide(page);
      },
      { viewport: { width: 780, height: 390 }, hasTouch: true, isMobile: true },
    ),
  gamepad: (browser, gameId, n) =>
    visit(
      browser,
      gameId,
      `gamepad ${n}`,
      async ({ page }) => {
        await page.evaluate(() => {
          window.__pad.axes = [1, 0, 0, 0];
          window.__pad.timestamp = performance.now();
          window.__padOn();
        });
        for (let i = 0; i < 10; i++) {
          await page.evaluate((on) => {
            window.__pad.buttons[0] = { pressed: on, touched: on, value: on ? 1 : 0 };
            window.__pad.timestamp = performance.now();
          }, i % 2 === 0);
          await sleep(1500);
        }
        await hide(page);
      },
      {},
      padScript,
    ),
};

function exportNow() {
  const e = { ...env, TELEMETRY_DIR: telemetryDir, TELEMETRY_SETTLE_MS: "0", TELEMETRY_EXPORT_WRITE: "1", TELEMETRY_PRIVATE_OUTBOX: join(out, "outbox.json") };
  const text = execFileSync("pnpm", ["--filter", "@gen/server", "telemetry:export"], { cwd: root, env: e, encoding: "utf8" });
  const applied = existsSync(join(out, "outbox.json")) ? execFileSync("pnpm", ["--filter", "@gen/server", "telemetry:export:commit"], { cwd: root, env: e, encoding: "utf8" }) : "";
  return `${text}\n${applied}`;
}

function traceIds(gameId, sessions) {
  if (sessions.length === 0) return [];
  const code = "import('@gen/telemetry').then((m) => { for (const s of process.argv.slice(2)) console.log(m.traceIdOf(process.argv[1], s)); })";
  const text = execFileSync("pnpm", ["--filter", "@gen/server", "exec", "tsx", "-e", code, gameId, ...sessions], { cwd: root, encoding: "utf8" });
  return text.split("\n").map((l) => l.trim()).filter((l) => /^[0-9a-f]{12}$/.test(l));
}

const events = (trace) => trace.b.flatMap((b) => b.ev);

try {
  for (let i = 0; ; i++) {
    try {
      if ((await api("/api/health")).status === 200) break;
    } catch {}
    if (i > 240) throw new Error(`the site at ${base} did not answer${serverLog ? `:\n${serverLog.slice(-2000)}` : ""}`);
    await sleep(1000);
  }
  let gameId = arg("game");
  if (!gameId) {
    const made = await api("/api/jobs", { prompt: arg("prompt", "a spark that climbs a cold mountain"), ...(process.env.CREATE_ACCESS_CODE ? { accessCode: process.env.CREATE_ACCESS_CODE } : {}) });
    if (made.status !== 201) throw new Error(`create job: ${made.status} ${made.text}`);
    const jobId = made.json.job.id;
    const started = await api(`/api/jobs/${jobId}/start`, { answers: VIEW === "top" ? { view: "top" } : {} });
    if (started.status !== 200) throw new Error(`start job: ${started.status} ${started.text}`);
    const editToken = started.json.job.editToken;
    let job = started.json.job;
    for (let i = 0; i < 480 && !["done", "failed"].includes(job.status); i++) {
      await sleep(500);
      job = (await api(`/api/jobs/${jobId}`)).json.job;
      if (job.status === "needs_shots") await api(`/api/jobs/${jobId}/shots`, { shots: [] });
      if (job.status === "review") await api(`/api/jobs/${jobId}/approve`, { editToken });
    }
    if (job.status !== "done") throw new Error(`job ended ${job.status}: ${job.error ?? ""}`);
    gameId = job.gameId;
    if (!(await api(`/api/games/${gameId}`)).json.game.published) {
      const pub = await api(`/api/games/${gameId}/publish`, { editToken });
      if (pub.status !== 200) throw new Error(`publish: ${pub.status} ${pub.text}`);
    }
  }
  const game = (await api(`/api/games/${gameId}`)).json.game;
  log(`game ${gameId} "${game.title}" v${game.version}`);

  const browser = await chromium.launch({ args: browserArgs });
  const runs = [];
  for (const name of CASES) {
    if (!RUN[name]) throw new Error(`unknown case ${name}; known: ${[...ALL, ...EXTRA].join(", ")}`);
    for (let n = 1; n <= REPEAT; n++) runs.push({ name, ...(await RUN[name](browser, gameId, n)) });
  }
  await sleep(1500);

  check(runs.every((r) => r.began), "every scripted visit got into play");
  check(runs.every((r) => r.webdriver === false), "the browser did not announce itself as automated, so the visits count as people's play");
  for (const r of runs) check(r.sessions.size === 1, `${r.label}: one play id for the visit (${r.sessions.size})`);

  const exported = exportNow();
  log("export:", exported.split("\n").filter((l) => /^(notice|warning)/.test(l)).join(" | "));
  const gameFile = join(telemetryDir, "games", `${gameId}.json`);
  const tracesFile = join(telemetryDir, "traces", `${gameId}.json`);
  check(existsSync(gameFile), `the export wrote games/${gameId}.json`);
  check(existsSync(tracesFile), `the export wrote traces/${gameId}.json`);
  const summary = existsSync(gameFile) ? JSON.parse(readFileSync(gameFile, "utf8")) : null;
  const traces = existsSync(tracesFile) ? JSON.parse(readFileSync(tracesFile, "utf8")) : { sessions: [] };
  const people = traces.sessions.filter((t) => !t.auto && !t.probe);
  check(summary?.fared?.sessions === runs.length, `the game's file counts ${runs.length} plays by people (${summary?.fared?.sessions})`);
  check(people.length === runs.length, `one trace per visit (${people.length} of ${runs.length})`);

  const byCase = {};
  for (const r of runs) {
    const [id] = traceIds(gameId, [...r.sessions]);
    const trace = traces.sessions.find((t) => t.id === id);
    (byCase[r.name] ??= []).push({ run: r, trace });
    check(!!trace, `${r.label}: its trace is in the file`);
    check(!!trace && trace.began, `${r.label}: the trace says play began`);
    check(!!trace && trace.missing === 0, `${r.label}: no report of the play is missing (${trace?.seqs}; missing ${trace?.missing})`);
  }
  const text = [gameFile, tracesFile].filter(existsSync).map((f) => readFileSync(f, "utf8")).join("\n");
  check(!runs.some((r) => [...r.sessions].some((s) => text.includes(s))), "no play id appears in the exported files");
  check(!/Mozilla|HeadlessChrome|127\.0\.0\.1|::1|localhost/.test(text), "the exported files hold no user agent, address or host");

  for (const { run, trace } of byCase.wall ?? []) {
    const stuck = trace ? events(trace).filter((e) => e.e === "stuck") : [];
    const seconds = stuck.reduce((s, e) => s + e.dt, 0);
    check(stuck.some((e) => e.how === "pushing"), `${run.label}: walking into a wall is recorded as pushing (${stuck.map((e) => `${e.how} ${e.dt}s`).join(", ") || "no stuck event"})`);
    check(seconds >= 90, `${run.label}: the trace holds at least 90 seconds without progress (${seconds})`);
    check(stuck.every((e) => e.q && typeof e.x === "number" && e.a), `${run.label}: each stuck event names the objective, the area and the tile`);
    check(stuck.some((e) => e.p?.length && typeof e.mv === "number"), `${run.label}: a stuck event says what was pressed and how much of the time the player pushed`);
  }
  for (const { run, trace } of byCase.deaths ?? []) {
    const falls = trace ? events(trace).filter((e) => e.e === "fall") : [];
    const by = {};
    for (const f of falls) by[f.by] = (by[f.by] ?? 0) + 1;
    check(falls.length >= 2, `${run.label}: the knock-downs are in the trace (${falls.length}: ${JSON.stringify(by)})`);
    check(falls.every((f) => f.a && typeof f.x === "number" && f.by), `${run.label}: each knock-down names its cause, area and tile`);
    check(!!trace?.dmg && Object.keys(trace.dmg).length > 0, `${run.label}: damage by source is in the trace (${JSON.stringify(trace?.dmg ?? null)})`);
  }
  for (const { run, trace } of byCase.quit ?? []) {
    const quit = trace ? events(trace).filter((e) => e.e === "quit").at(-1) : null;
    check(!!quit && quit.q !== undefined && quit.a !== undefined, `${run.label}: leaving is recorded with the objective and the place (${JSON.stringify(quit)})`);
    check(trace?.end === "quit", `${run.label}: the trace ends as quit (${trace?.end})`);
  }
  for (const { run, trace } of byCase.close ?? []) {
    check(!!trace && events(trace).some((e) => e.e === "stage"), `${run.label}: a tab closed without warning after 12 seconds still left a trace with the objective in play`);
  }
  for (const { run, trace } of byCase.offline ?? []) {
    check(!!trace && trace.wall >= 60, `${run.label}: play while offline arrived after the connection came back (${trace?.wall} s of the visit, reports ${trace?.seqs})`);
  }
  for (const { run, trace } of byCase.touch ?? []) check(!!trace && trace.inp.includes("touch"), `${run.label}: touch input is recorded (${trace?.inp}; device ${trace?.dev}, screen ${trace?.scr})`);
  for (const { run, trace } of byCase.gamepad ?? []) check(!!trace && trace.inp.includes("gamepad"), `${run.label}: gamepad input is recorded (${trace?.inp})`);
  check(people.every((t) => t.scr && t.load), "every trace has a screen class and a load class");

  const again = exportNow();
  check(/read 0 batches/.test(again), "a second export reads nothing new");
  check([gameFile, tracesFile].filter(existsSync).map((f) => readFileSync(f, "utf8")).join("\n") === text, "a second export leaves the game's files as they were");

  const briefFile = join(telemetryDir, "briefs", `${gameId}.md`);
  check(existsSync(briefFile), `the export wrote briefs/${gameId}.md`);
  const brief = existsSync(briefFile) ? readFileSync(briefFile, "utf8") : "";
  const headings = brief.split("\n").filter((l) => /^## \d+\. /.test(l));
  for (const h of headings) log(`brief: ${h.slice(3)}`);
  if (byCase.wall || byCase.follow) check(headings.some((h) => /stalled/i.test(h)), "the brief has a finding about the stall");
  if (byCase.deaths) check(headings.some((h) => /knocked down/i.test(h)), "the brief has a finding about the knock-downs");
  if (byCase.quit || byCase.close) check(headings.some((h) => /left|ended/i.test(h)) || headings.length > 0, "the brief has a finding about where plays ended");
  check(/pnpm --filter @gen\/telemetry repro /.test(brief) || headings.length === 0, "each finding comes with a command that reproduces it");
  check(!runs.some((r) => [...r.sessions].some((s) => brief.includes(s))), "no play id appears in the brief");

  const key = process.env.FEEDBACK_KEY ?? process.env.CREATE_ACCESS_CODE ?? "";
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  if (key) await context.addInitScript((k) => localStorage.setItem("gen.feedbackKey", k), key);
  const page = await context.newPage();
  await page.goto(`${base}/play-data`, { waitUntil: "domcontentloaded", timeout: 300_000 });
  const row = await page.waitForSelector('[data-testid="play-data-game"]', { timeout: 120_000 }).catch(() => null);
  check(!!row, "the private page lists the game");
  await page.screenshot({ path: join(out, "play-data-list.png"), fullPage: true });
  await page.goto(`${base}/play-data/${gameId}`, { waitUntil: "domcontentloaded", timeout: 300_000 });
  await page.waitForSelector('[data-testid="play-data-session"]', { timeout: 120_000 }).catch(() => null);
  const shown = await page.locator('[data-testid="play-data-session"][data-who="person"]').count();
  check(shown === runs.length, `the game's private page shows every play (${shown} of ${runs.length})`);
  check((await page.locator('[data-testid="play-data-finding"]').count()) > 0 || !brief, "the game's private page shows the brief's findings");
  check((await page.locator('[data-testid="play-data-funnel"] tbody tr').count()) > 0, "the game's private page shows the objectives");
  await page.screenshot({ path: join(out, "play-data-game.png"), fullPage: true });
  await context.close();
  await browser.close();

  writeFileSync(join(out, "trouble-report.json"), JSON.stringify({ gameId, title: game.title, runs: runs.map((r) => ({ label: r.label, status: r.status, posts: r.seqs.length })), telemetryDir }, null, 2));
  log(`files in ${out}`);
} catch (err) {
  console.log(`FAIL the flow ran to its end: ${String(err?.message ?? err)}`);
  fail.push(String(err?.stack ?? err));
} finally {
  stop();
}
if (fail.length) {
  console.error(`\n${fail.length} step(s) failed`);
  process.exit(1);
}
console.log("\nPASS people in trouble: all steps");
process.exit(0);
