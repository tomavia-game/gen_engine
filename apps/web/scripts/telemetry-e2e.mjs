#!/usr/bin/env node
/**
 * The browser flow of play telemetry (docs/feedback/streams/h-telemetry.md): a fixture game is
 * played in a headless browser and what the player sends is checked; with the site's data
 * directory at hand, what the server stored and what the export writes are checked too.
 *
 *   # against a site that is already running with PIPELINE=fake (the combined flows):
 *   scripts/heavy.sh --browser node apps/web/scripts/telemetry-e2e.mjs --base http://localhost:3000 --out <dir> [--data <DATA_DIR of that site>]
 *   # by itself: starts `next dev` on a spare port with a temp data directory, and runs the long form
 *   scripts/heavy.sh --browser node apps/web/scripts/telemetry-e2e.mjs --out <dir> --full
 *
 * Options: --game <id> (a published game to play; default: one is made through the fixture
 * pipeline), --seconds N (length of a play visit; default 40, with --full 80), --full (three
 * play visits, one of them standing still until "stuck" is reported, then the export; about
 * twelve minutes). Prints one PASS or FAIL line per step and exits non-zero on a failure. It
 * makes no model call. The site needs PIPELINE=fake and STORAGE=local; SHOTS_WAIT_MS=0 and
 * FAKE_PIPELINE_STEP_MS=5 make the fixture game quicker to make. Headless software WebGL is
 * slow: the frame numbers it prints are relative. Playwright resolves from the machine's
 * global NODE_PATH, as for the runtime's scripts.
 */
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
// Started as scripts/flows.sh starts the site: the API in process, the fixture pipeline, its own data folder.
const env = { ...process.env, PORT: String(port), PIPELINE: "fake", ...(data ? { DATA_DIR: data } : {}), FAKE_PIPELINE_STEP_MS: "400" };
delete env.SUBQ_API_KEY;
delete env.NEXT_PUBLIC_MOCK_API;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const log = (...a) => console.log(`[telemetry ${new Date().toISOString().slice(11, 19)}]`, ...a);

