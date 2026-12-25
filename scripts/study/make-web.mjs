import { createRequire } from "node:module";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { apiBase, checkpoint, pace, watchBlockedFiles } from "./site.mjs";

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
const api0 = apiBase(site, opt("api"));
const out = opt("out", join("study-runs", cfg.slug));
const budgetMs = Number(opt("budget", "25")) * 60_000;
const accessCode = process.env.STUDY_ACCESS_CODE ?? "";
const stateFile = join(out, "state.json");
if (existsSync(stateFile) && JSON.parse(await readFile(stateFile, "utf8")).jobId) {
  console.error(`${stateFile} already has a job: finish it with make.mjs --resume (a second run would spend another daily slot)`);
  process.exit(2);
}
await mkdir(join(out, "web"), { recursive: true });
await writeFile(join(out, "config.json"), JSON.stringify(cfg, null, 2));
const log = (m) => console.log(`[${new Date().toISOString().slice(11, 19)}] ${cfg.slug}: ${m}`);
const webLog = (o) => writeFile(join(out, "web/log.jsonl"), JSON.stringify({ t: Date.now(), ...o }) + "\n", { flag: "a" });
const state = { slug: cfg.slug, site, via: "web", model: cfg.model ?? "default", startedAt: Date.now() };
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

let job = null;
let lastSig = "";
const shots = { asked: 0, uploaded: 0, status: [] };
page.on("request", (req) => {
  if (req.method() === "POST" && /\/api\/jobs\/?$/.test(req.url())) {
    try { state.modelSent = JSON.parse(req.postData() ?? "{}").model ?? "default"; } catch { }
    return;
  }
  if (req.method() !== "POST" || !/\/api\/jobs\/[^/]+\/start$/.test(req.url())) return;
  let body;
  try { body = JSON.parse(req.postData() ?? "{}"); } catch { body = { raw: "(not JSON)" }; }
  delete body.accessCode;
  delete body.editToken;
  state.startBody = body;
  state.controlsSent = body.controls ?? null;
});
page.on("response", async (res) => {
  const url = res.url();
  if (!/\/api\/jobs/.test(url)) return;
  if (res.request().method() === "POST" && /\/api\/jobs\/?$/.test(url)) {
    state.intakeStatus = res.status();
    if (!res.ok()) { try { state.intakeError = (await res.json()).error ?? null; } catch { } }
  }
  if (/\/shots\/started$/.test(url)) {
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
async function applyControls(want) {
  const rec = { asked: want, steps: [] };
  state.controls = rec;
  const sec = page.locator('[data-testid="controls-section"]');
  if (!(await sec.count())) { notOffered.push("controls: the sheet has no controls section"); return; }
  await sec.evaluate((d) => (d.open = true));
  rec.kind = await sec.getAttribute("data-kind");
  const text = async (id) => ((await page.locator(`[data-testid="${id}"]`).count()) ? (await page.locator(`[data-testid="${id}"]`).first().innerText()).trim() : null);
  const tab = async (id) => {
    const t = page.locator(`[data-testid="controls-tab-${id}"]`);
    if (!(await t.count())) { notOffered.push(`controls: no ${id} tab`); return false; }
    await t.click();
    return true;
  };
  const pick = async (testid, what) => {
    const r = page.locator(`[data-testid="${testid}"]`);
    if (!(await r.count())) { notOffered.push(`controls: ${what} is not offered`); return; }
    if (await r.isDisabled()) { notOffered.push(`controls: ${what} is disabled`); return; }
    await r.check({ force: true });
    rec.steps.push({ did: what, status: await text("controls-status") });
  };
  if (want.preset && (await tab("keyboard"))) await pick(`controls-preset-${want.preset}`, `keyboard layout ${want.preset}`);
  if (want.gamepadPreset && (await tab("gamepad"))) {
    await pick(`controls-preset-${want.gamepadPreset}`, `controller layout ${want.gamepadPreset}`);
    await sec.screenshot({ path: join(out, "web", `${String(++n).padStart(2, "0")}-controls-pad.png`) }).catch(() => {});
  }
  if (want.rebind && Object.keys(want.rebind).length && (await tab("keyboard"))) {
    for (const [action, v] of Object.entries(want.rebind)) {
      const { key, slot = 0 } = typeof v === "string" ? { key: v } : v;
      const row = page.locator(`[data-testid="controls-row-${action}"]`);
      if (!(await row.count())) { notOffered.push(`controls: no "${action}" row for a ${rec.kind} game`); continue; }
      const btn = page.locator(`[data-testid="controls-slot-${action}-${slot}"]`);
      if (!(await btn.count())) { notOffered.push(`controls: "${action}" cannot be changed on the keyboard (no slot ${slot})`); continue; }
      const before = (await btn.innerText()).trim();
      await btn.scrollIntoViewIfNeeded();
      await btn.click();
      const m = /^Mouse([0-2])$/.exec(key);
      if (m) {
        const box = await page.locator('[data-testid="controls-status"]').boundingBox();
        await page.mouse.click(box.x + 5, box.y + 5, { button: ["left", "middle", "right"][Number(m[1])] });
      } else await page.keyboard.press(key);
      await page.waitForTimeout(150);
      const after = (await btn.innerText().catch(() => "")).trim();
      rec.steps.push({ did: `rebind ${action}[${slot}] to ${key}`, before, after, status: await text("controls-status") });
    }
  }
  if (want.touch && (await tab("touch"))) {
    if (want.touch.stick) await pick(`controls-stick-${want.touch.stick}`, `touch stick ${want.touch.stick}`);
    if (want.touch.size) await pick(`controls-size-${want.touch.size}`, `touch size ${want.touch.size}`);
    await sec.screenshot({ path: join(out, "web", `${String(++n).padStart(2, "0")}-controls-touch.png`) }).catch(() => {});
  }
  await tab("keyboard");
  rec.summary = await text("controls-summary");
  rec.status = await text("controls-status");
  rec.issues = await text("controls-issues");
  await sec.screenshot({ path: join(out, "web", `${String(++n).padStart(2, "0")}-controls.png`) }).catch(() => {});
  log(`controls: ${rec.summary ?? "(no summary)"}${rec.issues ? `; ISSUES: ${rec.issues.replace(/\s+/g, " ")}` : ""}`);
  if (rec.issues) {
    await page.locator('[data-testid="controls-reset"]').click();
    rec.resetBecauseOfIssues = true;
    rec.summaryAfterReset = await text("controls-summary");
  }
}

const finish = async (code) => {
  state.finishedAt = Date.now();
  state.shots = shots;
  if (job) Object.assign(state, { status: job.status, gameId: job.gameId, cost: job.cost, changes: job.changes, error: job.error, stages: job.stages });
  if (job) state.jobModel = job.model ?? "default";
  state.buildMs = state.finishedAt - (state.buildStartedAt ?? state.startedAt);
  await save();
  await page.goto("about:blank").catch(() => {});
  await page.waitForTimeout(1000);
  await browser.close();
  process.exit(code);
};

const stopIfFilesBlocked = watchBlockedFiles(page);
const stopAtCheckpoint = async (e) => {
  state.error = e.message;
  state.checkpoint = true;
  log(e.message);
  await snap("checkpoint");
  await finish(e.exit ?? 1);
};
try {
  await checkpoint(page, await page.goto(site + "/", { waitUntil: "domcontentloaded", timeout: 60_000 }));
  await page.waitForLoadState("load", { timeout: 60_000 });
  stopIfFilesBlocked();
} catch (e) {
  await stopAtCheckpoint(e);
}
await page.locator("textarea").first().waitFor({ timeout: 30_000 });
const fillKept = async (loc, value, counted) => {
  for (let i = 0; i < 20; i++) {
    await loc.fill("");
    await loc.fill(value);
    await page.waitForTimeout(500);
    if ((await loc.inputValue()) !== value) continue;
    if (!counted) return true;
    const n = await page.evaluate((max) => {
      const m = new RegExp(`(\\d+)\\s*/\\s*${max}\\b`).exec(document.body.innerText);
      return m ? Number(m[1]) : null;
    }, await loc.getAttribute("maxlength"));
    if (n === null || n > 0) return true;
  }
  return false;
};
if (!(await fillKept(page.locator("textarea").first(), cfg.prompt, true))) {
  try { stopIfFilesBlocked(); } catch (e) { await stopAtCheckpoint(e); }
  log("the prompt box did not keep the prompt: the page never became interactive; stopping before a slot is spent");
  await snap("home-dead");
  await finish(1);
}
const code = page.locator('input[name="accessCode"]');
if (await code.count()) {
  if (!accessCode) { log("the site asks for an access code: set STUDY_ACCESS_CODE; stopping before a slot is spent"); await finish(3); }
  await fillKept(code, accessCode);
}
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
  for (let t = Date.now(); !/\/make\/[a-z0-9]+/i.test(page.url()); await page.waitForTimeout(250)) {
    if (state.intakeStatus >= 400 || Date.now() - t > 60_000) throw new Error("no job");
  }
} catch {
  await page.waitForTimeout(500);
  const alert = (await page.locator('p[role="alert"]').count()) ? await page.locator('p[role="alert"]').first().textContent() : null;
  state.error = state.intakeError || alert || "the home page did not move on to the design sheet";
  log(`intake did not start a job (HTTP ${state.intakeStatus ?? "?"}): ${state.error}`);
  await snap("home-error");
  await finish(state.intakeStatus === 429 ? 4 : state.intakeStatus === 503 ? 5 : 1);
}
state.jobId = page.url().match(/\/make\/([a-z0-9]+)/i)[1];
state.intakeMs = Date.now() - tIntake;
await save();
log(`job ${state.jobId}, intake ${state.intakeMs} ms`);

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
const SHEET_Q = "form fieldset[data-kind]";
const difficultyId = async () => {
  if (await page.locator(`${SHEET_Q} input[name="difficulty"]`).count()) return "difficulty";
  return page.evaluate((sel) => {
    for (const fs of document.querySelectorAll(sel)) {
      if (/difficult|challenge|how hard|how tough/i.test(fs.querySelector("legend")?.textContent ?? "")) return fs.querySelector("input")?.name ?? null;
    }
    return null;
  }, SHEET_Q);
};
for (let [id, v] of Object.entries(cfg.answers ?? {})) {
  if (id === "difficulty") {
    const real = await difficultyId();
    if (real && real !== id) { state.difficultyQuestionId = real; id = real; }
    state.difficultyOffered = !!real;
  }
  const inputs = page.locator(`${SHEET_Q} input[name="${id}"]`);
  if (!(await inputs.count())) { notOffered.push(`no question "${id}"`); continue; }
  const type = await inputs.first().getAttribute("type");
  if (type === "radio") {
    const r = page.locator(`input[type="radio"][name="${id}"][value="${v}"]`);
    if (!(await r.count())) { notOffered.push(`question "${id}" has no option ${v}`); continue; }
    let ok = false;
    for (let k = 0; k < 6 && !ok; k++) {
      try {
        if (k < 3) await r.check({ force: true, timeout: 5000 });
        else await page.locator(`label:has(input[type="radio"][name="${id}"][value="${v}"])`).first().click({ timeout: 5000 });
      } catch {
      }
      await page.waitForTimeout(400 * (k + 1));
      ok = await r.isChecked().catch(() => false);
    }
    if (!ok) throw new Error(`could not select ${id}=${v} on the sheet after 6 tries`);
  } else {
    const want = new Set(String(v).split(",").filter(Boolean));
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
if (cfg.controls) await applyControls(cfg.controls);
if (notOffered.length) { log(`answers the sheet does not offer:\n  ${notOffered.join("\n  ")}`); state.answersNotOffered = notOffered; }
state.answers = await page.evaluate(() => {
  const o = {};
  for (const el of document.querySelectorAll("form fieldset[data-kind] input")) {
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

let round = 0;
let shotSnap = false;
for (;;) {
  if (left() <= 0) { log("budget ended while the job was still running; finish with make.mjs --resume"); state.budgetEnded = true; await snap("budget-ended"); break; }
  await page.waitForTimeout(2000);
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

if (job?.status === "done" && job.gameId) {
  const get = async (url) => { const r = await ctx.request.get(url); return r.ok() ? r : null; };
  const g = await get(`${api0}/api/games/${job.gameId}`);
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
  await playPage(job.gameId).catch((e) => {
    state.play = { ...(state.play ?? {}), error: String(e?.message ?? e).slice(0, 300) };
    if (e?.exit === 6) state.checkpoint = true;
    log(`play page: ${state.play.error}`);
  });
  await keepStorage(job.gameId);
}
await finish(state.checkpoint ? 6 : job?.status === "done" ? 0 : 1);

async function playPage(gameId) {
  const play = (state.play = {});
  const link = page.getByRole("link", { name: /Play now/ });
  play.playNowShown = (await link.count()) > 0;
  await pace();
  let blocked = null;
  const watch = (r) => { if (/\/g\//.test(r.url()) && (r.status() === 403 || r.status() === 429)) blocked ??= r; };
  page.on("response", watch);
  if (play.playNowShown) await link.first().click();
  else await page.goto(`${site}/g/${gameId}`, { waitUntil: "domcontentloaded" });
  await page.waitForURL(/\/g\//, { timeout: 60_000 });
  await page.waitForTimeout(1500);
  page.off("response", watch);
  if (blocked) await checkpoint(page, blocked);
  await checkpoint(page, null);
  const t = Date.now();
  play.titleShown = await page.locator(".gx-title").first().waitFor({ timeout: 180_000 }).then(() => true, () => false);
  play.titleMs = Date.now() - t;
  await page.waitForTimeout(1000);
  await snap("play-title");
  const has = async (id) => (await page.locator(`[data-testid="${id}"]`).count()) > 0;
  play.creator = {
    reviseButton: await has("creator-button"),
    controlsSave: await has("controls-open"),
    inGallery: await has("in-gallery"),
    galleryNote: await has("gallery-note"),
    contentNotice: await has("content-notice"),
    privateTag: (await page.locator("text=Private").count()) > 0,
  };
  if (play.creator.reviseButton) play.reviseLabel = await page.locator('[data-testid="creator-button"]').getAttribute("aria-label");
  const r = await ctx.request.get(`${api0}/api/games/${gameId}`);
  if (r.ok()) {
    const g = (await r.json()).game;
    play.published = g.published ?? null;
    play.version = g.version ?? null;
    state.published = play.published;
    state.version = play.version;
  }
  log(`play page: title ${play.titleShown ? `in ${Math.round(play.titleMs / 1000)} s` : "NOT shown"}; published ${play.published} v${play.version}; creator panels ${Object.entries(play.creator).filter(([, v]) => v).map(([k]) => k).join(", ") || "none"}`);
}

async function keepStorage(gameId) {
  const ls = await page.evaluate(({ jobId, gameId }) => {
    const get = (k) => { try { return JSON.parse(localStorage.getItem(k) || "{}"); } catch { return {}; } };
    const jobs = get("gen.jobs.v1");
    const games = get("gen.games.v1");
    return {
      "gen.jobs.v1": jobs[jobId] ? { [jobId]: jobs[jobId] } : {},
      "gen.games.v1": games[gameId] ? { [gameId]: games[gameId] } : {},
    };
  }, { jobId: state.jobId, gameId }).catch(() => null);
  if (!ls) return;
  const file = join(out, "secret.json");
  const secret = existsSync(file) ? JSON.parse(await readFile(file, "utf8")) : {};
  secret.localStorage = ls;
  secret.editToken ||= ls["gen.games.v1"][gameId] || ls["gen.jobs.v1"][state.jobId]?.editToken;
  await writeFile(file, JSON.stringify(secret));
}
