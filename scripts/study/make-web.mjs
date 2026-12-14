// Make one game the way a person does: through the site's own pages in a headless browser.
// The home page's form, the design sheet, the plan review, the progress screen (which renders
// the draft and uploads the screenshots the build's visual check needs), then the play link.
//
//   scripts/heavy.sh --browser node scripts/study/make-web.mjs <config.json> [--out DIR] [--site URL] [--budget 25]
//
// The config is make.mjs's: { slug, prompt, answers?, mature?, notes?, review?, changes?, model? }.
// Unlike the API script, `review` follows the page's default (on) unless the config says false.
// Writes into DIR (default study-runs/<slug>): the same files as make.mjs (state.json, intake.json,
// plan-N.json, timeline.jsonl, job.json, game.json, bundle.json, assets.json, the title card,
// secret.json with the edit token: never commit it) plus web/NN-<step>.png, a screenshot of every
// page of the flow, and web/log.jsonl (console errors, failed requests, whether the screenshots
// for the visual check were uploaded in time).
//
// One POST /api/jobs spends one of the site's eight games per IP per day. The script refuses to
// run when DIR/state.json already has a job: finish that one with `make.mjs --resume`.
// The browser says what it is: the user agent ends with "gen-study-harness" (and the automation
// header of the telemetry stream is sent by play-live.mjs once that exists).
import { createRequire } from "node:module";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { join } from "node:path";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const args = process.argv.slice(2);
const opt = (name, def) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : def;
};
const cfgFile = args.find((a) => a.endsWith(".json"));
if (!cfgFile) {
  console.error("usage: make-web.mjs <config.json> [--out DIR] [--site URL] [--budget minutes]");
  process.exit(2);
}
const cfg = JSON.parse(await readFile(cfgFile, "utf8"));
const site = opt("site", process.env.STUDY_SITE ?? "https://gen-engine-ten.vercel.app").replace(/\/$/, "");
const out = opt("out", join("study-runs", cfg.slug));
const budgetMs = Number(opt("budget", "25")) * 60_000;
const accessCode = process.env.STUDY_ACCESS_CODE ?? "TOMAVIAFRIENDS";
const stateFile = join(out, "state.json");
if (existsSync(stateFile) && JSON.parse(await readFile(stateFile, "utf8")).jobId) {
  console.error(`${stateFile} already has a job: finish it with make.mjs --resume (a second run would spend another daily slot)`);
  process.exit(2);
}
await mkdir(join(out, "web"), { recursive: true });
const log = (m) => console.log(`[${new Date().toISOString().slice(11, 19)}] ${cfg.slug}: ${m}`);
const webLog = (o) => writeFile(join(out, "web/log.jsonl"), JSON.stringify({ t: Date.now(), ...o }) + "\n", { flag: "a" });
const state = { slug: cfg.slug, site, via: "web", startedAt: Date.now() };
const save = () => writeFile(stateFile, JSON.stringify(state, null, 2));
const t0 = Date.now();
const left = () => budgetMs - (Date.now() - t0);

const remote = site.startsWith("https://");
const proxy = remote ? process.env.HTTPS_PROXY || process.env.https_proxy : undefined;
const browser = await chromium.launch({
  args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
  ...(proxy ? { proxy: { server: proxy } } : {}),
});
const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
const ua = await context.newPage().then(async (p) => { const u = await p.evaluate(() => navigator.userAgent); await p.close(); return u; });
await context.close();
const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, userAgent: `${ua} gen-study-harness` });
const page = await ctx.newPage();
page.on("pageerror", (e) => webLog({ kind: "pageerror", text: e.message }));
page.on("console", (m) => m.type() === "error" && webLog({ kind: "console", text: m.text().slice(0, 500) }));
page.on("requestfailed", (r) => webLog({ kind: "requestfailed", url: r.url().slice(0, 200), error: r.failure()?.errorText }));