let server = null;
let serverLog = "";
if (ownServer) {
  // As scripts/flows.sh does: a dev cache left by a killed `next dev` makes the page reload in a
  // loop, and the first wait for the game then times out.
  rmSync(join(root, "apps", "web", ".next", "dev"), { recursive: true, force: true });
  server = spawn("pnpm", ["exec", "next", "dev", "-p", String(port)], { cwd: join(root, "apps", "web"), env, stdio: ["ignore", "pipe", "pipe"], detached: true });
  // The site's own output, for when a flow fails for a reason that is the site's.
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

async function api(path, body) {
  const res = await fetch(`${base}${path}`, body === undefined ? {} : { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const text = await res.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {}
  return { status: res.status, json, text };
}

/** Batches the server stored (only with the site's data directory). */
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
  // ------------------------------------------------------------ the site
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

  // ------------------------------------------------------------ a published game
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

  // ------------------------------------------------------------ play
  const browser = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
  const frames = {};
  /** Every batch a visit sent, as the browser sent it (fetch and beacon). */
  const sent = [];

  /**
   * One visit: load the play page, play with scripted keys for `seconds`, leave.
   * `idleAfter`: stand still from that many seconds on. `during(page, step, t)`: extra actions.
   */
  async function visit(label, { seconds, before, during, idleAfter = Infinity }) {
    const context = await browser.newContext({ viewport: { width: 640, height: 400 } });
    const bodies = [];
    context.on("request", (r) => {
      if (!r.url().endsWith("/api/telemetry") || r.method() !== "POST") return;
      const text = r.postData();
      // A beacon's body is a Blob the script cannot read from the request; it is read in the page instead (below).
      if (text === null) return void beaconHeaders.push(r.headers());
      let body = null;
      try {
        body = JSON.parse(text);
      } catch {}
      bodies.push({ at: Date.now(), body, headers: r.headers() });
    });
    const beaconHeaders = [];
    // Keep what the page hands to sendBeacon, and still send it.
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
    await page.goto(`${base}/g/${gameId}`, { waitUntil: "domcontentloaded" });
    // The notice: in full on the curtain before the game draws, and as a line in the bar after (on wide screens).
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
    // Leaving the page is what a player does last: the collector must get its last batch out by beacon.
    // The tab is hidden first, as when a player switches away, so the beacon leaves while the page
    // is still there to be watched (a request made as a page unloads is not reported to the script).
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
    return { med, p90, bodies, frames: gaps.length, state, notice, pref };
  }

  const stored0 = stored().length;
  for (let s = 1; s <= SESSIONS; s++) {
    const last = FULL && s === SESSIONS;
    const r = await visit(`play ${s}`, {
      // The last visit of the long form plays for a while and then stands still until "stuck" is reported.
      seconds: last ? SECONDS * 3 : SECONDS,
      idleAfter: last ? 25 : Infinity,
      // The first visit opens "What now?" once.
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
  // Nothing that names the player, the browser or the address, in the body or as a cookie.
  const allowed = new Set(["v", "s", "g", "gv", "seq", "dev", "inp", "kind", "diff", "r", "cam", "build", "auto", "played", "wall", "ev", "grid", "acts", "rebound", "fps"]);
  check(batches.every((b) => Object.keys(b).every((k) => allowed.has(k))), "a batch has only the fields of the telemetry contract");
  const text = JSON.stringify(batches);
  check(!/Mozilla|HeadlessChrome|Chrome\/|Linux|127\.0\.0\.1|::1|localhost|@/.test(text), "no batch holds a user agent, an address, a host or anything like an email");
  check(sent.every((b) => !b.headers.cookie), "no cookie travels with a batch");
  // A data directory that holds no telemetry after play is not this site's: the store checks are skipped.
  const dataOk = !!data && existsSync(join(data, "telemetry"));
  if (data && !dataOk) log(`no telemetry under ${data}: skipping the checks of what the server stored`);
  if (dataOk) {
    const got = stored().slice(stored0);
    check(got.length >= batches.length, `the server stored every batch the browser was seen to send (${got.length} stored, ${batches.length} seen)`);
    check(!/Mozilla|HeadlessChrome|127\.0\.0\.1|::1|localhost/.test(JSON.stringify(got)), "what the server stored holds no user agent, address or host");
  }

  // ------------------------------------------------------------ the notice can be read to its end
  // At a desktop and a phone width, for a visitor and in the creator's browser (whose bar holds more buttons):
  // the whole sentence is on screen, inside the window, and nothing of it is clipped.
  async function noticeFits(label, { width, height, creator }) {
    const context = await browser.newContext({ viewport: { width, height } });
    if (creator) await context.addInitScript(([id, token]) => { try { localStorage.setItem("gen.games.v1", JSON.stringify({ [id]: token })); localStorage.setItem("gen.galleryNoted.v1", JSON.stringify([id])); } catch {} }, [gameId, creatorToken]);
    // (The creator's one-time "in the gallery" note is marked as seen: while it shows, it has the card's place and the card waits for the next arrival.)
    // The curtain's line shows only while the game loads: note whether it fitted at the moment it appeared.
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
    await page.goto(`${base}/g/${gameId}`, { waitUntil: "domcontentloaded" });
    const measure = () =>
      page.evaluate(() => {
        const fits = (el) => el.scrollWidth <= el.clientWidth + 1 && el.scrollHeight <= el.clientHeight + 1;
        const inside = (el) => { const b = el.getBoundingClientRect(); return b.left >= 0 && b.top >= 0 && b.right <= window.innerWidth + 0.5 && b.bottom <= window.innerHeight + 0.5 && b.width > 0 && b.height > 0; };
        // The game's title screen under the card: its buttons, name, tagline and goal box. The card may
        // touch none of them, and every button must be the top thing at its own centre (pressable).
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
        // On top at its own centre: a label another button covers cannot be pressed.
        const onTop = (el) => { const b = el.getBoundingClientRect(); const top = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2); return !!top && el.contains(top); };
        const tagShown = tagIn && onTop(tag);
        return {
          text: p?.textContent ?? "",
          card: !!card && !!p && fits(card) && fits(p) && inside(card) && inside(p),
          // The bar is tucked away on short and narrow screens; where its label shows, it must show whole.
          tagShown,
          tag: !tagIn || (fits(tag) && onTop(tag)),
          creatorBar: !!document.querySelector('[data-testid="in-gallery"]'),
          curtain: window.__curtainNote,
          ...title(card),
        };
      });
    const shown = () => page.locator('[data-testid="telemetry-card"]').isVisible();
    // Before the first press (the game's title screen is waiting) the card is there by itself.
    await page.waitForSelector("[data-gen-player] button", { state: "visible", timeout: 180_000 }).catch(() => null);
    const first = (await page.waitForSelector('[data-testid="telemetry-card"]', { state: "visible", timeout: 180_000 }).catch(() => null)) ? await measure() : null;
    if (first && process.argv.includes("--shots")) await page.screenshot({ path: join(out, `notice-${label.replace(/[^a-z0-9]+/gi, "-")}-${width}x${height}.png`) });
    check(!!first && /anonymous play data/i.test(first.text) && /pause menu/i.test(first.text) && first.card && first.tag, `the notice is readable to its end before play, ${label} (${width} px wide)`);
    check(!!first && first.titleButtons >= 1 && first.under.length === 0 && first.covered.length === 0,
      `the notice lies on none of the title screen's buttons or text and every button can be pressed, ${label} (${width} by ${height}; ${first?.titleButtons ?? 0} button(s)${first?.under.length ? `; under the card: ${first.under.join(", ")}` : ""}${first?.covered.length ? `; covered: ${first.covered.join(", ")}` : ""})`);
    check(first?.curtain !== false, `the curtain's line was not clipped where it showed, ${label} (${width} px wide${first?.curtain === undefined ? "; the game loaded before the line could show" : ""})`);
    if (creator) check(!!first?.creatorBar, `that was the creator's bar, ${label} (${width} px wide)`);
    // The first game key takes it away: it never sits over play.
    await page.waitForSelector("[data-gen-player] canvas", { timeout: 180_000 });
    await page.locator("[data-gen-player]").focus().catch(() => {});
    await page.keyboard.press("ArrowRight");
    await sleep(300);
    check(!(await shown()), `the first game key closes the notice, ${label} (${width} px wide)`);
    // Where the bar shows, its "Play data" label brings the card back, whole, and OK closes it.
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
  // A laptop, a short window (1366 by 768 less the browser's own bars) and a phone.
  for (const [w, h] of [[1280, 800], [1366, 650], [390, 780]]) {
    await noticeFits("for a visitor", { width: w, height: h, creator: false });
    if (creatorToken) await noticeFits("with the creator's bar", { width: w, height: h, creator: true });
  }

  // ------------------------------------------------------------ the off switch, do-not-track, GPC
  let n0 = stored().length;
  let switchedAt = 0;
  const off = await visit("pause-menu switch", {
    seconds: 50,
    during: async (page, step) => {
      if (step !== 4) return;
      // Open the pause menu and switch "Share anonymous play data" off, as a player would.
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
  const dnt = await visit("do-not-track", { seconds: 10, before: () => Object.defineProperty(Navigator.prototype, "doNotTrack", { get: () => "1" }) });
  check(dnt.bodies.length === 0, "nothing is sent when the browser sends Do Not Track");
  const gpc = await visit("global privacy control", { seconds: 10, before: () => Object.defineProperty(Navigator.prototype, "globalPrivacyControl", { get: () => true }) });
  check(gpc.bodies.length === 0, "nothing is sent with Global Privacy Control on");
  if (dataOk) check(stored().length - n0 <= off.bodies.length, "the server stored nothing from the switched-off, Do Not Track and Global Privacy Control visits");
  await browser.close();

  // ------------------------------------------------------------ the route itself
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

  // ------------------------------------------------------------ the export (long form, with the data directory)
  const report = { gameId, title: game.title, events: kinds, batches: batches.length, frames: { on: { med: frames.on.med, p90: frames.on.p90, frames: frames.on.frames }, off: { med: frames.off.med, p90: frames.off.p90, frames: frames.off.frames } } };
  if (FULL && dataOk) {
    const run = () => execFileSync("pnpm", ["--filter", "@gen/server", "telemetry:export"], { cwd: root, env: { ...env, TELEMETRY_DIR: out, TELEMETRY_SETTLE_MS: "0" }, encoding: "utf8" });
    const exp = run();
    log("export:", exp.split("\n").filter((l) => /^(notice|warning|wrote)/.test(l)).join(" | "));
    const gameFile = join(out, "games", `${gameId}.json`);
    check(existsSync(gameFile), `the export wrote games/${gameId}.json`);
    for (const f of ["index.json", "lessons.json", "LESSONS.md", "calibration.json", "state.json"]) check(existsSync(join(out, f)), `the export wrote ${f}`);
    const summary = JSON.parse(readFileSync(gameFile, "utf8"));
    const index = JSON.parse(readFileSync(join(out, "index.json"), "utf8"));
    const calibration = JSON.parse(readFileSync(join(out, "calibration.json"), "utf8"));
    check(summary.automated?.sessions === SESSIONS, `the game's file counts the ${SESSIONS} scripted sessions as automated (${summary.automated?.sessions})`);
    check(summary.fared.sessions === 0, "scripted sessions are not counted as people");
    check(index.games.length === 0 && calibration.sessions === 0, "scripted sessions reach neither the index nor the calibration");
    const files = ["index.json", "lessons.json", "LESSONS.md", "calibration.json", "state.json", join("games", `${gameId}.json`)].map((f) => readFileSync(join(out, f), "utf8")).join("\n");
    check(![...sessions].some((s) => files.includes(s)), "no session id appears in any exported file");
    const again = run();
    check(/read 0 batches/.test(again) && !/^wrote /m.test(again), "a second export with nothing new writes nothing");
    const { acc: _acc, ...readable } = summary;
    Object.assign(report, { summary: readable, index, calibration });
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
