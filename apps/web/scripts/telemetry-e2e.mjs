#!/usr/bin/env node
import { spawn, execFileSync } from "node:child_process";
import { appendFileSync, mkdtempSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync, existsSync } from "node:fs";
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
const FULL = has("full");
const SECONDS = Number(arg("seconds", FULL ? "80" : "40"));
const SESSIONS = FULL ? 3 : 1;
const PROMPT = arg("prompt", "a fox who collects lanterns");
const ownServer = !arg("base");
const port = 3100 + Math.floor(Math.random() * 400);
const base = (arg("base") ?? `http://localhost:${port}`).replace(/\/+$/, "");
const data = arg("data") ?? (ownServer ? mkdtempSync(join(tmpdir(), "gen-tel-e2e-")) : null);
const out = arg("out", join(data ?? tmpdir(), "telemetry-out"));
mkdirSync(out, { recursive: true });
const env = { ...process.env, PORT: String(port), PIPELINE: "fake", ...(data ? { DATA_DIR: data } : {}), FAKE_PIPELINE_STEP_MS: "400" };
delete env.SUBQ_API_KEY;
delete env.NEXT_PUBLIC_MOCK_API;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const log = (...a) => console.log(`[telemetry ${new Date().toISOString().slice(11, 19)}]`, ...a);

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

function stored() {
  const dir = data && join(data, "telemetry");
  if (!dir || !existsSync(dir)) return [];
  return readdirSync(dir).flatMap((day) => readdirSync(join(dir, day)).filter((f) => f.endsWith(".json")).sort().map((f) => JSON.parse(readFileSync(join(dir, day, f), "utf8")).batch));
}

const fail = [];
const check = (ok, what) => {
  console.log(`${ok ? "PASS" : "FAIL"} ${what}`);
  if (!ok) fail.push(what);
};

