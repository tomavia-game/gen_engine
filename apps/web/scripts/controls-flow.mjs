// Acceptance flow for controls a user can edit (docs/feedback/streams/d-controls.md, ACCEPTANCE rows
// 2.5 and 2.6), in headless Chromium against the real API with the fixture pipeline:
//   a. on the design sheet of a side-view game, change two bindings by pressing keys (Jump to Z,
//      Attack to X), see the summary and status say so, and build;
//   b. a clash is swapped on the sheet with a plain line, and refused by the server with a 400
//      that names both actions;
//   c. the built game's spec carries the bindings, Z jumps and Space does not, the pause menu's
//      list names Z;
//   d. Pause, Controls: rebind Jump to C; after a reload C still jumps;
//   e. as the creator, "Save as this game's controls": the saved line, the next version, the game
//      not restarted; a second save without a change publishes nothing;
//   f. a fresh browser gets the creator's saved controls (bundle, key, hint) and no creator tools;
//   g. an open world shows its Driving rows with their keys on the sheet and in Pause, Controls;
//   i. on that open world, a player with a save reloads after the creator saved new controls: Continue
//      is still offered and loads the save, and the new keys are in force;
//   h. screenshots of the sheet section, the in-game Controls screen and the fresh browser's hint.
// No model call: the site must run the fixture pipeline (PIPELINE=fake).
//
// Usage (from the repo root; Playwright resolves from the machine's global NODE_PATH):
//   scripts/heavy.sh --browser node apps/web/scripts/controls-flow.mjs --serve fake
//   node apps/web/scripts/controls-flow.mjs --base http://localhost:3000 --out DIR   # a site already running with PIPELINE=fake
// Flags:
//   --serve fake|none   fake starts `next dev` with the real API in process and the fixture pipeline;
//                       none (default) uses the site at --base and starts nothing
//   --port N            port for --serve (default 3101)
//   --base URL          the site (default http://localhost:<port>)
//   --out DIR           screenshots (default apps/web/scripts/out/controls-flow, git-ignored)
//   --make-timeout MS   making one game (default 600000)
//   --step-ms MS        FAKE_PIPELINE_STEP_MS for --serve fake (default 150)
// Environment: GEN_ACCESS_CODE, when the site asks for an access code (CREATE_ACCESS_CODE on the server).
// The flow makes three jobs from one address: a site run with --base must allow that many in its daily
// limit (MAX_JOBS_PER_IP_PER_DAY, default 8; a fresh DATA_DIR resets the count).
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import { mkdir, mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");

const here = dirname(fileURLToPath(import.meta.url));
const webDir = resolve(here, "..");
const arg = (name, def) => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : def;
};
const serve = arg("serve", "none");
const port = Number(arg("port", "3101"));
const base = arg("base", `http://localhost:${port}`).replace(/\/+$/, "");
const out = resolve(arg("out", join(here, "out", "controls-flow")));
const makeTimeout = Number(arg("make-timeout", "600000"));
const stepMs = arg("step-ms", "150");
const accessCode = process.env.GEN_ACCESS_CODE ?? "";
const T0 = Date.now();
const secs = () => `${Math.round((Date.now() - T0) / 1000)} s`;

const results = [];
let failed = false;
/** The page a failed step screenshots. */
let current;
async function check(step, fn) {
  try {
    const detail = await fn();
    results.push({ step, ok: true });
    console.log(`PASS ${step}${typeof detail === "string" && detail ? ` (${detail})` : ""} [${secs()}]`);
    return true;
  } catch (err) {
    results.push({ step, ok: false });
    failed = true;
    console.log(`FAIL ${step}: ${err instanceof Error ? err.message.split("\n")[0] : String(err)} [${secs()}]`);
    if (current) {
      const f = join(out, `fail-${results.length}.png`);
      await current.screenshot({ path: f }).catch(() => {});
      console.log(`  screenshot ${f}`);
    }
    return false;
  }
}
function skip(step, why) {
  results.push({ step, ok: false });
  failed = true;
  console.log(`FAIL ${step}: skipped, ${why}`);
}
const assert = (cond, msg) => {
  if (!cond) throw new Error(msg);
};
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/* ------------------------------------------------------------ the server */

let server;
async function startServer() {
  if (serve === "none") return;
  if (serve !== "fake") throw new Error(`--serve ${serve}: only "fake" or "none"`);
  // A data folder of its own per run, outside the watched app, so earlier runs' jobs never count against the per-address daily limit.
  const env = { ...process.env, PORT: String(port), PIPELINE: "fake", FAKE_PIPELINE_STEP_MS: stepMs, DATA_DIR: await mkdtemp(join(tmpdir(), "controls-flow-")) };
  delete env.NEXT_PUBLIC_MOCK_API;
  delete env.CREATE_ACCESS_CODE;
  server = spawn("pnpm", ["exec", "next", "dev", "-p", String(port)], { cwd: webDir, env, stdio: ["ignore", "pipe", "pipe"], detached: true });
  const log = [];
  server.stdout.on("data", (d) => log.push(String(d)));
  server.stderr.on("data", (d) => log.push(String(d)));
  const t0 = Date.now();
  while (Date.now() - t0 < 180_000) {
    try {
      const res = await fetch(`${base}/api/health`);
      if (res.ok) {
        console.log(`server up (fake) in ${Math.round((Date.now() - t0) / 1000)} s`);
        return;
      }
    } catch {
      /* not yet */
    }
    await new Promise((r) => setTimeout(r, 1000));
  }
  console.log(log.join("").slice(-3000));
  throw new Error("the dev server did not start");
}
function stopServer() {
  if (!server) return;
  try {
    process.kill(-server.pid, "SIGTERM");
  } catch {
    /* gone */
  }
}

