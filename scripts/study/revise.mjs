// Revise a finished study game with the edit prompts of its config, in order, each only after the
// previous one ended, the way its creator would (docs/feedback/streams/e-revise.md).
//
//   NODE_USE_ENV_PROXY=1 scripts/heavy.sh --browser node scripts/study/revise.mjs <run-dir> [--site URL] [--api URL] [--via web|api] [--config FILE]
//   (NODE_USE_ENV_PROXY=1 lets Node's fetch reach a remote site through the workspace proxy)
//
// <run-dir> is a folder make-web.mjs (or make.mjs) wrote: state.json (gameId), secret.json (the edit
// token and, from make-web, the creator's localStorage entries) and config.json (`revisions`:
// 1 to 3 prompts; --config names another config file).
//
//   --via web  (the default) opens the play page in headless Chromium with the creator's
//              localStorage restored exactly as make-web left it, opens "Edit game", types the
//              request into the Revise panel, presses "Make this edit" and waits for the page to say
//              it ended (the banner or the "unchanged" note). Falls back to the API, and says so, if
//              the page shows no Revise panel.
//   --via api  POST /api/games/:id/revise { editToken, prompt } and polls GET /api/jobs/:id.
//
// For each revision it records into <run-dir>/revisions.json: the prompt, how it went in, the job
// id, the outcome (published, refused, unsupported, unchanged, unproven, failed), seconds, cost,
// the "what changed" lines (the job's and, via web, the ones the page showed), the reason and
// suggestions when nothing changed, and the new version. A published version's bundle is saved as
// bundle-v<N>.json and bundle-latest.json (bundle.json stays the first version). Screenshots of the
// panel before and after go to web/rev<i>-*.png.
//
// Resumable: a revision with an outcome is never sent again; one with a job id but no outcome is
// polled to its end, not re-sent. Revisions do not spend the site's games-per-IP slots, but each
// request counts against the game's eight attempts a day.
// The revise POST is never retried (a failure is recorded with its status and body verbatim), and
// the script's own calls go to the API's own address (scripts/study/site.mjs).
// Exit codes: 0 all ended, 1 an error, 2 usage, 4 the site said 429 (this game's attempts for today are
// spent), 5 the site said 503 (the day's budget is spent), 6 the site's security checkpoint.
import { createRequire } from "node:module";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { existsSync } from "node:fs";
import { join, resolve } from "node:path";
import { apiBase, checkpoint, pace } from "./site.mjs";

const args = process.argv.slice(2);
const opt = (name, def) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : def;
};
const dir = args.find((a, i) => !a.startsWith("--") && !(i > 0 && args[i - 1].startsWith("--")));
if (!dir || !existsSync(join(dir, "state.json"))) {
  console.error("usage: revise.mjs <run-dir> [--site URL] [--via web|api] [--config FILE]");
  process.exit(2);
}
const readJson = async (f, def) => (existsSync(f) ? JSON.parse(await readFile(f, "utf8")) : def);
const state = await readJson(join(dir, "state.json"));
const secret = await readJson(join(dir, "secret.json"), {});
const cfg = await readJson(resolve(opt("config", join(dir, "config.json"))), {});
const site = opt("site", state.site ?? process.env.STUDY_SITE ?? "https://gen-engine-ten.vercel.app").replace(/\/$/, "");
let via = opt("via", "web");
// The script's own calls (the revise POST with --via api, every poll, the game record) go to the
// API's own address (--api, STUDY_API, infra/outputs.json for the live site); pages stay on the site.
const api0 = apiBase(site, opt("api"));
const slug = state.slug ?? cfg.slug ?? "game";
const log = (m) => console.log(`[${new Date().toISOString().slice(11, 19)}] ${slug}: ${m}`);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Three by default, the number of edits a game may publish. STUDY_REV_MAX raises it for a game whose earlier
// requests were refused and so used none of its edits (the site itself still holds the limits).
const prompts = (cfg.revisions ?? []).slice(0, Math.max(1, Number(process.env.STUDY_REV_MAX) || 3));
if (!prompts.length) { log("the config has no revisions"); process.exit(0); }
if (state.status !== "done" || !state.gameId) { log(`the game is not done (status ${state.status ?? "none"}): nothing to revise`); process.exit(1); }
if (!secret.editToken) { log("no edit token in secret.json: cannot revise"); process.exit(1); }
const gameId = state.gameId;
const token = secret.editToken;
const recFile = join(dir, "revisions.json");
const rec = await readJson(recFile, { gameId, entries: [] });
const saveRec = () => writeFile(recFile, JSON.stringify(rec, null, 2));
await mkdir(join(dir, "web"), { recursive: true });