// Every job record the page receives is the timeline (the page polls for us), and tells us about the shots.
let job = null;
let lastSig = "";
const shots = { asked: 0, uploaded: 0, status: [] };
page.on("response", async (res) => {
  const url = res.url();
  if (!/\/api\/jobs/.test(url)) return;
  if (/\/shots\/started$/.test(url)) {
    // The "I have loaded the draft" mark that stretches the server's wait (docs/ARCHITECTURE.md, Screenshots).
    shots.started = { status: res.status(), afterAskMs: shots.askedAt ? Date.now() - shots.askedAt : null };
    await webLog({ kind: "shots-started", ...shots.started });
    return;
  }
  if (/\/shots$/.test(url)) {
    shots.uploaded += res.ok() ? 1 : 0;
    shots.status.push(res.status());
    await webLog({ kind: "shots", status: res.status(), afterAskMs: shots.askedAt ? Date.now() - shots.askedAt : null });
    return;
  }
  let data;
  try { data = await res.json(); } catch { return; }
  if (!res.ok()) { await webLog({ kind: "api", url: url.slice(-60), status: res.status(), data }); return; }
  const j = data.job;
  if (!j?.id) return;
  job = j;
  if (j.status === "needs_shots" && !shots.askedAt) { shots.asked++; shots.askedAt = Date.now(); }
  const sig = `${j.status}|${j.pct}|${j.stages?.map((s) => s.status + (s.note ?? "")).join(",")}`;
  if (sig === lastSig) return;
  lastSig = sig;
  const line = { t: Date.now(), status: j.status, pct: j.pct, stages: j.stages?.map((s) => `${s.id}:${s.status}${s.ms ? `:${s.ms}` : ""}${s.note ? `:${s.note}` : ""}`), usd: j.cost?.usd };
  await writeFile(join(out, "timeline.jsonl"), JSON.stringify(line) + "\n", { flag: "a" });
  const { editToken, ...pub } = j;
  await writeFile(join(out, "job.json"), JSON.stringify(pub, null, 2));
  const running = j.stages?.find((s) => s.status === "running");
  log(`${j.status} ${j.pct}%${running ? ` ${running.id}${running.note ? ` (${running.note})` : ""}` : ""}`);
});

let n = 0;
const snap = async (name) => {
  const f = `${String(++n).padStart(2, "0")}-${name}.png`;
  // What a person sees: the window as it is, then, on a taller page, the rest scrolled into view.
  await page.screenshot({ path: join(out, "web", f) }).catch(() => {});
  const tall = await page.evaluate(() => document.documentElement.scrollHeight > innerHeight + 40).catch(() => false);
  if (tall) {
    await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
    await page.waitForTimeout(150);
    await page.screenshot({ path: join(out, "web", f.replace(".png", "-b.png")) }).catch(() => {});
    await page.evaluate(() => scrollTo(0, 0));
  }
  return f;
};
const finish = async (code) => {
  state.finishedAt = Date.now();
  state.shots = shots;
  if (job) Object.assign(state, { status: job.status, gameId: job.gameId, cost: job.cost, changes: job.changes, error: job.error, stages: job.stages });
  state.buildMs = state.finishedAt - (state.buildStartedAt ?? state.startedAt);
  await save();
  await browser.close();
  process.exit(code);
};

// 1. The home page: the prompt, the access code, the model switch.
await page.goto(site + "/", { waitUntil: "domcontentloaded", timeout: 60_000 });
await page.locator("textarea").first().waitFor({ timeout: 30_000 });
await page.locator("textarea").first().fill(cfg.prompt);
const code = page.locator('input[name="accessCode"]');
if (await code.count()) await code.fill(accessCode);
const sw = page.locator('button[role="switch"]');
state.modelOffered = (await sw.count()) > 0;
if (cfg.model === "savant") {
  if (!state.modelOffered) { log("the site does not offer the Savant switch; stopping before a slot is spent"); await snap("home-no-switch"); await finish(3); }
  if ((await sw.getAttribute("aria-checked")) !== "true") await sw.click();
} else if (state.modelOffered && (await sw.getAttribute("aria-checked")) === "true") await sw.click();
await snap("home");
const tIntake = Date.now();
await page.locator('button[type="submit"]').first().click();
try {
  await page.waitForURL(/\/make\/[a-z0-9]+/i, { timeout: 60_000 });
} catch {
  const alert = (await page.locator('p[role="alert"]').count()) ? await page.locator('p[role="alert"]').first().textContent() : null;
  state.error = alert || "the home page did not move on to the design sheet";
  log(`intake did not start a job: ${state.error}`);
  await snap("home-error");
  await finish(1);
}
state.jobId = page.url().match(/\/make\/([a-z0-9]+)/i)[1];
state.intakeMs = Date.now() - tIntake;
await save();
log(`job ${state.jobId}, intake ${state.intakeMs} ms`);