/* --------------------------------------------------------------- helpers */

async function api(path, init) {
  const res = await fetch(`${base}${path}`, init);
  const body = await res.json().catch(() => ({}));
  return { status: res.status, body };
}
async function gameRecord(id) {
  const r = await api(`/api/games/${encodeURIComponent(id)}`);
  assert(r.status === 200, `GET game ${r.status}`);
  return r.body.game ?? r.body;
}
async function bundleOf(game) {
  const url = new URL(game.specUrl, base).toString();
  const res = await fetch(url);
  assert(res.ok, `bundle ${res.status}`);
  return res.json();
}

/** Home page to the design sheet; returns the job id. */
async function sheetFor(page, prompt) {
  await page.goto(`${base}/`, { waitUntil: "domcontentloaded" });
  await page.waitForLoadState("networkidle", { timeout: 120_000 }).catch(() => {});
  await page.fill("#prompt", prompt);
  const code = page.locator("#access-code");
  if (await code.isVisible().catch(() => false)) {
    assert(accessCode, "the site asks for an access code: set GEN_ACCESS_CODE");
    await code.fill(accessCode);
  }
  // The first page of a freshly started dev server compiles on demand; on a busy machine the
  // form is not ready to be clicked within the default 30 s (seen twice with the suites running).
  await page.locator("form button[type=submit]").first().click({ timeout: 180_000 });
  await page.waitForURL(/\/make\//, { timeout: 120_000 });
  await page.waitForSelector("[data-testid=controls-section]", { timeout: 120_000 });
  return decodeURIComponent(new URL(page.url()).pathname.split("/")[2]);
}

/** Untick "Show me the plan first" and press Generate. */
async function generate(page) {
  const review = page.locator("input[name=review]");
  if (await review.isChecked()) await review.uncheck();
  const submit = page.locator("form button[type=submit]");
  assert(await submit.isEnabled(), "Generate is disabled");
  await submit.click();
}

/** Waits on the progress screen until the play page opens. */
async function untilPlayPage(page) {
  const deadline = Date.now() + makeTimeout;
  while (!/\/g\//.test(page.url())) {
    assert(Date.now() < deadline, "the game was not ready in time");
    const play = page.getByRole("link", { name: /Play now/ }).or(page.getByRole("button", { name: /Play now/ }));
    if (await play.first().isVisible().catch(() => false)) await play.first().click().catch(() => {});
    assert(!(await page.getByText(/The build stopped/).isVisible().catch(() => false)), "the build failed");
    await page.waitForTimeout(500);
  }
  return decodeURIComponent(new URL(page.url()).pathname.split("/")[2]);
}

/** Polls a job by the API until it is done; uploads no screenshots when it asks (as the page does when it cannot take them). */
async function untilJobDone(jobId) {
  const deadline = Date.now() + makeTimeout;
  let posted = false;
  for (;;) {
    assert(Date.now() < deadline, "the job was not done in time");
    const { body } = await api(`/api/jobs/${encodeURIComponent(jobId)}`);
    const job = body.job ?? body;
    if (job.status === "done") return job;
    assert(job.status !== "failed", `the job failed: ${job.error}`);
    if (job.status === "needs_shots" && !posted) {
      posted = true;
      await api(`/api/jobs/${encodeURIComponent(jobId)}/shots`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ shots: [] }) });
    }
    await new Promise((r) => setTimeout(r, 500));
  }
}

/** Publish from the play bar when the game is still private (the gallery stream may publish it already). */
async function publishIfPrivate(page) {
  await page.waitForSelector("[data-version]", { timeout: 60_000 });
  const publish = page.getByRole("button", { name: /^Publish$/ });
  if (await publish.isVisible().catch(() => false)) {
    await publish.click();
    await page.getByRole("button", { name: /Publish it/ }).click();
    await page.waitForSelector("text=Published.", { timeout: 30_000 }).catch(() => {});
  }
}

/** In-page reads of the PlayerController (`[data-gen-player].__genPlayer`). */
const playerState = (page) =>
  page.evaluate(() => {
    const s = document.querySelector("[data-gen-player]")?.__genPlayer?.state;
    if (!s) return null;
    const p = s.entities.find((e) => e.id === s.player.entity);
    return { mode: s.mode, tick: s.tick, x: p?.x, y: p?.y, vy: p?.vy, z: p?.z };
  });

