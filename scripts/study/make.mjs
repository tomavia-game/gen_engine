// Make one game on a gen_engine site through its HTTP API, the way the web app does, and keep
// everything the study needs: the job record at every change, the stage times, the cost, what the
// build changed, the plan (when reviewed) and the bundle.
//
//   NODE_USE_ENV_PROXY=1 node scripts/study/make.mjs <config.json> [--out DIR] [--site URL] [--api URL] [--resume] [--strict]
//
// Every call goes to the API's own address (--api, else STUDY_API, else infra/outputs.json's
// apiUrl for the live site, else the site; scripts/study/site.mjs), not through the site's pages,
// whose security checkpoint blocks plain polling. --site stays for the play link.
//
// The config: { slug, prompt, answers?: {questionId: optionId}, mature?: bool, notes?: string,
//               review?: bool, changes?: string[] (plan change requests, in order), model?: "savant" }
// Answers not given keep intake's defaults ("Surprise me"). An answer naming a question or option
// the sheet does not offer keeps the default and is recorded (state.answersNotOffered); with
// --strict it stops the run BEFORE the build starts: fix the config and rerun with --resume.
//
// Each POST /api/jobs spends one of the site's eight games per IP per day, whatever happens next,
// so the state file (DIR/state.json) is written at once and --resume never creates a second job.
// The edit token is written to DIR/secret.json only; never commit that file.
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { apiBase } from "./site.mjs";

const args = process.argv.slice(2);
const opt = (name, def) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : def;
};
const cfgFile = args.find((a) => a.endsWith(".json"));
if (!cfgFile) {
  console.error("usage: make.mjs <config.json> [--out DIR] [--site URL] [--resume]");
  process.exit(2);
}
const cfg = JSON.parse(await readFile(cfgFile, "utf8"));
const site = (opt("site", process.env.STUDY_SITE ?? "https://gen-engine-ten.vercel.app")).replace(/\/$/, "");
const api0 = apiBase(site, opt("api"));
const out = opt("out", join("study-runs", cfg.slug));
const resume = args.includes("--resume");
// The access code is the site's shared word-of-mouth code (default in .github/workflows/deploy-aws.yml).
const accessCode = process.env.STUDY_ACCESS_CODE ?? "TOMAVIAFRIENDS";
await mkdir(out, { recursive: true });

const stateFile = join(out, "state.json");
const secretFile = join(out, "secret.json");
const timelineFile = join(out, "timeline.jsonl");
const state = resume && existsSync(stateFile) ? JSON.parse(await readFile(stateFile, "utf8")) : { slug: cfg.slug, site, startedAt: Date.now() };
const secret = existsSync(secretFile) ? JSON.parse(await readFile(secretFile, "utf8")) : {};
if (!resume && existsSync(stateFile)) {
  console.error(`${stateFile} exists: pass --resume (a second run would spend another daily slot)`);
  process.exit(2);
}
const save = () => writeFile(stateFile, JSON.stringify(state, null, 2));
const log = (m) => console.log(`[${new Date().toISOString().slice(11, 19)}] ${cfg.slug}: ${m}`);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function api(method, path, body, token) {
  for (let attempt = 0; ; attempt++) {
    try {
      const res = await fetch(api0 + path, {
        method,
        headers: { "content-type": "application/json", ...(token ? { "x-edit-token": token } : {}) },
        body: body ? JSON.stringify(body) : undefined,
      });
      const text = await res.text();
      let data;
      try { data = JSON.parse(text); } catch { data = { raw: text.slice(0, 500) }; }
      // Only reads are retried: a retried POST could spend a slot or start a job twice.
      if (res.status >= 500 && method === "GET" && attempt < 5) { await sleep(3000 * (attempt + 1)); continue; }
      return { status: res.status, data };
    } catch (err) {
      if (method !== "GET" || attempt >= 5) throw err;
      await sleep(3000 * (attempt + 1));
    }
  }
}
const record = async (job, note) => {
  const line = { t: Date.now(), status: job.status, pct: job.pct, stages: job.stages?.map((s) => `${s.id}:${s.status}${s.ms ? `:${s.ms}` : ""}${s.note ? `:${s.note}` : ""}`), usd: job.cost?.usd, note };
  await writeFile(timelineFile, JSON.stringify(line) + "\n", { flag: "a" });
  // The token never goes into job.json.
  const { editToken, ...pub } = job;
  await writeFile(join(out, "job.json"), JSON.stringify(pub, null, 2));
};