// 2. The design sheet.
await page.locator('form button[type="submit"], [aria-labelledby="fail-h"]').first().waitFor({ timeout: 60_000 });
if (await page.locator('[aria-labelledby="fail-h"]').count()) {
  state.error = (await page.locator('[aria-labelledby="fail-h"]').innerText()).slice(0, 400);
  log(`intake refused: ${state.error}`);
  await snap("refused");
  await finish(1);
}
if (job) await writeFile(join(out, "intake.json"), JSON.stringify(job, null, 2));
const more = page.locator('[data-testid="more-options"]');
if (await more.count()) await more.evaluate((d) => (d.open = true));
state.notice = (await page.locator('[data-testid="unsupported-notice"]').count()) ? await page.locator('[data-testid="unsupported-notice"]').innerText() : null;
await snap("sheet-as-offered");
const notOffered = [];
for (const [id, v] of Object.entries(cfg.answers ?? {})) {
  const inputs = page.locator(`fieldset input[name="${id}"]`);
  if (!(await inputs.count())) { notOffered.push(`no question "${id}"`); continue; }
  const type = await inputs.first().getAttribute("type");
  if (type === "radio") {
    const r = page.locator(`input[type="radio"][name="${id}"][value="${v}"]`);
    if (!(await r.count())) { notOffered.push(`question "${id}" has no option ${v}`); continue; }
    await r.check({ force: true });
  } else {
    const want = new Set(String(v).split(",").filter(Boolean));
    // Untick first so a "pick up to N" limit never blocks a wanted tick.
    for (const pass of ["off", "on"]) {
      for (const box of await inputs.all()) {
        const val = await box.getAttribute("value");
        const on = await box.isChecked();
        if (pass === "off" && on && !want.has(val)) await box.uncheck({ force: true });
        if (pass === "on" && !on && want.has(val)) {
          if (await box.isDisabled()) notOffered.push(`question "${id}": ${val} could not be ticked (limit reached)`);
          else await box.check({ force: true });
        }
      }
    }
    const have = new Set(await Promise.all((await inputs.all()).map((b) => b.getAttribute("value"))));
    for (const w of want) if (!have.has(w)) notOffered.push(`question "${id}" has no option ${w}`);
  }
}
if (cfg.notes) await page.locator('textarea[name="notes"]').fill(cfg.notes);
const matureBox = page.locator('input[name="mature"]');
state.matureAsked = (await matureBox.count()) > 0;
if (cfg.mature) {
  if (state.matureAsked) await matureBox.check({ force: true });
  else log("note: config asks for mature but the sheet shows no 18+ box");
}
const reviewBox = page.locator('input[name="review"]');
const review = cfg.review !== false;
if (await reviewBox.count()) await (review ? reviewBox.check({ force: true }) : reviewBox.uncheck({ force: true }));
if (notOffered.length) { log(`answers the sheet does not offer:\n  ${notOffered.join("\n  ")}`); state.answersNotOffered = notOffered; }
// What the form now holds is what gets sent.
state.answers = await page.evaluate(() => {
  const o = {};
  for (const el of document.querySelectorAll("fieldset input")) {
    if (el.type === "radio" && el.checked) o[el.name] = el.value;
    if (el.type === "checkbox") o[el.name] = [o[el.name], el.checked ? el.value : ""].filter(Boolean).join(",");
  }
  return o;
});
await snap("sheet-filled");
state.buildStartedAt = Date.now();
await save();
await page.locator('form button[type="submit"]').first().click();
log(`sheet sent${review ? " (plan review on)" : ""}`);