// Plain HTTP with the edit token in a header (never in a URL), through the proxy for a remote site.
async function api(method, path, body) {
  for (let attempt = 0; ; attempt++) {
    try {
      const res = await fetch(api0 + path, {
        method,
        headers: { "content-type": "application/json", "x-edit-token": token },
        body: body ? JSON.stringify(body) : undefined,
      });
      const text = await res.text();
      let data;
      try { data = JSON.parse(text); } catch { data = { raw: text.slice(0, 300) }; }
      if (res.status >= 500 && res.status !== 503 && method === "GET" && attempt < 5) { await sleep(3000 * (attempt + 1)); continue; }
      return { status: res.status, data };
    } catch (err) {
      if (method !== "GET" || attempt >= 5) throw err;
      await sleep(3000 * (attempt + 1));
    }
  }
}
const errText = (data) => (typeof data?.error === "string" ? data.error : data?.error?.message ?? data?.message ?? JSON.stringify(data).slice(0, 300));
const ended = (j) => j && (j.status === "done" || j.status === "failed" || !!j.revision?.outcome);

async function pollJob(jobId, onTick) {
  let last = "";
  for (;;) {
    const r = await api("GET", `/api/jobs/${jobId}`);
    const j = r.data?.job;
    if (j) {
      const sig = `${j.status}|${j.pct}`;
      if (sig !== last) { last = sig; log(`  ${j.status} ${j.pct}%`); }
      if (onTick) await onTick(j);
      if (ended(j)) return j;
    } else if (r.status === 404) return null;
    await sleep(2000);
  }
}

// Fill an entry from the ended job, then the game record and the new bundle.
async function settle(e, j) {
  e.finishedAt ??= Date.now();
  e.seconds = Math.round((e.finishedAt - e.startedAt) / 100) / 10;
  if (!j) { e.outcome = "failed"; e.error = "the revision job is gone (404)"; return; }
  const r = j.revision ?? {};
  e.outcome = r.outcome ?? (j.status === "done" ? "published" : "failed");
  e.cost = j.cost?.usd ?? null;
  e.changes = r.changes ?? j.changes ?? [];
  if (r.suggestions?.length) e.suggestions = r.suggestions;
  if (j.error) e.error = j.error;
  if (r.version) e.version = r.version;
  const g = await api("GET", `/api/games/${gameId}`);
  const game = g.data?.game;
  if (game) {
    e.gameVersion = game.version;
    e.published = game.published ?? null;
    if (game.revisions) rec.revisions = { used: game.revisions.used, limit: game.revisions.limit };
    if (e.outcome === "published" && game.specUrl) {
      const v = e.version ?? game.version;
      const b = await fetch(new URL(game.specUrl, site).href);
      if (b.ok) {
        const buf = Buffer.from(await b.arrayBuffer());
        await writeFile(join(dir, `bundle-v${v}.json`), buf);
        await writeFile(join(dir, "bundle-latest.json"), buf);
        e.bundle = `bundle-v${v}.json`;
      } else e.bundleError = `HTTP ${b.status}`;
    }
  }
}