/** Waits for the player, then presses Enter (title, intro, dialogue) until the game is being played. */
async function enterPlay(page) {
  await page.waitForFunction(() => document.querySelector("[data-gen-player]")?.__genPlayer?.state, null, { timeout: 180_000 });
  await page.focus("[data-gen-player]").catch(() => {});
  for (let i = 0; i < 40; i++) {
    const s = await playerState(page);
    if (s?.mode === "playing") break;
    await page.keyboard.press("Enter");
    const t = s?.tick ?? 0;
    await page.waitForFunction((t0) => (document.querySelector("[data-gen-player]")?.__genPlayer?.state?.tick ?? 0) > t0 + 3, t, { timeout: 60_000 }).catch(() => {});
  }
  const s = await playerState(page);
  assert(s?.mode === "playing", `the game is in mode ${s?.mode}`);
  // Settle: the player stands on the ground (no vertical speed) for a moment.
  await page.waitForFunction(
    (t0) => {
      const s = document.querySelector("[data-gen-player]")?.__genPlayer?.state;
      const p = s?.entities.find((e) => e.id === s.player.entity);
      return s && s.tick > t0 + 20 && p && Math.abs(p.vy) < 1e-3;
    },
    s.tick,
    { timeout: 120_000 },
  );
  return s;
}

/**
 * Holds a key and watches the sim (not the clock): whether the player left the ground within
 * 30 ticks. Returns the rise in tiles. Waits for the player to land again afterwards.
 */
async function rise(page, code) {
  await page.focus("[data-gen-player]").catch(() => {});
  await page.evaluate(() => {
    const c = document.querySelector("[data-gen-player]").__genPlayer;
    const s = c.state;
    const p = s.entities.find((e) => e.id === s.player.entity);
    const j = { y0: p.y, minY: p.y, t0: s.tick, tick: s.tick, on: true };
    window.__jump = j;
    const loop = () => {
      if (!j.on) return;
      const s = c.state;
      const p = s?.entities.find((e) => e.id === s.player.entity);
      if (p) {
        j.minY = Math.min(j.minY, p.y);
        j.tick = s.tick;
      }
      requestAnimationFrame(loop);
    };
    loop();
  });
  await page.keyboard.down(code);
  await page.waitForFunction(() => window.__jump.y0 - window.__jump.minY > 0.5 || window.__jump.tick - window.__jump.t0 > 30, null, { timeout: 120_000 });
  await page.keyboard.up(code);
  await page.evaluate(() => {
    window.__jump.on = false;
    window.__jump.upAt = document.querySelector("[data-gen-player]").__genPlayer.state.tick;
  });
  // Let the jump finish and the player land before the next one.
  await page.waitForFunction(
    () => {
      const j = window.__jump;
      const s = document.querySelector("[data-gen-player]").__genPlayer.state;
      const p = s.entities.find((e) => e.id === s.player.entity);
      return s.tick > j.upAt + 10 && Math.abs(p.vy) < 1e-3;
    },
    null,
    { timeout: 120_000 },
  );
  return page.evaluate(() => {
    window.__jump.on = false;
    return window.__jump.y0 - window.__jump.minY;
  });
}

async function openPause(page) {
  await page.focus("[data-gen-player]").catch(() => {});
  await page.keyboard.press("Escape");
  await page.waitForSelector(".gx-pause", { timeout: 60_000 });
}
async function closePause(page) {
  for (let i = 0; i < 3 && (await page.locator(".gx-pause, [data-gx-ctl]").count()); i++) {
    await page.keyboard.press("Escape");
    await page.waitForTimeout(300);
  }
}
/** Keys the pause menu's controls list shows for a row name ("Jump"). */
const pauseListKeys = (page, name) =>
  page.evaluate((n) => {
    const row = [...document.querySelectorAll(".gx-pause .gx-controls .gx-ctrl-row")].find((r) => r.firstElementChild?.textContent?.trim() === n);
    if (!row) return null;
    return [...row.querySelectorAll(".gx-glyph")].map((g) => g.getAttribute("aria-label") ?? g.textContent ?? "").join(" | ") || row.textContent;
  }, name);
/** Every on-screen hint line (the sim's token text) that mentions a word. */
const hintsWith = (page, word) =>
  page.evaluate((w) => [...document.querySelectorAll(".gx-toktext")].map((e) => e.getAttribute("aria-label") ?? "").filter((t) => new RegExp(w, "i").test(t)), word);

/** Pause, Controls, Change on a row, press a key; returns the status line. */
async function rebindInMenu(page, action, code) {
  await page.click("[data-gx-controls-open]");
  await page.waitForSelector("[data-gx-ctl]");
  await page.click(`[data-gx-ctl-change="${action}"]`);
  await page.waitForSelector(`[data-gx-ctl-capture="${action}"]`);
  await page.keyboard.press(code);
  await page.waitForSelector(`[data-gx-ctl]:not([data-gx-ctl-capture])`);
  return (await page.textContent("[data-gx-ctl-status]"))?.trim() ?? "";
}