// 1. Intake (spends the slot).
if (!state.jobId) {
  const t0 = Date.now();
  const r = await api("POST", "/api/jobs", { prompt: cfg.prompt, accessCode, ...(cfg.model ? { model: cfg.model } : {}) });
  state.intakeMs = Date.now() - t0;
  state.intakeStatus = r.status;
  if (r.status !== 201) {
    state.error = r.data;
    await save();
    log(`intake refused: ${r.status} ${JSON.stringify(r.data).slice(0, 300)}`);
    process.exit(1);
  }
  state.jobId = r.data.job.id;
  await save();
  await writeFile(join(out, "intake.json"), JSON.stringify(r.data.job, null, 2));
  await record(r.data.job, "intake");
  log(`job ${state.jobId} intake ${state.intakeMs} ms: ${r.data.job.status} "${r.data.job.summary ?? ""}"${r.data.job.notice ? ` NOTICE: ${r.data.job.notice}` : ""}`);
  if (r.data.job.status === "failed") { log(`intake failed: ${r.data.job.error}`); process.exit(1); }
}

// 2. Answers and start.
let job = (await api("GET", `/api/jobs/${state.jobId}`, undefined, secret.editToken)).data.job;
if (job.status === "questions") {
  const answers = {};
  const bad = [];
  for (const q of job.questions ?? []) answers[q.id] = q.default;
  for (const [id, v] of Object.entries(cfg.answers ?? {})) {
    const q = (job.questions ?? []).find((x) => x.id === id);
    if (!q) { bad.push(`no question "${id}" (have: ${(job.questions ?? []).map((x) => x.id).join(", ")})`); continue; }
    if (q.kind !== "text") {
      const ids = new Set(q.options.map((o) => o.id));
      const wrong = String(v).split(",").filter((x) => x && !ids.has(x));
      if (wrong.length) {
        bad.push(`question "${id}" has no option ${wrong.join(",")} (have: ${[...ids].join(", ")})`);
        // A "many" answer keeps the options that are offered; a single choice keeps the default.
        if (q.kind !== "many") continue;
        answers[id] = String(v).split(",").filter((x) => ids.has(x)).slice(0, q.max ?? 99).join(",");
        continue;
      }
    }
    answers[id] = String(v);
  }
  if (cfg.mature && !(job.mature?.themes?.length)) log("note: config asks for mature but intake found no mature themes; the flag will be ignored by the server");
  // A person cannot pick what the sheet does not offer: with --strict stop here (nothing started,
  // rerun with --resume after fixing the config); otherwise keep the sheet's default and record it.
  if (bad.length) {
    log(`answers the sheet does not offer:\n  ${bad.join("\n  ")}`);
    if (args.includes("--strict")) process.exit(3);
    state.answersNotOffered = bad;
  }
  state.answers = answers;
  state.sheetDefaults = Object.fromEntries((job.questions ?? []).map((q) => [q.id, q.default]));
  // The page asks for plan review by default; a config that lists plan changes needs the review even when it
  // does not say so (round C's redline-canyon, resumed through this script, lost its review change).
  const wantReview = cfg.review ?? (cfg.changes?.length > 0);
  if (cfg.controls) log("note: this API script does not send `controls` (the sheet's key layout); they apply only through make-web.mjs");
  const r = await api("POST", `/api/jobs/${state.jobId}/start`, { answers, ...(cfg.mature ? { mature: true } : {}), ...(cfg.notes ? { notes: cfg.notes } : {}), ...(wantReview ? { review: true } : {}) });
  if (r.status !== 200) { state.error = r.data; await save(); log(`start refused: ${r.status} ${JSON.stringify(r.data).slice(0, 300)}`); process.exit(1); }
  job = r.data.job;
  secret.editToken = job.editToken;
  await writeFile(secretFile, JSON.stringify(secret));
  state.buildStartedAt = Date.now();
  state.changesSent = 0;
  await save();
  await record(job, "start");
  log(`started${wantReview ? " with plan review" : ""}; game id ${job.gameId}`);
}