try {
  for (let i = 0; ; i++) {
    try {
      if ((await api("/api/health")).status === 200) break;
    } catch {}
    if (i > 180) throw new Error(`the site at ${base} did not answer${serverLog ? `:\n${serverLog.slice(-2000)}` : ""}`);
    await sleep(1000);
  }
  const health = (await api("/api/health")).json;
  log("site", base, JSON.stringify(health));
  check(health.telemetry === true, "the site's health says play telemetry is on");

  let gameId = arg("game");
  let creatorToken = null;
  if (!gameId) {
    const made = await api("/api/jobs", { prompt: PROMPT, ...(process.env.CREATE_ACCESS_CODE ? { accessCode: process.env.CREATE_ACCESS_CODE } : {}) });
    if (made.status !== 201) throw new Error(`create job: ${made.status} ${made.text}`);
    const jobId = made.json.job.id;
    const started = await api(`/api/jobs/${jobId}/start`, { answers: {} });
    if (started.status !== 200) throw new Error(`start job: ${started.status} ${started.text}`);
    const editToken = started.json.job.editToken;
    let job = started.json.job;
    for (let i = 0; i < 360 && !["done", "failed"].includes(job.status); i++) {
      await sleep(500);
      job = (await api(`/api/jobs/${jobId}`)).json.job;
      if (job.status === "needs_shots") await api(`/api/jobs/${jobId}/shots`, { shots: [] });
      if (job.status === "review") await api(`/api/jobs/${jobId}/approve`, { editToken });
    }
    if (job.status !== "done") throw new Error(`job ended ${job.status}: ${job.error ?? ""}`);
    gameId = job.gameId;
    creatorToken = editToken;
    if (!(await api(`/api/games/${gameId}`)).json.game.published) {
      const pub = await api(`/api/games/${gameId}/publish`, { editToken });
      if (pub.status !== 200) throw new Error(`publish: ${pub.status} ${pub.text}`);
    }
  }
  const game = (await api(`/api/games/${gameId}`)).json.game;
  log(`game ${gameId} "${game.title}" v${game.version} view=${game.view}`);

  const browser = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
  const frames = {};
  const sent = [];

  async function visit(label, { seconds, before, during, idleAfter = Infinity }) {
    const context = await browser.newContext({ viewport: { width: 640, height: 400 } });
    const bodies = [];
    context.on("request", (r) => {
      if (!r.url().endsWith("/api/telemetry") || r.method() !== "POST") return;
      const text = r.postData();
      if (text === null) return void beaconHeaders.push(r.headers());
      let body = null;
      try {
        body = JSON.parse(text);
      } catch {}
      bodies.push({ at: Date.now(), body, headers: r.headers() });
    });
    const beaconHeaders = [];
    await context.addInitScript(() => {
      const real = navigator.sendBeacon.bind(navigator);
      window.__beacons = [];
      navigator.sendBeacon = (url, data) => {
        if (String(url).endsWith("/api/telemetry")) window.__beacons.push(typeof data === "string" ? Promise.resolve(data) : new Response(data).text());
        return real(url, data);
      };
    });
    const page = await context.newPage();
    page.on("pageerror", (e) => log(`[${label}] page error: ${e.message}`));
    if (before) await context.addInitScript(before);
    await page.goto(`${base}/g/${gameId}`, { waitUntil: "domcontentloaded", timeout: 300_000 });
    const notice = await page
      .waitForSelector('[data-testid="telemetry-note"], [data-testid="telemetry-card"]', { state: "attached", timeout: 180_000 })
      .then(async (el) => /anonymous play data/i.test((await el.textContent()) ?? ""))
      .catch(() => false);
    await page.waitForSelector("[data-gen-player] canvas", { timeout: 180_000 });
    await page.locator("[data-gen-player]").click({ position: { x: 320, y: 200 } }).catch(() => {});
    const mode = () => page.evaluate(() => document.querySelector("[data-gen-player]")?.__genPlayer?.state?.mode ?? "none");
    for (let i = 0; i < 60 && (await mode()) !== "playing"; i++) {
      await page.keyboard.press("Enter");
      await sleep(400);
      await page.keyboard.press("Space");
      await sleep(400);
    }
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
      const t = (Date.now() - t0) / 1000;
      if (t >= idleAfter) {
        await sleep(700);
      } else {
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
      if (during) await during(page, step, t);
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
    const pref = await page.evaluate(() => {
      try {
        return localStorage.getItem("gx.telemetry");
      } catch {
        return null;
      }
    });
    const tagState = await page.locator('[data-testid="telemetry-tag"]').first().getAttribute("data-state", { timeout: 2000 }).catch(() => null);
    await page.evaluate(() => {
      Object.defineProperty(document, "visibilityState", { configurable: true, get: () => "hidden" });
      document.dispatchEvent(new Event("visibilitychange"));
    });
    await sleep(1000);
    const beacons = await page.evaluate(() => Promise.all(window.__beacons ?? [])).catch(() => []);
    for (const [i, text] of beacons.entries()) {
      let body = null;
      try {
        body = JSON.parse(text);
      } catch {}
      bodies.push({ at: Date.now(), body, headers: beaconHeaders[i] ?? {} });
    }
    await page.goto("about:blank");
    await sleep(1500);
    await context.close();
    log(`[${label}] ${JSON.stringify(state)} sent=${bodies.length} frame median ${med.toFixed(2)} ms p90 ${p90.toFixed(2)} ms (${gaps.length} frames)`);
    return { med, p90, bodies, frames: gaps.length, state, notice, pref, tagState };
  }

  const stored0 = stored().length;
  for (let s = 1; s <= SESSIONS; s++) {
    const last = FULL && s === SESSIONS;
    const r = await visit(`play ${s}`, {
      seconds: last ? SECONDS * 3 : SECONDS,
      idleAfter: last ? 25 : Infinity,
      during:
        s === 1
          ? async (page, step) => {
              if (step === 6) {
                await page.keyboard.press("KeyH");
                await sleep(800);
                await page.keyboard.press("Escape");
              }
            }
          : undefined,
    });
    if (s === 1) {
      frames.on = r;
      check(r.notice, "the play page says that anonymous play data is recorded");
      check(r.tagState === "sending", `the play page's Play data label says the play is being recorded (${r.tagState})`);
      const firstAt = r.bodies.length ? Math.min(...r.bodies.map((b) => b.at)) : Infinity;
      check(r.bodies.some((b) => b.body?.seq === 0 && b.body.ev.some((e) => e.e === "begin")) && r.bodies.filter((b) => b.at < firstAt + 20_000).length >= 2, "the first reports leave within seconds of play beginning, not after a flush interval");
      check(r.bodies.some((b) => b.body?.scr) && r.bodies.some((b) => b.body?.load), "the screen class and the load class are recorded");
      check(r.bodies.some((b) => b.body?.path?.length), "the path walked is recorded as coarse points");
    }
    check(r.bodies.length > 0, `play visit ${s}: the player sent play data (${r.bodies.length} batches)`);
    sent.push(...r.bodies);
  }
  const batches = sent.map((b) => b.body).filter(Boolean);
  check(batches.length === sent.length, "every batch sent was readable JSON");
  const sessions = new Set(batches.map((b) => b.s));
  check(sessions.size === SESSIONS, `${SESSIONS} visit(s) made ${sessions.size} session id(s), a new one each visit`);
  check(batches.every((b) => b.g === gameId && b.gv === game.version), "every batch names the game and its version");
  check(batches.every((b) => b.auto === true), "a session from an automated browser is marked auto");
  const kinds = {};
  for (const b of batches) for (const e of b.ev) kinds[e.e] = (kinds[e.e] ?? 0) + 1;
  log("events", JSON.stringify(kinds));
  check(kinds.begin === SESSIONS, "one begin per session");
  check((kinds.stage ?? 0) >= SESSIONS, "the quest stage in play was recorded");
  check((kinds.quit ?? 0) >= SESSIONS, "hiding the tab sent a last batch with a quit");
  check((kinds.help ?? 0) >= 1, "opening What now? was recorded");
  if (FULL) check((kinds.stuck ?? 0) >= 1, "a spell without progress was recorded as stuck");
  check(batches.some((b) => b.grid?.length), "where the player went was recorded as counts on a coarse grid");
  check(batches.some((b) => b.acts && Object.keys(b.acts).length), "presses per action were recorded");
  check(batches.some((b) => b.fps), "frame-rate buckets were recorded");
  const allowed = new Set(["v", "s", "g", "gv", "seq", "dev", "inp", "kind", "diff", "r", "cam", "build", "auto", "played", "wall", "ev", "grid", "acts", "rebound", "fps", "probe", "scr", "load", "lost", "hid", "idle", "menu", "path", "veh", "wpn", "dmg"]);
  check(batches.every((b) => Object.keys(b).every((k) => allowed.has(k))), "a batch has only the fields of the telemetry contract");
  const text = JSON.stringify(batches);
  check(!/Mozilla|HeadlessChrome|Chrome\/|Linux|127\.0\.0\.1|::1|localhost|@/.test(text), "no batch holds a user agent, an address, a host or anything like an email");
  check(sent.every((b) => !b.headers.cookie), "no cookie travels with a batch");
  const dataOk = !!data && existsSync(join(data, "telemetry"));
  if (data && !dataOk) log(`no telemetry under ${data}: skipping the checks of what the server stored`);
  if (dataOk) {
    const got = stored().slice(stored0);
    check(got.length >= batches.length, `the server stored every batch the browser was seen to send (${got.length} stored, ${batches.length} seen)`);
    check(!/Mozilla|HeadlessChrome|127\.0\.0\.1|::1|localhost/.test(JSON.stringify(got)), "what the server stored holds no user agent, address or host");
  }

  async function noticeFits(label, { width, height, creator }) {
    const context = await browser.newContext({ viewport: { width, height } });
    if (creator) await context.addInitScript(([id, token]) => { try { localStorage.setItem("gen.games.v1", JSON.stringify({ [id]: token })); localStorage.setItem("gen.galleryNoted.v1", JSON.stringify([id])); } catch {} }, [gameId, creatorToken]);
    await context.addInitScript(() => {
      const look = () => {
        const n = document.querySelector('[data-testid="telemetry-note"]');
        if (!n || window.__curtainNote !== undefined || n.clientWidth === 0) return;
        const b = n.getBoundingClientRect();
        window.__curtainNote = n.scrollWidth <= n.clientWidth + 1 && n.scrollHeight <= n.clientHeight + 1 && b.left >= 0 && b.right <= window.innerWidth + 0.5;
      };
      new MutationObserver(look).observe(document, { childList: true, subtree: true });
    });
    const page = await context.newPage();
    await page.goto(`${base}/g/${gameId}`, { waitUntil: "domcontentloaded", timeout: 300_000 });
    const measure = () =>
      page.evaluate(() => {
        const fits = (el) => el.scrollWidth <= el.clientWidth + 1 && el.scrollHeight <= el.clientHeight + 1;
        const inside = (el) => { const b = el.getBoundingClientRect(); return b.left >= 0 && b.top >= 0 && b.right <= window.innerWidth + 0.5 && b.bottom <= window.innerHeight + 0.5 && b.width > 0 && b.height > 0; };
        const title = (card) => {
          const seen = (el) => { const b = el.getBoundingClientRect(); return b.width > 0 && b.height > 0 && getComputedStyle(el).visibility !== "hidden"; };
          const name = (el) => `${el.tagName.toLowerCase()}${el.className && typeof el.className === "string" ? "." + el.className.split(" ")[0] : ""} "${(el.textContent ?? "").trim().slice(0, 24)}"`;
          const host = document.querySelector("[data-gen-player]");
          const buttons = host ? [...host.querySelectorAll("button")].filter(seen) : [];
          const texts = host ? [...host.querySelectorAll(".gx-title-goal, .gx-title-name, .gx-title-tag")].filter(seen) : [];
          const c = card?.getBoundingClientRect();
          const meets = (el) => { const b = el.getBoundingClientRect(); return !!c && b.left < c.right && b.right > c.left && b.top < c.bottom && b.bottom > c.top; };
          const onTop = (el) => { const b = el.getBoundingClientRect(); const top = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2); return !!top && el.contains(top); };
          return { titleButtons: buttons.length, under: [...buttons, ...texts].filter(meets).map(name), covered: buttons.filter((b) => !onTop(b)).map(name) };
        };
        const card = document.querySelector('[data-testid="telemetry-card"]');
        const p = card?.querySelector("p");
        const tag = document.querySelector('[data-testid="telemetry-tag"]');
        const tagIn = !!tag && inside(tag);
        const onTop = (el) => { const b = el.getBoundingClientRect(); const top = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2); return !!top && el.contains(top); };
        const tagShown = tagIn && onTop(tag);
        return {
          text: p?.textContent ?? "",
          card: !!card && !!p && fits(card) && fits(p) && inside(card) && inside(p),
          tagShown,
          tag: !tagIn || (fits(tag) && onTop(tag)),
          creatorBar: !!document.querySelector('[data-testid="in-gallery"]'),
          curtain: window.__curtainNote,
          ...title(card),
        };
      });
    const shown = () => page.locator('[data-testid="telemetry-card"]').isVisible();
    await page.waitForSelector("[data-gen-player] button", { state: "visible", timeout: 180_000 }).catch(() => null);
    const first = (await page.waitForSelector('[data-testid="telemetry-card"]', { state: "visible", timeout: 180_000 }).catch(() => null)) ? await measure() : null;
    if (first && process.argv.includes("--shots")) await page.screenshot({ path: join(out, `notice-${label.replace(/[^a-z0-9]+/gi, "-")}-${width}x${height}.png`) });
    check(!!first && /anonymous play data/i.test(first.text) && /pause menu/i.test(first.text) && first.card && first.tag, `the notice is readable to its end before play, ${label} (${width} px wide)`);
    check(!!first && first.titleButtons >= 1 && first.under.length === 0 && first.covered.length === 0,
      `the notice lies on none of the title screen's buttons or text and every button can be pressed, ${label} (${width} by ${height}; ${first?.titleButtons ?? 0} button(s)${first?.under.length ? `; under the card: ${first.under.join(", ")}` : ""}${first?.covered.length ? `; covered: ${first.covered.join(", ")}` : ""})`);
    check(first?.curtain !== false, `the curtain's line was not clipped where it showed, ${label} (${width} px wide${first?.curtain === undefined ? "; the game loaded before the line could show" : ""})`);
    if (creator) check(!!first?.creatorBar, `that was the creator's bar, ${label} (${width} px wide)`);
    await page.waitForSelector("[data-gen-player] canvas", { timeout: 180_000 });
    await page.locator("[data-gen-player]").focus().catch(() => {});
    await page.keyboard.press("ArrowRight");
    await sleep(300);
    check(!(await shown()), `the first game key closes the notice, ${label} (${width} px wide)`);
    if (first?.tagShown) {
      await page.locator('[data-testid="telemetry-tag"]').click();
      await sleep(200);
      const again = (await shown()) ? await measure() : null;
      check(!!again && again.card && /pause menu/i.test(again.text), `the bar's Play data label opens the whole notice, ${label} (${width} px wide)`);
      await page.locator('[data-testid="telemetry-card"] button').click();
      await sleep(200);
      check(!(await shown()), `OK closes it, ${label} (${width} px wide)`);
    }
    await context.close();
  }
  for (const [w, h] of [[1280, 800], [1366, 650], [390, 780]]) {
    await noticeFits("for a visitor", { width: w, height: h, creator: false });
    if (creatorToken) await noticeFits("with the creator's bar", { width: w, height: h, creator: true });
  }

  let n0 = stored().length;
  let switchedAt = 0;
  const off = await visit("pause-menu switch", {
    seconds: 50,
    during: async (page, step) => {
      if (step !== 4) return;
      await page.keyboard.press("Escape");
      const row = page.locator("[data-gx-telemetry] button");
      await row.waitFor({ timeout: 10_000 });
      await row.click();
      switchedAt = Date.now();
      await sleep(300);
      await page.keyboard.press("Escape");
    },
  });
  frames.off = off;
  check(switchedAt > 0 && off.pref === "off", "the pause menu has the switch and remembers it switched off");
  check(switchedAt > 0 && off.bodies.filter((b) => b.at > switchedAt).length === 0, "nothing is sent after the pause-menu switch is turned off (through a flush interval and leaving the page)");
  const still = await visit("switched off earlier", { seconds: 10, before: () => { try { localStorage.setItem("gx.telemetry", "off"); } catch {} } });
  check(still.bodies.length === 0, "a later visit in that browser sends nothing");
  check(still.tagState === "stopped", `the Play data label says the play is not recorded (${still.tagState})`);
  const dnt = await visit("do-not-track", { seconds: 10, before: () => Object.defineProperty(Navigator.prototype, "doNotTrack", { get: () => "1" }) });
  check(dnt.bodies.length === 0, "nothing is sent when the browser sends Do Not Track");
  const gpc = await visit("global privacy control", { seconds: 10, before: () => Object.defineProperty(Navigator.prototype, "globalPrivacyControl", { get: () => true }) });
  check(gpc.bodies.length === 0, "nothing is sent with Global Privacy Control on");
  const asked = await visit("do-not-track, switched on by the player", {
    seconds: 8,
    before: () => {
      Object.defineProperty(Navigator.prototype, "doNotTrack", { get: () => "1" });
      try {
        localStorage.setItem("gx.telemetry", "on");
      } catch {}
    },
  });
  check(asked.bodies.length > 0, "a player who switched play data on is recorded although the browser sends Do Not Track");
  n0 += asked.bodies.length;
  if (dataOk) check(stored().length - n0 <= off.bodies.length, "the server stored nothing from the switched-off, Do Not Track and Global Privacy Control visits");
  await browser.close();

  const report = { gameId, title: game.title, events: kinds, batches: batches.length, frames: { on: { med: frames.on.med, p90: frames.on.p90, frames: frames.on.frames }, off: { med: frames.off.med, p90: frames.off.p90, frames: frames.off.frames } } };

  const people = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "--disable-blink-features=AutomationControlled"] });
  async function person(label, { seconds, query = "", dropFirst = false, offline = null, close = false }) {
    const context = await people.newContext({ viewport: { width: 640, height: 400 } });
    const seen = [];
    let dropped = 0;
    if (dropFirst) {
      await context.route("**/api/telemetry", (route) => {
        if (dropped++ === 0) return route.abort();
        return route.continue();
      });
    }
    context.on("request", (r) => {
      if (!r.url().endsWith("/api/telemetry") || r.method() !== "POST") return;
      try {
        const b = JSON.parse(r.postData() ?? "null");
        if (b?.s) seen.push({ at: Date.now(), s: b.s, seq: b.seq, auto: b.auto === true, probe: b.probe === true });
      } catch {}
    });
    const page = await context.newPage();
    await page.goto(`${base}/g/${gameId}${query}`, { waitUntil: "domcontentloaded", timeout: 300_000 });
    const webdriver = await page.evaluate(() => navigator.webdriver);
    await page.waitForSelector("[data-gen-player] canvas", { timeout: 180_000 });
    await page.locator("[data-gen-player]").click({ position: { x: 320, y: 200 } }).catch(() => {});
    const mode = () => page.evaluate(() => document.querySelector("[data-gen-player]")?.__genPlayer?.state?.mode ?? "none");
    for (let i = 0; i < 60 && (await mode()) !== "playing"; i++) {
      await page.keyboard.press("Enter");
      await sleep(400);
      await page.keyboard.press("Space");
      await sleep(400);
    }
    const t0 = Date.now();
    while (Date.now() - t0 < seconds * 1000) {
      const t = (Date.now() - t0) / 1000;
      if (offline) await context.setOffline(t >= offline[0] && t < offline[1]);
      await page.keyboard.down("ArrowRight");
      await sleep(400);
      await page.keyboard.press("Space");
      await sleep(400);
      await page.keyboard.up("ArrowRight");
    }
    let state = null;
    if (close) await page.close({ runBeforeUnload: false });
    else {
      state = await page.locator('[data-testid="telemetry-tag"]').first().getAttribute("data-state", { timeout: 2000 }).catch(() => null);
      await page.evaluate(() => {
        Object.defineProperty(document, "visibilityState", { configurable: true, get: () => "hidden" });
        document.dispatchEvent(new Event("visibilitychange"));
      });
      await sleep(1200);
    }
    await context.close();
    const session = seen[0]?.s ?? null;
    const kept = session ? stored().filter((b) => b.s === session) : [];
    log(`[${label}] webdriver=${webdriver} requests=${seen.length} stored=${kept.length} seqs=${kept.map((b) => b.seq).sort((a, b) => a - b).join(",")} state=${state}`);
    return { label, webdriver, seen, session, kept, state, dropped };
  }
  const whole = (r) => {
    const seqs = [...new Set(r.kept.map((b) => b.seq))].sort((a, b) => a - b);
    return seqs.length > 0 && seqs.every((q, i) => q === i);
  };
  const plain = await person("a person", { seconds: 12 });
  check(plain.webdriver === false && plain.seen.length > 0 && plain.seen.every((b) => !b.auto), "a browser that does not announce automation is recorded as a person's play");
  check(plain.state === "sending", `the Play data label says a person's play is being recorded (${plain.state})`);
  const lostFirst = await person("first report lost", { seconds: 16, dropFirst: true });
  check(lostFirst.dropped >= 2, "the first report of a play was dropped on the way and the page sent it again");
  const closed = await person("tab closed without warning", { seconds: 9, close: true });
  const cut = await person("connection lost for a while", { seconds: 34, offline: [6, 20] });
  const probe = await person("probe play", { seconds: 6, query: "?probe=1" });
  check(probe.seen.length > 0 && probe.seen.every((b) => b.probe), "a play opened with ?probe=1 marks every report as a probe");
  if (dataOk) {
    check(whole(plain), `a person's play is stored whole (${plain.kept.length} reports)`);
    check(whole(lostFirst) && lostFirst.kept.some((b) => b.seq === 0 && b.ev.some((e) => e.e === "begin")), "a play whose first report was lost on the way is stored whole, beginning included");
    check(closed.kept.some((b) => b.ev.some((e) => e.e === "begin")), `a play whose tab closed after 9 seconds without warning is stored (${closed.kept.length} reports)`);
    const wall = cut.kept.reduce((n, b) => n + b.wall, 0);
    check(whole(cut) && wall >= 25, `play made while the connection was down arrives when it is back, with no report missing (${Math.round(wall)} s of the visit in ${cut.kept.length} reports)`);
    const rows = stored();
    const once = new Set(rows.map((b) => `${b.s}:${b.seq}`));
    check(once.size === rows.length, "no report is stored twice, however often the page sent it");
    check([plain, lostFirst, closed, cut].every((r) => r.kept.length > 0), "four plays from one address on one day are all stored");
  }
  const counts = (await api("/api/health")).json.telemetryCounts;
  check(!!counts && counts.today.accepted > 0, `the health answer counts the reports stored today (${counts?.today.accepted} stored, ${counts?.today.duplicate} sent twice, ${counts?.today.refused} refused)`);
  const refusedDraft = await api("/api/telemetry", { ...batches[0], gv: 0 });
  check(refusedDraft.status === 200 && refusedDraft.json?.stored === false && refusedDraft.json?.why === "draft", `a report that is not stored is answered with the reason (${refusedDraft.status} ${refusedDraft.text})`);
  const sentTwice = await api("/api/telemetry", batches[0]);
  check(sentTwice.status === 200 && sentTwice.json?.why === "duplicate", `a report sent again is answered as a duplicate and not stored again (${sentTwice.status} ${sentTwice.text})`);

  if (dataOk) {
    const dir = join(out, "export");
    const run = () => execFileSync("pnpm", ["--filter", "@gen/server", "telemetry:export"], { cwd: root, env: { ...env, DATA_DIR: data, TELEMETRY_DIR: dir, TELEMETRY_SETTLE_MS: "0" }, encoding: "utf8" });
    const ids = (sessions) => {
      const code = "import('@gen/telemetry').then((m) => { for (const s of process.argv.slice(2)) console.log(m.traceIdOf(process.argv[1], s)); })";
      return execFileSync("pnpm", ["--filter", "@gen/server", "exec", "tsx", "-e", code, gameId, ...sessions], { cwd: root, encoding: "utf8" }).split("\n").map((l) => l.trim()).filter((l) => /^[0-9a-f]{12}$/.test(l));
    };
    const exp = run();
    log("export:", exp.split("\n").filter((l) => /^(notice|warning)/.test(l)).join(" | "));
    const read = (f) => (existsSync(join(dir, f)) ? JSON.parse(readFileSync(join(dir, f), "utf8")) : null);
    const summary = read(join("games", `${gameId}.json`));
    const traces = read(join("traces", `${gameId}.json`));
    const probes = read("probe.json");
    const index = read("index.json");
    const calibration = read("calibration.json");
    const humans = [plain, lostFirst, closed, cut];
    const [probeId, ...humanIds] = ids([probe.session, ...humans.map((r) => r.session)]);
    check(!!summary && summary.fared.sessions === humans.length, `the game's file is written from its first plays and counts the ${humans.length} plays by people (${summary?.fared?.sessions})`);
    check(!!summary && summary.fared.people === 1, `the plays of one address on one day count as one address-day (${summary?.fared?.people})`);
    check(!!summary && (summary.automated?.sessions ?? 0) >= SESSIONS, `scripted sessions are counted apart as automated (${summary?.automated?.sessions})`);
    check(!!traces && humanIds.every((id) => traces.sessions.some((t) => t.id === id && !t.auto && t.began)), "every play by a person has its trace in traces/, by a hashed id");
    const one = traces?.sessions.find((t) => t.id === humanIds[0]);
    const times = one ? one.b.flatMap((b) => b.ev.map((e) => e.t)) : [];
    check(times.length > 1 && times.every((t, i) => i === 0 || t >= times[i - 1]), `a trace holds the play's events in order with their times (${times.length} events)`);
    check(!!traces && traces.sessions.every((t) => t.id !== probeId), "the probe play is in no game's traces");
    check(!!probes && probes.sessions.some((t) => t.id === probeId && t.game === gameId), "the probe play is in probe.json");
    check(!!index && index.games.some((g) => g.game === gameId), "the index lists the game from its first plays");
    check(!!calibration && calibration.sessions === 0, "a handful of plays reaches no calibration: the floors of what feeds prompts hold");
    const files = ["index.json", "lessons.json", "LESSONS.md", "calibration.json", "state.json", "probe.json", join("games", `${gameId}.json`), join("traces", `${gameId}.json`)].filter((f) => existsSync(join(dir, f))).map((f) => readFileSync(join(dir, f), "utf8")).join("\n");
    check(![...sessions, probe.session, ...humans.map((r) => r.session)].some((id) => id && files.includes(id)), "no play id appears in any exported file");
    check(!/Mozilla|HeadlessChrome|127\.0\.0\.1|::1|localhost/.test(files), "no exported file holds a user agent, an address or a host");
    const again = run();
    check(/read 0 batches/.test(again) && !/^wrote /m.test(again), "a second export with nothing new writes nothing");

    const key = process.env.FEEDBACK_KEY ?? process.env.CREATE_ACCESS_CODE ?? "";
    const list = await ask(`${base}/api/play-data`, { headers: key ? { "x-feedback-key": key } : {} });
    const listed = list.ok ? await list.json() : null;
    check(!!listed && listed.games.some((g) => g.id === gameId && g.sessions === humans.length), `the owner's private list holds the game with its plays (${list.status})`);
    if (key) check((await ask(`${base}/api/play-data`)).status === 401, "the private list is refused without the key");
    const context = await people.newContext({ viewport: { width: 1280, height: 900 } });
    if (key) await context.addInitScript((k) => localStorage.setItem("gen.feedbackKey", k), key);
    const page = await context.newPage();
    await page.goto(`${base}/play-data/${gameId}`, { waitUntil: "domcontentloaded", timeout: 300_000 });
    await page.waitForSelector('[data-testid="play-data-session"]', { timeout: 120_000 }).catch(() => null);
    const shown = await page.locator('[data-testid="play-data-session"][data-who="person"]').count();
    check(shown === humans.length, `the owner's page shows each play of the game (${shown} of ${humans.length})`);
    check((await page.locator('[data-testid="play-data-funnel"] tbody tr').count()) > 0, "the owner's page shows the objectives people reached");
    if (has("shots")) await page.screenshot({ path: join(out, "play-data-game.png"), fullPage: true });
    await context.close();
    Object.assign(report, { summary: { ...summary, acc: undefined }, index, calibration });
  }
  await people.close();

  check((await api("/api/telemetry")).status === 405, "the telemetry route answers only POST");
  const bad = await api("/api/telemetry", { ...batches[0], note: "free text" });
  check(bad.status === 400, `a batch with a field outside the contract is refused (${bad.status})`);
  if (dataOk) {
    const day = readdirSync(join(data, "telemetry"))[0];
    const file = readdirSync(join(data, "telemetry", day))[0];
    for (const p of [`telemetry/${day}/${file}`, `../telemetry/${day}/${file}`, `..%2Ftelemetry%2F${day}%2F${encodeURIComponent(file)}`]) {
      const res = await fetch(`${base}/api/files/${p}`);
      check(res.status === 404, `raw play data is not served at /api/files/${p} (${res.status})`);
    }
  }

  writeFileSync(join(out, "telemetry-e2e-report.json"), JSON.stringify(report, null, 2));
  log(`frame interval, collector on : median ${frames.on.med.toFixed(2)} ms, p90 ${frames.on.p90.toFixed(2)} ms (${frames.on.frames} frames)`);
  log(`frame interval, collector off: median ${frames.off.med.toFixed(2)} ms, p90 ${frames.off.p90.toFixed(2)} ms (${frames.off.frames} frames)`);
  log(`report in ${out}`);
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
console.log("\nPASS play telemetry: all steps");
process.exit(0);