/** The status line's words, without its Undo button. */
const sheetStatus = async (page) =>
  page.evaluate(() => {
    const p = document.querySelector("[data-testid=controls-status]")?.cloneNode(true);
    p?.querySelector("[data-testid=controls-undo]")?.remove();
    return p?.textContent?.trim() ?? "";
  });
const sheetSummary = async (page) => (await page.textContent("[data-testid=controls-summary]"))?.trim() ?? "";
const rowText = async (page, action) => (await page.textContent(`[data-testid=controls-row-${action}]`)) ?? "";
async function captureOnSheet(page, action, slot, code) {
  await page.click(`[data-testid=controls-slot-${action}-${slot}]`);
  await page.waitForSelector(`[data-testid=controls-slot-${action}-${slot}][aria-pressed=true]`);
  await page.keyboard.press(code);
  await page.waitForSelector(`[data-testid=controls-slot-${action}-${slot}][aria-pressed=false]`);
  return sheetStatus(page);
}

/**
 * The Driving rows of an open world and the key caps they must show. Accelerate and Brake follow
 * Move up and Move down; the handbrake, the horn and Get out have rows of their own (design
 * review 15) on the keys they had: Dash's Shift and Space, G, Talk's E. (The horn row showed
 * Jump's G and Space while it followed Jump; Space is the handbrake in a vehicle.)
 */
const DRIVING = { accelerate: ["W", "Up"], brake: ["S", "Down"], handbrake: ["Shift", "Space"], horn: ["G"], exit: ["E"] };

/* ------------------------------------------------------------------ flow */

await mkdir(out, { recursive: true });
await startServer();
const health = await api("/api/health");
console.log(`site ${base}: ${JSON.stringify(health.body)}`);
const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const shot = (page, name) => page.screenshot({ path: join(out, `${name}.png`) });