// ---------------------------------------------------------------- the web way
let browser = null;
let page = null;
async function openPage() {
  if (page) return page;
  const require = createRequire(import.meta.url);
  const { chromium } = require("playwright");
  const remote = site.startsWith("https://");
  const proxy = remote ? process.env.HTTPS_PROXY || process.env.https_proxy : undefined;
  browser = await chromium.launch({
    args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
    ...(proxy ? { proxy: { server: proxy } } : {}),
  });
  const probe = await browser.newContext();
  const ua = await probe.newPage().then((p) => p.evaluate(() => navigator.userAgent));
  await probe.close();
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, userAgent: `${ua} gen-study-harness` });
  // The creator's entries, merged into whatever the page already holds, before any page script runs.
  const entries = secret.localStorage ?? { "gen.games.v1": { [gameId]: token } };
  await ctx.addInitScript((entries) => {
    try {
      for (const [k, v] of Object.entries(entries)) {
        let cur = {};
        try { cur = JSON.parse(localStorage.getItem(k) || "{}"); } catch { /* replace */ }
        localStorage.setItem(k, JSON.stringify({ ...cur, ...v }));
      }
    } catch { /* storage blocked: the page will show no creator area */ }
  }, entries);
  page = await ctx.newPage();
  const webLog = (o) => writeFile(join(dir, "web/log.jsonl"), JSON.stringify({ t: Date.now(), step: "revise", ...o }) + "\n", { flag: "a" });
  page.on("pageerror", (e) => webLog({ kind: "pageerror", text: e.message }));
  page.on("console", (m) => m.type() === "error" && webLog({ kind: "console", text: m.text().slice(0, 500) }));
  page.on("requestfailed", (r) => webLog({ kind: "requestfailed", url: r.url().slice(0, 200), error: r.failure()?.errorText }));
  return page;
}
const shot = (name) => page.screenshot({ path: join(dir, "web", `${name}.png`) }).catch(() => {});

let loads = 0;
async function openDrawer(i) {
  // Paced like a person: a few seconds between two page loads, never a reload loop.
  if (loads++) await pace();
  await checkpoint(page, await page.goto(`${site}/g/${gameId}`, { waitUntil: "domcontentloaded", timeout: 60_000 }));
  const btn = page.locator('[data-testid="creator-button"]');
  const ok = await btn.waitFor({ timeout: 60_000 }).then(() => true, () => false);
  if (!ok) return false;
  // Let the revisions load (the button's label says how many edits are left once they have).
  await page.waitForFunction(() => /left|working|used/i.test(document.querySelector('[data-testid="creator-button"]')?.getAttribute("aria-label") ?? ""), null, { timeout: 20_000 }).catch(() => {});
  await btn.click();
  await page.locator('[data-testid="creator-drawer"][open]').waitFor({ timeout: 10_000 });
  await page.waitForTimeout(300);
  await shot(`rev${i + 1}-before`);
  return true;
}

async function reviseWeb(e, i) {
  await openPage();
  if (!(await openDrawer(i))) return false;
  const drawer = page.locator('[data-testid="creator-drawer"]');
  e.countBefore = (await drawer.locator('[data-testid="revise-count"]').innerText().catch(() => "")).trim();
  if (!e.jobId) {
    const box = drawer.locator("textarea");
    if (!(await box.count())) {
      e.outcome = "failed";
      e.error = `the Revise panel offers no request box (${e.countBefore})`;
      return true;
    }
    await box.fill(e.prompt);
    const resP = page.waitForResponse((r) => r.request().method() === "POST" && /\/api\/games\/[^/]+\/revise$/.test(r.url()), { timeout: 60_000 });
    e.startedAt = Date.now();
    await drawer.locator('[data-testid="revise-submit"]').click();
    const res = await resP;
    e.httpStatus = res.status();
    let data = {};
    const raw = await res.text().catch(() => "");
    try { data = JSON.parse(raw); } catch { data = { raw: raw.slice(0, 500) }; }
    if (!res.ok()) return httpRefusal(e, res.status(), data, (await drawer.locator('[data-testid="revise-error"]').innerText().catch(() => "")).trim());
    e.jobId = data.job?.id;
    await saveRec();
    await page.waitForTimeout(800);
    await shot(`rev${i + 1}-running`);
  }
  // The page polls the job itself; poll alongside to know when to look, then wait for the page to say so.
  const j = await pollJob(e.jobId);
  e.finishedAt = Date.now();
  const said = await page
    .locator('[data-testid="revise-banner"], [data-testid="revise-failed"]')
    .first()
    .waitFor({ timeout: 30_000 })
    .then(() => true, () => false);
  e.pageSaidDone = said;
  if (said) {
    const banner = page.locator('[data-testid="revise-banner"]');
    if (await banner.count()) {
      e.pageOutcome = await banner.getAttribute("data-outcome");
      e.changesShown = await banner.locator("li").allInnerTexts();
      e.pageText = (await banner.innerText()).trim().slice(0, 600);
    }
    const failed = drawer.locator('[data-testid="revise-failed"]');
    if (await failed.count()) e.pageText = (await failed.innerText()).trim().slice(0, 600);
  }
  await shot(`rev${i + 1}-after`);
  await settle(e, j);
  // The history the creator sees once the page has the new version.
  if (e.outcome === "published") {
    if (await openDrawer(i).catch(() => false)) {
      e.historyShown = await page.locator('[data-testid="revise-history"] > li').first().innerText().catch(() => null);
      e.countAfter = (await page.locator('[data-testid="revise-count"]').innerText().catch(() => "")).trim();
      await shot(`rev${i + 1}-history`);
    }
  }
  return true;
}