// 3. The plan review and the progress screen, to the end.
let round = 0;
let shotSnap = false;
for (;;) {
  if (left() <= 0) { log("budget ended while the job was still running; finish with make.mjs --resume"); state.budgetEnded = true; await snap("budget-ended"); break; }
  await page.waitForTimeout(2000);
  // The token appears in the page's storage once the job starts; keep it at once.
  if (!existsSync(join(out, "secret.json"))) {
    const token = await page.evaluate((id) => { try { return JSON.parse(localStorage.getItem("gen.jobs.v1") || "{}")[id]?.editToken; } catch { return null; } }, state.jobId);
    if (token) await writeFile(join(out, "secret.json"), JSON.stringify({ editToken: token }));
  }
  const changesBox = page.locator('textarea[name="changes"]');
  if ((await changesBox.count()) && job?.status === "review") {
    await writeFile(join(out, `plan-${round}.json`), JSON.stringify({ plan: job.plan, planNote: job.planNote, planRound: job.planRound }, null, 2));
    await snap(`plan-${round}`);
    const change = (cfg.changes ?? [])[round];
    if (change) {
      await changesBox.fill(change);
      await changesBox.locator("xpath=ancestor::form").locator('button[type="submit"]').click();
      log(`plan ${round}: asked for a change`);
    } else {
      await page.getByRole("button", { name: /Build this game/ }).click();
      log(`plan ${round}: build`);
    }
    round++;
    state.changesSent = round;
    // Wait for the page to leave this plan before looking again.
    await page.waitForFunction((r) => !document.querySelector('textarea[name="changes"]') || document.querySelector('p[role="alert"]'), null, { timeout: 60_000 }).catch(() => {});
    const alert = (await page.locator('p[role="alert"]').count()) ? await page.locator('p[role="alert"]').first().textContent() : null;
    if (alert) { state.planAlert = alert; log(`plan alert: ${alert}`); }
    job = { ...job, status: "running" };
    continue;
  }
  if (job?.status === "needs_shots" && !shotSnap) { shotSnap = true; await snap("progress-shots"); }
  if (job?.status === "running" && job.pct >= 50 && n < 6) await snap(`progress-${job.pct}`);
  if (job?.status === "done" || job?.status === "failed") break;
}
await page.waitForTimeout(1500);
await snap(job?.status === "done" ? "done" : job?.status === "failed" ? "failed" : "left");
if (job?.status === "done") {
  state.changesShown = (await page.locator('[data-testid="build-changes"]').count()) ? await page.locator('[data-testid="build-changes"]').innerText() : null;
}
log(`${job?.status} in ${Math.round((Date.now() - state.buildStartedAt) / 1000)} s, $${job?.cost?.usd?.toFixed(3)}; visual check screenshots: asked ${shots.asked}, uploaded ${shots.uploaded}${job?.error ? `; ${job.error}` : ""}`);
if (job?.changes?.length) log(`the build changed:\n  - ${job.changes.join("\n  - ")}`);

// 4. The game record and the bundle, as make.mjs keeps them.
if (job?.status === "done" && job.gameId) {
  const get = async (url) => { const r = await ctx.request.get(url); return r.ok() ? r : null; };
  const g = await get(`${site}/api/games/${job.gameId}`);
  const game = g ? (await g.json()).game : null;
  if (game) {
    await writeFile(join(out, "game.json"), JSON.stringify(game, null, 2));
    for (const [name, url] of [["bundle.json", game.specUrl], ["assets.json", game.assetsUrl], [`titlecard${game.thumbUrl?.match(/\.\w+$/)?.[0] ?? ".jpg"}`, game.thumbUrl]]) {
      if (!url) continue;
      const r = await get(new URL(url, site).href);
      if (r) await writeFile(join(out, name), await r.body());
      else log(`could not fetch ${name}`);
    }
    log(`bundle saved; play at ${site}/g/${job.gameId}`);
  }
}
await finish(job?.status === "done" ? 0 : 1);
