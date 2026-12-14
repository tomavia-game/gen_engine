// Acceptance flow for revising a game (docs/feedback/streams/e-revise.md, "Acceptance"), in
// headless Chromium: make a game through the UI, open its play page, see what the panel says
// before sending, ask for an edit the engine cannot make and one that cannot be proved (neither
// uses an edit: only a published edit does, the rule of 2026-12-14), then three published edits
// (each time: the banner, the tab title, the new version loading), see the fourth refused, see the
// history of published edits only, and check that a fresh browser (no localStorage) gets no creator
// area. Last, on a second game, a request refused after the rewrite and the playtest uses no edit.
//
// Usage (from the repo root; Playwright resolves from the machine's global NODE_PATH):
//   scripts/heavy.sh --browser node apps/web/scripts/revise-flow.mjs --serve fake
//   scripts/heavy.sh --browser node apps/web/scripts/revise-flow.mjs --serve mock
//   node apps/web/scripts/revise-flow.mjs --base http://localhost:3000     # a server already running
// Flags:
//   --serve fake|mock|none   start `next dev` itself: fake = the real API in process with the
//                            fixture pipeline (PIPELINE=fake), mock = lib/mockApi.ts; none (default)
//                            uses the server at --base
//   --port N                 port for --serve (default 3100)
//   --base URL               the site (default http://localhost:<port>)
//   --out DIR                screenshots (default apps/web/scripts/out/revise-flow, git-ignored)
//   --make-timeout MS        making the game (default 900000)
//   --edit-timeout MS        each revision (default 300000)
//   --step-ms MS             FAKE_PIPELINE_STEP_MS for --serve fake (default 400)
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import { mkdir } from "node:fs/promises";
import { mkdtempSync } from "node:fs";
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
const port = Number(arg("port", "3100"));
const base = arg("base", `http://localhost:${port}`).replace(/\/+$/, "");
const out = resolve(arg("out", join(here, "out", "revise-flow")));
const makeTimeout = Number(arg("make-timeout", "900000"));
const editTimeout = Number(arg("edit-timeout", "300000"));
const stepMs = arg("step-ms", "400");

const results = [];
/** The page a failed step screenshots. */
let current;
let failed = false;
function pass(step, detail = "") {
  results.push({ step, ok: true, detail });
  console.log(`PASS ${step}${detail ? ` (${detail})` : ""}`);
}
function fail(step, detail) {
  results.push({ step, ok: false, detail });
  failed = true;
  console.log(`FAIL ${step}: ${detail}`);
}
async function check(step, fn) {
  try {
    const detail = await fn();
    pass(step, typeof detail === "string" ? detail : "");
    return true;
  } catch (err) {
    fail(step, err instanceof Error ? err.message.split("\n")[0] : String(err));
    if (current) {
      const f = join(out, `fail-${results.length}.png`);
      await current.screenshot({ path: f }).catch(() => {});
      const said = await current.locator("[role=alert], [role=status]").allTextContents().catch(() => []);
      console.log(`  screenshot ${f}; on the page: ${JSON.stringify(said).slice(0, 400)}`);
    }
    return false;
  }
}
const assert = (cond, msg) => {
  if (!cond) throw new Error(msg);
};

/* ------------------------------------------------------------ the server */