// ---------------------------------------------------------------- the API way
async function reviseApi(e) {
  if (!e.jobId) {
    e.startedAt = Date.now();
    const r = await api("POST", `/api/games/${gameId}/revise`, { editToken: token, prompt: e.prompt });
    e.httpStatus = r.status;
    if (r.status === 409 && r.data?.code === "revision_running") {
      const g = await api("GET", `/api/games/${gameId}`);
      e.jobId = g.data?.game?.revisions?.activeJobId;
      e.note = "a revision was already running; waited for it";
    } else if (r.status !== 200 && r.status !== 201) return httpRefusal(e, r.status, r.data);
    else e.jobId = r.data.job.id;
    await saveRec();
  }
  const j = await pollJob(e.jobId);
  e.finishedAt = Date.now();
  await settle(e, j);
  return true;
}

// A request the site turned down before any job: 429 and 503 stop the run without an outcome, so a
// later run sends it again; anything else is recorded as the outcome.
function httpRefusal(e, status, data, shown) {
  e.httpError = errText(data);
  // Verbatim, for the first writes on records made before a deploy.
  e.httpBody = data;
  if (shown) e.pageText = shown;
  if (status === 429 || status === 503) {
    delete e.startedAt;
    throw Object.assign(new Error(`HTTP ${status}: ${e.httpError}`), { exit: status === 429 ? 4 : 5 });
  }
  e.httpCode = data?.code;
  // 422 is the content check's refusal; 409 revision_limit means every edit is used.
  e.outcome = status === 422 ? "refused" : data?.code === "revision_limit" ? "limit" : "failed";
  e.finishedAt = Date.now();
  e.seconds = 0;
  return true;
}

// ---------------------------------------------------------------- run
let code = 0;
try {
  for (let i = 0; i < prompts.length; i++) {
    const e = (rec.entries[i] ??= { i: i + 1, prompt: prompts[i] });
    if (e.prompt !== prompts[i]) { log(`revision ${i + 1} in revisions.json has another prompt than the config; keeping the record`); }
    if (e.outcome) { log(`revision ${i + 1}: already ${e.outcome}`); continue; }
    log(`revision ${i + 1}${e.jobId ? " (resuming)" : ""} via ${via}: "${e.prompt}"`);
    e.via = via;
    let done = via === "web" ? await reviseWeb(e, i) : await reviseApi(e);
    if (!done) {
      log("the play page shows no Revise panel: using the API instead");
      via = "api";
      e.via = "api (no Revise panel on the page)";
      done = await reviseApi(e);
    }
    await saveRec();
    log(`revision ${i + 1}: ${e.outcome}${e.version ? ` v${e.version}` : ""} in ${e.seconds} s, $${(e.cost ?? 0).toFixed(4)}${e.changes?.length ? `\n    - ${e.changes.join("\n    - ")}` : ""}${e.httpError ? ` (${e.httpError})` : ""}`);
    if (e.outcome === "limit") break;
  }
} catch (err) {
  await saveRec();
  log(String(err.message ?? err));
  code = err.exit ?? 1;
}
if (page) {
  // Leave the page as a closing tab does, so telemetry batches are sent.
  await page.goto("about:blank").catch(() => {});
  await page.waitForTimeout(1000);
}
if (browser) await browser.close();
process.exit(code);