// 3. Poll to the end, answering the plan review on the way.
let last = "";
while (job.status !== "done" && job.status !== "failed") {
  await sleep(5000);
  job = (await api("GET", `/api/jobs/${state.jobId}`, undefined, secret.editToken)).data.job;
  const sig = `${job.status}|${job.pct}|${job.stages?.map((s) => s.status + (s.note ?? "")).join(",")}`;
  if (sig !== last) {
    last = sig;
    await record(job);
    const running = job.stages?.find((s) => s.status === "running");
    log(`${job.status} ${job.pct}%${running ? ` ${running.id}${running.note ? ` (${running.note})` : ""}` : ""}`);
  }
  if (job.status === "review") {
    const round = state.changesSent ?? 0;
    await writeFile(join(out, `plan-${round}.json`), JSON.stringify({ plan: job.plan, planNote: job.planNote, planRound: job.planRound }, null, 2));
    const change = (cfg.changes ?? [])[round];
    const r = await api("POST", `/api/jobs/${state.jobId}/approve`, change ? { changes: change } : {}, secret.editToken);
    log(change ? `plan ${round}: asked for a change (${r.status})` : `plan ${round}: approved (${r.status})`);
    if (r.status !== 200) { log(JSON.stringify(r.data).slice(0, 300)); if (change) { state.changeRefused = r.data; } else process.exit(1); }
    state.changesSent = round + 1;
    await save();
    if (r.status === 200) job = r.data.job;
  }
  // needs_shots: the creator's browser would render the draft and upload three pictures within
  // about 25 s. This script uploads none, so the visual check is skipped (never failed).
}
state.finishedAt = Date.now();
state.status = job.status;
state.gameId = job.gameId;
state.cost = job.cost;
state.changes = job.changes;
state.error = job.error;
state.stages = job.stages;
state.buildMs = state.finishedAt - (state.buildStartedAt ?? state.startedAt);
await save();
await record(job, "end");
log(`${job.status} in ${Math.round(state.buildMs / 1000)} s, $${job.cost?.usd?.toFixed(3)}${job.error ? `: ${job.error}` : ""}`);
if (job.changes?.length) log(`the build changed:\n  - ${job.changes.join("\n  - ")}`);

// 4. The game record and its bundle.
if (job.status === "done" && job.gameId) {
  const g = await api("GET", `/api/games/${job.gameId}`);
  await writeFile(join(out, "game.json"), JSON.stringify(g.data.game ?? g.data, null, 2));
  const game = g.data.game;
  if (game?.specUrl) {
    for (const [name, url] of [["bundle.json", game.specUrl], ["assets.json", game.assetsUrl]]) {
      const res = await fetch(url);
      if (res.ok) await writeFile(join(out, name), Buffer.from(await res.arrayBuffer()));
      else log(`could not fetch ${name}: ${res.status}`);
    }
    if (game.thumbUrl) {
      const res = await fetch(game.thumbUrl);
      if (res.ok) await writeFile(join(out, "titlecard" + (game.thumbUrl.match(/\.\w+$/)?.[0] ?? ".jpg")), Buffer.from(await res.arrayBuffer()));
    }
    log(`bundle saved; play at ${site}/g/${job.gameId}`);
  }
}
process.exit(job.status === "done" ? 0 : 1);