let server;
async function startServer() {
  if (serve === "none") return;
  const env = { ...process.env, PORT: String(port) };
  if (serve === "mock") env.NEXT_PUBLIC_MOCK_API = "1";
  else {
    env.PIPELINE = "fake";
    // Its own empty data folder: the local server keeps games and the per-address daily counts between runs, and a
    // few runs in one day would otherwise reach "You have made 8 games today".
    env.DATA_DIR = mkdtempSync(join(tmpdir(), "revise-flow-"));
    env.FAKE_PIPELINE_STEP_MS = stepMs;
    delete env.NEXT_PUBLIC_MOCK_API;
  }
  server = spawn("pnpm", ["exec", "next", "dev", "-p", String(port)], { cwd: webDir, env, stdio: ["ignore", "pipe", "pipe"], detached: true });
  const log = [];
  server.stdout.on("data", (d) => log.push(String(d)));
  server.stderr.on("data", (d) => log.push(String(d)));
  const t0 = Date.now();
  while (Date.now() - t0 < 180_000) {
    try {
      const res = await fetch(`${base}/api/health`);
      if (res.ok) {
        console.log(`server up (${serve}) in ${Math.round((Date.now() - t0) / 1000)} s: ${JSON.stringify(await res.json())}`);
        // A cold dev server compiles each page on its first request and tells an open page to reload while it
        // does: ask for the pages the flow uses once, before the browser opens, so the page it types into stays put.
        for (const path of ["/", "/make/warm", "/g/warm", "/gallery"]) await fetch(`${base}${path}`).then((r) => r.text()).catch(() => {});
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

/* ------------------------------------------------------------------ flow */

await mkdir(out, { recursive: true });
await startServer();
const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const shot = async (page, name) => {
  const f = join(out, `${name}.png`);
  await page.screenshot({ path: f });
  return f;
};

try {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  await ctx.grantPermissions(["notifications"], { origin: base });
  // Count notifications the page sends (headless Chromium shows none).
  await ctx.addInitScript(() => {
    const Real = window.Notification;
    if (!Real) return;
    window.__notes = [];
    const Fake = function (title, opts) {
      window.__notes.push({ title, body: opts?.body ?? "" });
      return { close() {}, set onclick(_f) {} };
    };
    Fake.requestPermission = () => Promise.resolve("granted");
    Object.defineProperty(Fake, "permission", { get: () => "granted" });
    window.Notification = Fake;
  });
  const page = await ctx.newPage();
  current = page;
  const errors = [];
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  page.on("pageerror", (e) => errors.push(e.message));

  // 1. Make a game through the UI.
  /** Makes a game through the UI on `p` and returns its id once its play page is open. */
  async function makeGameThroughUI(p, idea) {
    await p.goto(`${base}/`, { waitUntil: "domcontentloaded" });
    // A cold dev server compiles the page on first load: wait until it is interactive before typing.
    await p.waitForLoadState("networkidle", { timeout: 120_000 }).catch(() => {});
    // A cold dev server can hydrate after the first fill and clear it: type until the text sticks and the button is ready.
    const submit = p.locator("form button[type=submit]").first();
    for (let tries = 0; ; tries++) {
      await p.fill("#prompt", idea);
      await p.waitForTimeout(1000);
      if ((await p.inputValue("#prompt")) === idea && (await submit.isEnabled())) break;
      assert(tries < 60, "the idea box never kept its text");
    }
    await submit.click();
    await p.waitForURL(/\/make\//, { timeout: 60_000 });
    await p.getByRole("button", { name: /Surprise me/ }).click({ timeout: 120_000 });
    // With "Show me the plan first" (the default) the plan comes first; then the build.
    const deadline = Date.now() + makeTimeout;
    while (!/\/g\//.test(p.url())) {
      assert(Date.now() < deadline, "the game was not ready in time");
      const build = p.getByRole("button", { name: /Build this game/ });
      if (await build.isVisible().catch(() => false)) await build.click().catch(() => {});
      const play = p.getByRole("link", { name: /Play now/ }).or(p.getByRole("button", { name: /Play now/ }));
      if (await play.first().isVisible().catch(() => false)) await play.first().click().catch(() => {});
      const failedText = await p.getByText(/The build stopped/).isVisible().catch(() => false);
      assert(!failedText, "the build failed");
      await p.waitForTimeout(1000);
    }
    return decodeURIComponent(new URL(p.url()).pathname.split("/")[2]);
  }
  let gameId = "";
  const made = await check("make a game through the UI", async () => {
    const t0 = Date.now();
    gameId = await makeGameThroughUI(page, "A tiny knight climbs a frozen mountain to ring the bell at the top");
    return `${gameId} in ${Math.round((Date.now() - t0) / 1000)} s`;
  });
  if (!made) throw new Error("no game to revise");

  // 2. The play page: publish (until stream F publishes automatically), the creator button.
  await page.waitForSelector("[data-testid=creator-button]", { timeout: 60_000 });
  const publish = page.getByRole("button", { name: /^Publish$/ });
  if (await publish.isVisible().catch(() => false)) {
    await publish.click();
    await page.getByRole("button", { name: /Publish it/ }).click();
    await page.waitForSelector("text=Published.", { timeout: 30_000 }).catch(() => {});
  }
  const version0 = Number(await page.getAttribute("[data-version]", "data-version"));
  const baseTitle = await page.title();
  await check("creator button shows the count", async () => {
    const t = await page.textContent("[data-testid=creator-button]");
    assert(/3 left/.test(t ?? ""), `button says "${t}"`);
    return (t ?? "").trim();
  });

  // 3. Two requests that publish nothing: one turned away by the engine, one that cannot be proved; neither uses an edit.
  const notMade = [
    { text: "Make it an impossible online racing game", outcome: "unsupported", line: "That edit was not counted: we could not do that kind of change.", countBefore: "3 of 3 edits left", countAfter: "3 of 3 edits left" },
    { text: "An unproven change to the caves", outcome: "unproven", line: "That edit was not counted: our playtest could not finish the edited game.", countBefore: "3 of 3 edits left", countAfter: "3 of 3 edits left" },
  ];
  for (const [k, r] of notMade.entries()) {
    await check(`${r.outcome} request: said before sending, then whether it used an edit`, async () => {
      await page.click("[data-testid=creator-button]");
      await page.waitForSelector("[data-testid=creator-drawer][open]");
      const count = await page.textContent("[data-testid=revise-count]");
      assert(count === r.countBefore, `count says "${count}"`);
      const uses = await page.textContent("[data-testid=revise-uses]");
      assert(uses === "If this edit is published it uses one of your 3 edits.", `before sending: "${uses}"`);
      const fresh = (await page.textContent("[data-testid=revise-fresh]")) ?? "";
      assert(fresh.length > 0, "no line about players' progress");
      if (k === 0) await shot(page, "before-sending");
      await page.keyboard.type(r.text);
      await page.click("[data-testid=revise-submit]");
      const banner = page.locator("[data-testid=revise-banner]");
      await banner.waitFor({ timeout: editTimeout });
      const outcome = await banner.getAttribute("data-outcome");
      const said = (await page.textContent("[data-testid=revise-count-line]").catch(() => "")) ?? "";
      const bannerText = (await banner.textContent()) ?? "";
      assert(outcome !== "published", `outcome ${outcome}`);
      assert(said.endsWith(r.line), `panel says "${said}"`);
      assert(bannerText.includes(r.line), `banner says "${bannerText}"`);
      assert((bannerText.match(/Your game is unchanged/g) ?? []).length === 1, `banner says "${bannerText}"`);
      await page.waitForFunction((c) => document.querySelector("[data-testid=revise-count]")?.textContent === c, r.countAfter, { timeout: 30_000 });
      await shot(page, `${r.outcome}-ended`);
      // The drawer is a modal dialog: close it before the banner behind it can be used.
      await page.keyboard.press("Escape");
      await page.waitForSelector("[data-testid=creator-drawer]:not([open])", { state: "attached" });
      await banner.getByRole("button", { name: /^Close$/ }).click();
      await banner.waitFor({ state: "detached", timeout: 10_000 });
      return `"${said}"; count ${r.countBefore} -> ${r.countAfter}; players' line "${fresh}"`;
    });
  }

  // 4. Controls saved by the creator survive a revision (code-review-1 finding 1). Saved
  // through the API as stream D's route takes them; this publishes a version of its own.
  const CONTROLS = { keyboard: { jump: ["KeyZ"] } };
  await check("save the game's controls through the API", async () => {
    const res = await page.evaluate(async ({ id, controls }) => {
      const token = JSON.parse(localStorage.getItem("gen.games.v1") ?? "{}")[id];
      const r = await fetch(`/api/games/${encodeURIComponent(id)}/controls`, {
        method: "POST",
        headers: { "content-type": "application/json", "x-edit-token": token },
        body: JSON.stringify({ editToken: token, controls }),
      });
      return { status: r.status, body: await r.json() };
    }, { id: gameId, controls: CONTROLS });
    assert(res.status === 200, `status ${res.status}: ${JSON.stringify(res.body).slice(0, 200)}`);
    return `the game is now version ${res.body.game?.version}`;
  });
  const bundleControls = () =>
    page.evaluate(async (id) => {
      const g = (await (await fetch(`/api/games/${encodeURIComponent(id)}`)).json()).game;
      const b = await (await fetch(g.specUrl)).json();
      return { version: g.version, controls: b.spec?.controls ?? null };
    }, gameId);

  // 5. Three published edits.
  const requests = ["Make the last boss easier", "Rename the shopkeeper to Maro", "Give the hero a red cloak"];
  let version = version0;
  for (let i = 0; i < requests.length; i++) {
    const n = i + 1;
    await check(`edit ${n}: ask in the drawer`, async () => {
      await page.click("[data-testid=creator-button]");
      await page.waitForSelector("[data-testid=creator-drawer][open]");
      const count = await page.textContent("[data-testid=revise-count]");
      assert(count === `${3 - i} of 3 edits left`, `count says "${count}"`);
      const focused = await page.evaluate(() => document.activeElement?.tagName);
      assert(focused === "TEXTAREA", `focus is on ${focused}`);
      await page.keyboard.type(requests[i]);
      const box = page.getByLabel("Tell me when it is done");
      if (i === 0 && !(await box.isChecked())) await box.check();
      await shot(page, `edit${n}-request`);
      await page.click("[data-testid=revise-submit]");
      // A fast fixture pipeline can finish before the first poll shows the stages.
      await page.waitForSelector("[data-testid=revise-running], [data-testid=revise-banner]", { timeout: 30_000 });
      const sawRunning = await page.locator("[data-testid=revise-running]").isVisible().catch(() => false);
      if (sawRunning) await shot(page, `edit${n}-running`);
      // Close the drawer and keep playing meanwhile.
      await page.keyboard.press("Escape");
      await page.waitForSelector("[data-testid=creator-drawer]:not([open])", { state: "attached" });
      // Focus goes back to the page or to the game itself (a remounted player takes it), never stays in the drawer.
      const after = await page.evaluate(() => !document.querySelector("[data-testid=creator-drawer]")?.contains(document.activeElement));
      assert(after, "focus stayed in the drawer after closing");
      return `count was "${count}"${sawRunning ? ", stages shown while running" : ", ended before the first poll"}`;
    });
    await check(`edit ${n}: done notice, title and the new version`, async () => {
      const banner = page.locator("[data-testid=revise-banner][data-outcome=published]");
      await banner.waitFor({ timeout: editTimeout });
      const text = (await banner.textContent()) ?? "";
      assert(text.includes("Your edit is done."), `banner says "${text}"`);
      const title = await page.title();
      assert(title.startsWith("Edit done · "), `title is "${title}"`);
      await shot(page, `edit${n}-done`);
      await page.click("[data-testid=play-new-version]");
      await page.waitForFunction((v) => Number(document.querySelector("[data-version]")?.getAttribute("data-version")) > v, version, { timeout: 60_000 });
      const v = Number(await page.getAttribute("[data-version]", "data-version"));
      const restored = await page.title();
      assert(!restored.startsWith("Edit done"), `title still "${restored}"`);
      await page.waitForTimeout(1500);
      await shot(page, `edit${n}-new-version`);
      const detail = `version ${version} -> ${v}; title "${title}" -> "${restored}"`;
      version = v;
      return detail;
    });
    if (i === 0) {
      await check("the saved controls are still in the revised version", async () => {
        const got = await bundleControls();
        assert(JSON.stringify(got.controls) === JSON.stringify(CONTROLS), `version ${got.version} has controls ${JSON.stringify(got.controls)}`);
        return `version ${got.version}: ${JSON.stringify(got.controls)}`;
      });
    }
  }
  await check("a notification was sent for the first published edit (asked for, drawer closed)", async () => {
    const notes = await page.evaluate(() => window.__notes ?? []);
    assert(notes.length >= 1, "no notification");
    return `${notes.length}: ${notes[0].title}`;
  });

  // 6. The fourth: the panel says none are left, the server refuses plainly.
  await check("fourth edit refused plainly", async () => {
    await page.click("[data-testid=creator-button]");
    await page.waitForSelector("[data-testid=creator-drawer][open]");
    const count = await page.textContent("[data-testid=revise-count]");
    assert(count === "You have used all 3 edits for this game.", `count says "${count}"`);
    assert((await page.locator("[data-testid=revise-submit]").count()) === 0, "the request box is still offered");
    const tag = await page.textContent("[data-testid=creator-button]");
    assert(/none left/.test(tag ?? ""), `button says "${tag}"`);
    const res = await page.evaluate(async (id) => {
      const token = JSON.parse(localStorage.getItem("gen.games.v1") ?? "{}")[id];
      const r = await fetch(`/api/games/${encodeURIComponent(id)}/revise`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ editToken: token, prompt: "One more change please" }),
      });
      return { status: r.status, body: await r.json() };
    }, gameId);
    assert(res.status === 409, `status ${res.status}`);
    assert(/used all 3 edits/.test(res.body.error ?? ""), `message "${res.body.error}"`);
    await shot(page, "fourth-refused");
    return `${count} / server ${res.status}: ${res.body.error}`;
  });

  // 7. The history: the published edits only; the requests that published nothing are not there.
  await check("history lists the three published edits, newest first", async () => {
    const items = page.locator("[data-testid=revise-history] > li");
    const n = await items.count();
    assert(n === 3, `${n} entries`);
    const first = (await items.nth(0).textContent()) ?? "";
    assert(first.includes("Edit 3") && first.includes(requests[2]), `first entry "${first}"`);
    const outcomes = await page.locator("[data-testid=revise-history-outcome]").evaluateAll((els) => els.map((e) => e.getAttribute("data-outcome")));
    assert(JSON.stringify(outcomes) === JSON.stringify(["published", "published", "published"]), `outcomes ${JSON.stringify(outcomes)}`);
    const last = (await items.nth(2).textContent()) ?? "";
    assert(last.includes("Edit 1") && last.includes(requests[0]), `last entry "${last}"`);
    const all = (await page.textContent("[data-testid=revise-history]")) ?? "";
    for (const r of notMade) assert(!all.includes(r.text), `"${r.text}" is listed`);
    await page.locator("[data-testid=revise-history]").scrollIntoViewIfNeeded();
    await shot(page, "history");
    return `${n} entries: ${outcomes.join(", ")}`;
  });
  await page.keyboard.press("Escape");

  // 8. A reload keeps the count (from the server, with the token).
  await check("reload: the creator still sees the count", async () => {
    await page.reload();
    await page.waitForSelector("[data-testid=creator-button]");
    await page.waitForFunction(() => /none left/.test(document.querySelector("[data-testid=creator-button]")?.textContent ?? ""), null, { timeout: 30_000 });
    return `title "${await page.title()}"`;
  });

  // 9. Someone else: no creator button, no drawer, no request for revisions.
  await check("a fresh browser sees no creator area", async () => {
    const other = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const p2 = await other.newPage();
    const tokenRequests = [];
    p2.on("request", (r) => {
      if (r.headers()["x-edit-token"] || /\/revise$/.test(r.url())) tokenRequests.push(r.url());
    });
    await p2.goto(`${base}/g/${encodeURIComponent(gameId)}`, { waitUntil: "domcontentloaded" });
    await p2.waitForSelector("[data-version]", { timeout: 60_000 });
    await p2.waitForTimeout(3000);
    const buttons = await p2.locator("[data-testid=creator-button]").count();
    const drawers = await p2.locator("[data-testid=creator-drawer]").count();
    const v = await p2.getAttribute("[data-version]", "data-version");
    await shot(p2, "fresh-browser");
    await other.close();
    assert(buttons === 0 && drawers === 0, `${buttons} buttons, ${drawers} drawers`);
    assert(tokenRequests.length === 0, `requests with the token: ${tokenRequests.join(", ")}`);
    return `version ${v} for players; base title "${baseTitle}"`;
  });

  // 10. A request refused by the whole-game content check after the rewrite and the playtest ran ("latelimit", the
  // fixture pipeline's and the mock's hook) uses no edit (only a published edit does), says so, and is not listed.
  await check("a refusal after the rewrite and the playtest uses no edit", async () => {
    const p3 = await ctx.newPage();
    current = p3;
    try {
      const id = await makeGameThroughUI(p3, "A small crab guards a tide pool from greedy gulls");
      await p3.waitForSelector("[data-testid=creator-button]", { timeout: 60_000 });
      await p3.click("[data-testid=creator-button]");
      await p3.waitForSelector("[data-testid=creator-drawer][open]");
      const before = await p3.textContent("[data-testid=revise-count]");
      assert(before === "3 of 3 edits left", `count says "${before}"`);
      await p3.keyboard.type("A latelimit change to the gulls");
      await p3.click("[data-testid=revise-submit]");
      const banner = p3.locator("[data-testid=revise-banner]");
      await banner.waitFor({ timeout: editTimeout });
      const outcome = await banner.getAttribute("data-outcome");
      assert(outcome !== "published", `outcome ${outcome}`);
      const said = (await p3.textContent("[data-testid=revise-count-line]").catch(() => "")) ?? "";
      assert(said.endsWith("That edit was not counted: it was turned away by the content rules."), `panel says "${said}"`);
      await p3.waitForTimeout(1500);
      const after = await p3.textContent("[data-testid=revise-count]");
      assert(after === "3 of 3 edits left", `count says "${after}"`);
      const listed = await p3.locator("[data-testid=revise-history-outcome]").evaluateAll((els) => els.map((e) => e.getAttribute("data-outcome")));
      assert(listed.length === 0, `history ${JSON.stringify(listed)}`);
      await shot(p3, "late-refusal");
      return `${id}: "${said}"; still 3 of 3 left; history empty`;
    } finally {
      await p3.close();
      current = page;
    }
  });

  if (errors.length) console.log(`page errors (${errors.length}): ${errors.slice(0, 5).join(" | ")}`);
} catch (err) {
  fail("flow", err instanceof Error ? err.message : String(err));
} finally {
  await browser.close();
  stopServer();
}

console.log(`\n${results.filter((r) => r.ok).length} passed, ${results.filter((r) => !r.ok).length} failed. Screenshots in ${out}`);
process.exit(failed ? 1 : 0);