try {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  current = page;
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));

  // g (first half, so the open world builds while the side-view steps run): the sheet's Driving rows.
  let openJob = "";
  let openGame = "";
  const openSheet = await check("g1. open world: the sheet's Controls section shows the Driving rows with their keys", async () => {
    openJob = await sheetFor(page, "An open world city with cars, gangs and police");
    await page.click("[data-testid=controls-section] > summary");
    const kind = await page.getAttribute("[data-testid=controls-section]", "data-kind");
    assert(kind === "open", `the section is for "${kind}"`);
    const seen = [];
    for (const [action, caps] of Object.entries(DRIVING)) {
      const t = await rowText(page, action);
      assert(t, `no row ${action}`);
      for (const c of caps) assert(t.includes(c), `${action} row "${t}" lacks ${c}`);
      seen.push(`${action}: ${caps.join("/")}`);
    }
    await page.locator("[data-testid=controls-row-accelerate]").scrollIntoViewIfNeeded();
    await shot(page, "sheet-open-driving");
    await generate(page);
    // The build runs on the server; this page goes on to the side-view game once it has started.
    for (let i = 0; i < 60; i++) {
      const { body } = await api(`/api/jobs/${encodeURIComponent(openJob)}`);
      if ((body.job ?? body).status !== "questions") break;
      await page.waitForTimeout(500);
    }
    return seen.join(", ");
  });
  const openDone = openSheet ? untilJobDone(openJob).then((j) => j, (e) => e) : null;

  // a. The side-view sheet.
  let sideJob = "";
  const sheetOk = await check("a1. side view sheet: Controls section opens on the usual controls", async () => {
    sideJob = await sheetFor(page, "A tiny knight climbs a frozen mountain to ring the bell at the top");
    await page.click("[data-testid=controls-section] > summary");
    const kind = await page.getAttribute("[data-testid=controls-section]", "data-kind");
    assert(kind === "side", `the section is for "${kind}"`);
    const s = await sheetSummary(page);
    assert(s === "The usual controls", `summary "${s}"`);
    return `job ${sideJob}`;
  });
  if (!sheetOk) throw new Error("no sheet");

  await check("a2. a click on another control while a key is awaited does not bind a mouse button", async () => {
    await page.click("[data-testid=controls-slot-special-0]");
    await page.waitForSelector("[data-testid=controls-slot-special-0][aria-pressed=true]");
    await page.click("[data-testid=controls-tab-gamepad]");
    const tab = await page.getAttribute("[data-testid=controls-tab-gamepad]", "aria-selected");
    await page.click("[data-testid=controls-tab-keyboard]");
    const s = await sheetSummary(page);
    const t = await rowText(page, "special");
    assert(s === "The usual controls", `summary "${s}", Special row "${t}"`);
    assert(tab === "true", "the Controller tab did not open");
    assert(!/LMB/.test(t), `Special row "${t}"`);
    return `Special row "${t.trim()}"`;
  });

  await check("b1. on the sheet a taken key swaps the two actions, says so, and Undo puts it back", async () => {
    const line = await captureOnSheet(page, "special", 0, "KeyE");
    assert(/Special is now E/.test(line) && /Talk and use moved to L/.test(line), `status "${line}"`);
    const s = await sheetSummary(page);
    const issues = await page.locator("[data-testid=controls-issues]").count();
    assert(issues === 0, "issues are listed after a swap");
    // Undo puts back the controls as they were before that one change.
    await page.click("[data-testid=controls-undo]");
    const back = await sheetSummary(page);
    const undone = await rowText(page, "special");
    assert(back === "The usual controls" && /L/.test(undone), `after Undo "${back}", Special row "${undone}"`);
    assert(!(await page.locator("[data-testid=controls-undo]").count()), "Undo is still offered");
    return `"${line}" (summary "${s}"; Undo gives "${back}")`;
  });

  let lines = [];
  await check("a3. Jump to Z and Attack to X by pressing keys; status and summary say so", async () => {
    lines.push(await captureOnSheet(page, "jump", 0, "KeyZ"));
    assert(lines[0] === "Jump is now Z.", `status "${lines[0]}"`);
    lines.push(await captureOnSheet(page, "attack", 0, "KeyX"));
    assert(lines[1] === "Attack is now X and LMB.", `status "${lines[1]}"`);
    const s = await sheetSummary(page);
    assert(s === "WASD, 2 changes", `summary "${s}"`);
    await page.locator("[data-testid=controls-row-attack]").scrollIntoViewIfNeeded();
    await shot(page, "sheet-section");
    return `"${lines.join(" ")}" / summary "${s}"`;
  });

  await check("a4. the section fits a phone (no sideways scroll, tap targets)", async () => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(300);
    const m = await page.evaluate(() => {
      const sec = document.querySelector("[data-testid=controls-section]");
      const small = [...sec.querySelectorAll("button, summary, input")]
        .map((b) => {
          const el = b.tagName === "INPUT" ? b.closest("label") ?? b : b;
          const r = el.getBoundingClientRect();
          return { what: b.getAttribute("data-testid") ?? b.textContent?.trim().slice(0, 20), w: Math.round(r.width), h: Math.round(r.height) };
        })
        .filter((x) => x.w > 0 && (x.w < 44 || x.h < 44));
      return { page: document.documentElement.scrollWidth, view: window.innerWidth, wide: sec.scrollWidth > sec.clientWidth + 1, small };
    });
    await page.locator("[data-testid=controls-row-jump]").scrollIntoViewIfNeeded();
    await shot(page, "sheet-section-phone");
    await page.setViewportSize({ width: 1280, height: 800 });
    assert(m.page <= m.view && !m.wide, `page ${m.page} px wide in a ${m.view} px window`);
    assert(!m.small.length, `small tap targets: ${JSON.stringify(m.small.slice(0, 6))}`);
    return `${m.page} px in ${m.view} px`;
  });

  // The lead saw both on the live sheet: the sticky top bar over the section's heading, and a Reset that looked switched off.
  await check("a5. the heading clears the site's top bar and Reset reads as a button, desktop and phone", async () => {
    const seen = [];
    for (const size of [{ width: 1280, height: 800 }, { width: 390, height: 844 }]) {
      await page.setViewportSize(size);
      await page.waitForTimeout(300);
      const m = await page.evaluate(() => {
        const sec = document.querySelector("[data-testid=controls-section]");
        sec.scrollIntoView();
        const bars = [...document.querySelectorAll("header, [class*=header]")].filter((h) => ["sticky", "fixed"].includes(getComputedStyle(h).position));
        const bar = Math.max(0, ...bars.map((h) => h.getBoundingClientRect().bottom));
        const head = sec.querySelector("summary").getBoundingClientRect();
        const top = document.elementFromPoint(head.left + 12, head.top + head.height / 2);
        const reset = sec.querySelector("[data-testid=controls-reset]");
        const lum = (c) => { const [r, g, b] = c.match(/[\d.]+/g).map(Number); return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255; };
        const cs = getComputedStyle(reset);
        return { bar: Math.round(bar), head: Math.round(head.top), onTop: !!top && sec.contains(top), disabled: reset.disabled, lum: lum(cs.color), border: cs.borderTopWidth, opacity: cs.opacity };
      });
      assert(m.head >= m.bar && m.onTop, `at ${size.width} px the heading sits at ${m.head} px under a bar ending at ${m.bar} px`);
      assert(!m.disabled && m.opacity === "1" && m.lum < 0.45 && m.border !== "0px", `at ${size.width} px Reset looks off: ${JSON.stringify(m)}`);
      await shot(page, `sheet-heading-${size.width}`);
      seen.push(`${size.width} px: heading at ${m.head}, bar ends ${m.bar}`);
    }
    await page.setViewportSize({ width: 1280, height: 800 });
    return seen.join("; ");
  });

  // b. The server refuses a clash it is sent directly.
  await check("b2. the server refuses one key on two actions with a 400 naming both", async () => {
    const created = await api("/api/jobs", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ prompt: "A fox runs through a lantern forest", ...(accessCode ? { accessCode } : {}) }),
    });
    assert(created.status === 201, `create ${created.status}`);
    const id = (created.body.job ?? created.body).id;
    const r = await api(`/api/jobs/${encodeURIComponent(id)}/start`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ answers: { view: "side" }, controls: { keyboard: { jump: ["KeyZ"], attack: ["KeyZ"] } } }),
    });
    const msg = r.body.error ?? r.body.message ?? JSON.stringify(r.body);
    assert(r.status === 400, `status ${r.status}: ${msg}`);
    assert(/Jump/.test(msg) && /Attack/.test(msg), `message "${msg}"`);
    return `400 "${msg}"`;
  });

  // Build the side-view game through the UI.
  let gameId = "";
  const built = await check("a5. Generate builds the game and opens its play page", async () => {
    await generate(page);
    gameId = await untilPlayPage(page);
    return gameId;
  });
  if (!built) throw new Error("no side-view game");
  await publishIfPrivate(page);

  // c. The built game obeys the sheet.
  await check("c1. the built game's spec.controls holds the two bindings", async () => {
    const g = await gameRecord(gameId);
    const b = await bundleOf(g);
    const k = b.spec.controls?.keyboard;
    assert(same(k?.jump, ["KeyZ"]) && same(k?.attack, ["KeyX", "Mouse0"]), `spec.controls ${JSON.stringify(b.spec.controls)}`);
    return JSON.stringify(b.spec.controls);
  });
  await check("c2. in the game Z jumps and Space does not", async () => {
    await enterPlay(page);
    const z = await rise(page, "KeyZ");
    const sp = await rise(page, "Space");
    assert(z > 0.5, `Z rose ${z.toFixed(2)} tiles`);
    assert(sp < 0.1, `Space rose ${sp.toFixed(2)} tiles`);
    return `Z ${z.toFixed(2)} tiles, Space ${sp.toFixed(2)}`;
  });
  await check("c3. hints name the new key (pause list, any jump hint on screen)", async () => {
    const hints = await hintsWith(page, "jump");
    for (const h of hints) assert(/\bZ\b/.test(h) && !/Space/.test(h), `hint "${h}"`);
    await openPause(page);
    const jump = await pauseListKeys(page, "Jump");
    assert(jump && /\bZ\b/.test(jump) && !/Space/.test(jump), `pause list Jump "${jump}"`);
    // The attack row is named after the weapon; find it by its key.
    const xRow = await page.evaluate(() =>
      [...document.querySelectorAll(".gx-pause .gx-controls .gx-ctrl-row")]
        .map((r) => `${r.firstElementChild?.textContent?.trim()}: ${[...r.querySelectorAll(".gx-glyph")].map((g) => g.getAttribute("aria-label") ?? g.textContent ?? "").join(" | ")}`)
        .find((t) => /(^|[\s:|])X($|[\s|])/.test(t.split(": ")[1] ?? "")) ?? null,
    );
    assert(xRow, "no row of the pause list shows X");
    await shot(page, "game-pause-list");
    return `pause list Jump "${jump}", "${xRow}"; ${hints.length ? `hints ${JSON.stringify(hints)}` : "no jump hint on screen"}`;
  });

  // d. Rebind in the pause menu, reload, still there.
  await check("d1. Pause, Controls: change Jump to C", async () => {
    const line = await rebindInMenu(page, "jump", "KeyC");
    assert(/Jump is now C/.test(line), `status "${line}"`);
    const caps = await page.locator('[data-gx-ctl-row="jump"] .gx-ctl-cap').allTextContents();
    assert(same(caps.map((c) => c.trim()), ["C"]), `Jump row caps ${JSON.stringify(caps)}`);
    await shot(page, "game-controls-screen");
    await closePause(page);
    return `"${line}"`;
  });
  await check("d2. after a reload C still jumps and Z does not", async () => {
    await page.reload({ waitUntil: "domcontentloaded" });
    await enterPlay(page);
    const c = await rise(page, "KeyC");
    const z = await rise(page, "KeyZ");
    assert(c > 0.5, `C rose ${c.toFixed(2)} tiles`);
    assert(z < 0.1, `Z rose ${z.toFixed(2)} tiles`);
    const stored = await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith("gx.controls:")));
    return `C ${c.toFixed(2)} tiles, Z ${z.toFixed(2)}; stored ${stored.join(", ")}`;
  });

  // e. Save as this game's controls.
  let savedVersion = 0;
  await check("e1. Save as this game's controls: saved line, next version, game not restarted", async () => {
    const v0 = (await gameRecord(gameId)).version;
    await openPause(page);
    await page.click("[data-gx-controls-open]");
    await page.waitForSelector("[data-gx-ctl]");
    const before = await page.evaluate(() => {
      const host = document.querySelector("[data-gen-player]");
      window.__ctrlBefore = host.__genPlayer;
      return { tick: host.__genPlayer.state.tick, version: document.querySelector("[data-version]")?.getAttribute("data-version") };
    });
    await page.click("[data-gx-ctl-save]");
    await page.waitForSelector("[data-gx-ctl-saved]", { timeout: 60_000 });
    const saved = await page.getAttribute("[data-gx-ctl-saved]", "data-gx-ctl-saved");
    const text = (await page.textContent("[data-gx-ctl-saved]"))?.trim();
    assert(saved === "ok", `saved "${saved}": ${text}`);
    const v1 = (await gameRecord(gameId)).version;
    assert(v1 === v0 + 1, `version ${v0} -> ${v1}`);
    savedVersion = v1;
    await page.waitForTimeout(1000);
    const after = await page.evaluate(() => {
      const host = document.querySelector("[data-gen-player]");
      return { same: host?.__genPlayer === window.__ctrlBefore, tick: host?.__genPlayer?.state?.tick, version: document.querySelector("[data-version]")?.getAttribute("data-version"), menu: !!document.querySelector("[data-gx-ctl]") };
    });
    assert(after.same && after.tick >= before.tick && after.menu, `player replaced or reset: ${JSON.stringify({ before, after })}`);
    const spec = (await bundleOf(await gameRecord(gameId))).spec;
    assert(same(spec.controls?.keyboard?.jump, ["KeyC"]), `saved spec.controls ${JSON.stringify(spec.controls)}`);
    return `"${text}"; version ${v0} -> ${v1}; tick ${before.tick} -> ${after.tick}, same player`;
  });
  await check("e2. saving again without a change makes no new version", async () => {
    await page.click("[data-gx-ctl-save]");
    await page.waitForSelector('[data-gx-ctl-save=""]', { timeout: 60_000 });
    await page.waitForTimeout(1500);
    const v = (await gameRecord(gameId)).version;
    const text = (await page.textContent("[data-gx-ctl-saved]"))?.trim();
    assert(v === savedVersion, `version ${savedVersion} -> ${v}`);
    return `version stays ${v}; line "${text}"`;
  });
  await closePause(page);

  // f. A fresh browser: no localStorage, not the creator.
  await check("f1. a fresh browser gets the saved controls: bundle, key, hint; no creator tools", async () => {
    const other = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
    const p2 = await other.newPage();
    current = p2;
    try {
      const g = await gameRecord(gameId);
      const specPath = new URL(g.specUrl, base).pathname;
      const bundleRes = p2.waitForResponse((r) => new URL(r.url()).pathname === specPath, { timeout: 120_000 });
      await p2.goto(`${base}/g/${encodeURIComponent(gameId)}`, { waitUntil: "domcontentloaded" });
      const bundle = await (await bundleRes).json();
      assert(same(bundle.spec.controls?.keyboard?.jump, ["KeyC"]), `bundle spec.controls ${JSON.stringify(bundle.spec.controls)}`);
      await enterPlay(p2);
      const c = await rise(p2, "KeyC");
      const sp = await rise(p2, "Space");
      assert(c > 0.5, `C rose ${c.toFixed(2)} tiles`);
      assert(sp < 0.1, `Space rose ${sp.toFixed(2)} tiles`);
      const hints = await hintsWith(p2, "jump");
      for (const h of hints) assert(/\bC\b/.test(h), `hint "${h}"`);
      const ctlOpen = await p2.locator("[data-testid=controls-open]").count();
      await openPause(p2);
      const jump = await pauseListKeys(p2, "Jump");
      assert(jump && /\bC\b/.test(jump), `pause list Jump "${jump}"`);
      await shot(p2, "fresh-browser-hint");
      await p2.click("[data-gx-controls-open]");
      await p2.waitForSelector("[data-gx-ctl]");
      const save = await p2.locator("[data-gx-ctl-save]").count();
      const store = await p2.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith("gx.controls:")).length);
      assert(ctlOpen === 0 && save === 0, `creator tools: controls-open ${ctlOpen}, save ${save}`);
      return `version ${g.version}; C ${c.toFixed(2)} tiles, Space ${sp.toFixed(2)}; pause list Jump "${jump}"; overrides stored ${store}`;
    } finally {
      current = page;
      await other.close();
    }
  });

  // g (second half): the open world's Pause, Controls.
  if (!openDone) skip("g2. open world: Pause, Controls shows the Driving rows with their keys", "the open-world job did not start");
  else {
    await check("g2. open world: Pause, Controls shows the Driving rows with their keys", async () => {
      const job = await openDone;
      if (job instanceof Error) throw job;
      openGame = job.gameId;
      const id = openGame;
      // Back to the build's page, as the creator would: it remembers the game's edit token and opens the game.
      await page.goto(`${base}/make/${encodeURIComponent(openJob)}`, { waitUntil: "domcontentloaded" });
      await untilPlayPage(page);
      await enterPlay(page);
      await openPause(page);
      await page.click("[data-gx-controls-open]");
      await page.waitForSelector("[data-gx-ctl]");
      const seen = [];
      for (const [action, caps] of Object.entries(DRIVING)) {
        const row = page.locator(`[data-gx-ctl-group="driving"] [data-gx-ctl-row="${action}"]`);
        assert(await row.count(), `no Driving row ${action}`);
        const t = (await row.textContent()) ?? "";
        for (const c of caps) assert(t.includes(c), `${action} row "${t}" lacks ${c}`);
        seen.push(`${action}: ${caps.join("/")}`);
      }
      await page.locator('[data-gx-ctl-group="driving"]').scrollIntoViewIfNeeded().catch(() => {});
      await shot(page, "game-open-driving");
      return `${id}: ${seen.join(", ")}`;
    });
  }

  // i. A player with a save; the creator saves new controls; the player reloads and still has Continue.
  if (!openGame) skip("i1. open world: a player's save survives the creator saving new controls (Continue, new keys)", "no open-world game");
  else {
    await check("i1. open world: a player's save survives the creator saving new controls (Continue, new keys)", async () => {
      const other = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
      const p3 = await other.newPage();
      try {
        await p3.goto(`${base}/g/${encodeURIComponent(openGame)}`, { waitUntil: "domcontentloaded" });
        await enterPlay(p3);
        // Walk a little so the save holds a state of its own.
        await p3.keyboard.down("KeyD");
        const t = (await playerState(p3)).tick;
        await p3.waitForFunction((t0) => document.querySelector("[data-gen-player]").__genPlayer.state.tick > t0 + 20, t, { timeout: 120_000 });
        await p3.keyboard.up("KeyD");
        // The game saves at safehouses, beds, mission ends and every two minutes of play (about twenty minutes under
        // software WebGL); the flow hands the runtime's save writer the sim's own save event instead of waiting.
        const saved = await p3.evaluate(() => {
          const c = document.querySelector("[data-gen-player]").__genPlayer;
          const events = [{ t: "save", label: "Controls flow" }];
          c.saves.handle(events);
          const s = c.state;
          const p = s.entities.find((e) => e.id === s.player.entity);
          return { tick: s.tick, x: p.x, y: p.y, wrote: events.some((e) => e.t === "toast"), keys: Object.keys(localStorage).filter((k) => k.startsWith("gen:save:")) };
        });
        assert(saved.wrote && saved.keys.length, `no save written: ${JSON.stringify(saved)}`);
        current = page;
        // The creator: Jump from G to N in Pause, Controls, then save for everyone.
        const v0 = (await gameRecord(openGame)).version;
        if (!(await page.locator("[data-gx-ctl]").count())) {
          await openPause(page);
          await page.click("[data-gx-controls-open]");
          await page.waitForSelector("[data-gx-ctl]");
        }
        await page.click('[data-gx-ctl-change="jump"]');
        await page.waitForSelector('[data-gx-ctl-capture="jump"]');
        await page.keyboard.press("KeyN");
        await page.waitForSelector("[data-gx-ctl]:not([data-gx-ctl-capture])");
        const line = (await page.textContent("[data-gx-ctl-status]"))?.trim();
        assert(/Jump is now N/.test(line ?? ""), `status "${line}"`);
        await page.click("[data-gx-ctl-save]");
        await page.waitForSelector('[data-gx-ctl-saved="ok"]', { timeout: 60_000 });
        const g1 = await gameRecord(openGame);
        assert(g1.version === v0 + 1, `version ${v0} -> ${g1.version}`);
        current = p3;
        // The player comes back.
        await p3.reload({ waitUntil: "domcontentloaded" });
        await p3.waitForFunction(() => document.querySelector("[data-gen-player]")?.__genPlayer?.state, null, { timeout: 180_000 });
        const cont = p3.getByRole("button", { name: /Continue/ });
        await cont.first().waitFor({ timeout: 120_000 });
        await cont.first().click();
        await p3.waitForFunction((t0) => {
          const s = document.querySelector("[data-gen-player]")?.__genPlayer?.state;
          return s && s.tick >= t0 && s.mode !== "title";
        }, saved.tick, { timeout: 120_000 });
        const after = await p3.evaluate(() => {
          const c = document.querySelector("[data-gen-player]").__genPlayer;
          const s = c.state;
          const p = s.entities.find((e) => e.id === s.player.entity);
          return { tick: s.tick, x: p.x, y: p.y, jump: c.controls?.resolved().keyboard.jump, version: document.querySelector("[data-version]")?.getAttribute("data-version") };
        });
        assert(Math.abs(after.x - saved.x) < 1 && Math.abs(after.y - saved.y) < 1, `position ${saved.x},${saved.y} -> ${after.x},${after.y}`);
        assert(Number(after.version) === g1.version, `the page plays version ${after.version}, the record is ${g1.version}`);
        assert(Array.isArray(after.jump) && after.jump.includes("KeyN") && !after.jump.includes("KeyG"), `Jump in force ${JSON.stringify(after.jump)}`);
        return `save at tick ${saved.tick}; version ${v0} -> ${g1.version}; Continue loaded tick ${after.tick} at ${after.x.toFixed(1)},${after.y.toFixed(1)}; Jump in force ${JSON.stringify(after.jump)}`;
      } finally {
        current = page;
        await other.close();
      }
    });
  }

  if (errors.length) console.log(`page errors (${errors.length}): ${errors.slice(0, 5).join(" | ")}`);
} catch (err) {
  failed = true;
  console.log(`FAIL flow: ${err instanceof Error ? err.message : String(err)}`);
} finally {
  await browser.close();
  stopServer();
}

console.log(`\n${results.filter((r) => r.ok).length} passed, ${results.filter((r) => !r.ok).length} failed in ${secs()}. Screenshots in ${out}`);
process.exit(failed ? 1 : 0);
