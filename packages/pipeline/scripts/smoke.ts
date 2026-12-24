/**
 * CI smoke run (see .github/workflows/pipeline-smoke.yml): runs the whole
 * pipeline for every prompt in a request file with the configured models
 * (Claude by default when ANTHROPIC_API_KEY is set) and writes one compact
 * JSON result per prompt.
 *
 *   tsx scripts/smoke.ts <request file> <results dir> [concurrency]
 *
 * Request file: one prompt per line; blank lines and lines starting with #
 * are ignored; a line starting with "[images]" turns image generation on for
 * that prompt (otherwise images are off); "[example] <dir name>: <prompt>"
 * also turns images on and writes the bundle and its generated assets to
 * examples/<dir name>/. A line "@env KEY=VALUE" sets an env
 * override for the prompts after it (e.g. "@env MODEL_TOP=anthropic:claude-opus-5-5"),
 * and "@out <name>" writes the results of the prompts after it to <results dir>/<name>/.
 * "[answers camera=first size=large features=a,b] <prompt>" answers the design sheet (keys are what
 * a question decides: camera, size, features, difficulty, length, ...); it may follow "[mature]".
 * "[mature] <prompt>" runs the prompt as if the creator ticked the 18+ box (it
 * counts only when intake finds mature themes) and records meta.mature and themes.
 * "[review] <prompt>" takes the path the web app takes with "review the plan first": the plan phase
 * (`runPlan`), then the build from the approved plan. "[review: make the rival a woman] <prompt>" also
 * asks for that change before approving. The plan shown to the creator is recorded as `plan`.
 * "[bundle <name>] <prompt>" also writes the finished bundle to <results dir>/<name>.bundle.json, for the player.
 *
 * Every prompt also emits a GitHub annotation (notice or error) with its
 * headline numbers, so a run can be read from the check-run annotations.
 * Secrets are never printed: only model ids, usage and outputs are written.
 */
import { copyFile, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { mkdtempSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { tmpdir } from "node:os";
import path from "node:path";
import type { AssetManifest, GameSpec, PipelineHost, PipelineInput, ProgressUpdate } from "@gen/spec";
import { runPipelineDetailed } from "../src/index";
import { runPlanDetailed } from "../src/plan";
import { intake as runIntakeWith } from "../src/stages/intake";
import { CostMeter, type CallRecord } from "../src/providers/cost";
import { slug } from "../src/util/text";

interface Job {
  prompt: string;
  images: boolean;
  /** examples/<dir> to write the finished bundle and generated assets into. */
  example?: string;
  /** Run intake only (genre and axis inference checks). */
  intakeOnly?: boolean;
  /** "[mature]": the creator ticked the 18+ box. */
  mature?: boolean;
  /** "[answers camera=first size=large features=a,b]": design-sheet answers by what they decide (camera, size, features, difficulty, length, ...). */
  answers?: Record<string, string>;
  /** "[review]" or "[review: change request]": plan first, an optional change, then the build from the plan. */
  review?: { change?: string };
  bundle?: string;
  env: Record<string, string>;
  /** Sub-folder of the results dir ("@out <name>" line), so before-and-after batches do not overwrite each other. */
  out?: string;
}

/** Design-sheet answers keyed by what they decide become answers keyed by the intake's question ids. */
function answersById(state: unknown, byTarget: Record<string, string> | undefined): Record<string, string> {
  const axis = (state as { questionAxis?: Record<string, string> } | null)?.questionAxis ?? {};
  const out: Record<string, string> = {};
  for (const [qid, target] of Object.entries(axis)) if (byTarget?.[target] !== undefined) out[qid] = byTarget[target]!;
  return out;
}

/** Which open-world systems a generated game has, in a few numbers, so a result file can be judged at a glance. */
function systemsOf(s: GameSpec): Record<string, unknown> {
  const o = s.open!;
  const missions = s.quests.filter((q) => q.mission);
  const objectives: Record<string, number> = {};
  for (const q of missions) for (const st of q.stages) objectives[st.objective.type] = (objectives[st.objective.type] ?? 0) + 1;
  return {
    family: o.family, camera: s.meta.camera ?? "overhead", abilities: s.player.abilities,
    story: missions.filter((q) => q.mission!.kind === "story").length, side: missions.filter((q) => q.mission!.kind !== "story" && q.mission!.kind !== "finale").length,
    acts: o.story?.acts.length ?? 0, endings: o.story?.endings.length ?? 0, objectives,
    explore: o.explore ?? null, life: o.life ? { ...o.life, companions: o.life.companions.length } : null, needs: o.needs ?? null,
    jobs: (s.jobs ?? []).map((j) => j.kind), properties: (s.properties ?? []).length, creatures: (s.creatures ?? []).map((c) => c.kind),
    food: s.items.filter((i) => i.kind === "food").length, notes: s.items.filter((i) => i.kind === "note").length, armor: s.items.filter((i) => i.kind === "armor").length,
    barks: s.npcs.filter((n) => n.barks?.length).length, pedLines: (s.peds ?? []).filter((p) => p.lines?.length).length,
  };
}

function parseRequest(text: string): Job[] {
  const jobs: Job[] = [];
  let env: Record<string, string> = {};
  let out: string | undefined;
  for (const raw of text.split("\n")) {
    const line = raw.trim();
    // "@probe [model]" is handled by the workflow's schema-probe step.
    // "@concurrency N" is read by the workflow and passed as this script's third argument.
    // "@branch <name>" is read by the workflow: a request runs only on the branch it names.
    if (!line || line.startsWith("#") || line.startsWith("@probe") || line.startsWith("@concurrency") || line.startsWith("@branch")) continue;
    if (line.startsWith("@out ")) {
      out = line.slice(5).trim().replace(/[^a-z0-9_-]/gi, "") || undefined;
      continue;
    }
    if (line.startsWith("@env ")) {
      const [k, ...v] = line.slice(5).split("=");
      env = { ...env, [k!.trim()]: v.join("=").trim() };
      continue;
    }
    const ex = /^\[example\]\s*([a-z0-9_]+):\s*(.+)$/.exec(line);
    if (ex) {
      jobs.push({ prompt: ex[2]!.trim(), images: true, example: ex[1]!, env: { ...env }, out });
      continue;
    }
    if (line.startsWith("[mature]") || line.startsWith("[answers ") || line.startsWith("[review") || line.startsWith("[bundle ")) {
      // Prefixes in any order: "[mature]", "[answers k=v k=v]" and "[review]" or "[review: change]".
      let rest = line;
      let mature = false;
      let answers: Record<string, string> | undefined;
      let review: { change?: string } | undefined;
      let bundle: string | undefined;
      for (;;) {
        if (rest.startsWith("[mature]")) {
          mature = true;
          rest = rest.slice(8).trim();
        } else if (rest.startsWith("[review]") || rest.startsWith("[review:")) {
          const end = rest.indexOf("]");
          const change = rest.slice(8, end).trim();
          review = change ? { change } : {};
          rest = rest.slice(end + 1).trim();
        } else if (rest.startsWith("[bundle ")) {
          const end = rest.indexOf("]");
          bundle = rest.slice(8, end).trim().replace(/[^a-z0-9_-]/gi, "") || undefined;
          rest = rest.slice(end + 1).trim();
        } else if (rest.startsWith("[answers ")) {
          const end = rest.indexOf("]");
          answers = Object.fromEntries(rest.slice(9, end).trim().split(/\s+/).map((kv) => kv.split("=") as [string, string]).filter(([k, v]) => k && v));
          rest = rest.slice(end + 1).trim();
        } else break;
      }
      jobs.push({ prompt: rest, images: false, ...(mature ? { mature } : {}), ...(answers ? { answers } : {}), ...(review ? { review } : {}), ...(bundle ? { bundle } : {}), env: { ...env }, out });
      continue;
    }
    if (line.startsWith("[intake]")) {
      jobs.push({ prompt: line.slice(8).trim(), images: false, intakeOnly: true, env: { ...env }, out });
      continue;
    }
    const images = line.startsWith("[images]");
    jobs.push({ prompt: images ? line.slice(8).trim() : line, images, env: { ...env }, out });
  }
  return jobs;
}

const here = path.dirname(fileURLToPath(import.meta.url));
const round = (n: number, d = 4) => Math.round(n * 10 ** d) / 10 ** d;

function byModel(calls: CallRecord[]) {
  const out: Record<string, { calls: number; tokensIn: number; tokensOut: number; cachedIn: number; cacheWrite: number; usd: number; images: number }> = {};
  for (const c of calls) {
    const m = (out[c.model] ??= { calls: 0, tokensIn: 0, tokensOut: 0, cachedIn: 0, cacheWrite: 0, usd: 0, images: 0 });
    m.calls++;
    m.tokensIn += c.usage.tokensIn;
    m.tokensOut += c.usage.tokensOut;
    m.cachedIn += c.usage.cachedIn;
    m.cacheWrite += c.usage.cacheWrite;
    m.images += c.usage.images;
    m.usd = round(m.usd + c.usd);
  }
  return out;
}

async function runOne(job: Job, outDir: string) {
  const t0 = Date.now();
  const assetsDir = mkdtempSync(path.join(tmpdir(), "smoke-"));
  const env: Record<string, string | undefined> = { ...process.env, ...job.env };
  if (!job.images) env.PIPELINE_NO_IMAGES = "1";
  const progress: { t: number; stage: string; status: string; pct: number; note?: string }[] = [];
  const host: PipelineHost = {
    env,
    cdnBase: process.env.SAMPLE_LIBRARY_BASE ?? "https://d1zhf2wxpvvme5.cloudfront.net/lib",
    loadLibrary: async (): Promise<AssetManifest> => JSON.parse(await readFile(path.resolve(here, "../../../library/manifest.json"), "utf8")) as AssetManifest,
    putAsset: async (_g, name, bytes) => {
      await writeFile(path.join(assetsDir, name), bytes);
      return `assets/${name}`;
    },
    progress: async (u: ProgressUpdate) => void progress.push({ t: Date.now() - t0, stage: u.stage, status: u.status, pct: u.pct, ...(u.note ? { note: u.note } : {}) }),
    requestShots: async () => null,
  };
  const meter = new CostMeter();
  const intakeMeter = new CostMeter();
  const result: Record<string, unknown> = { prompt: job.prompt, images: job.images, env: job.env, startedAt: new Date(t0).toISOString() };
  try {
    const intake = await runIntakeWith(job.prompt, host, { meter: intakeMeter });
    result.intake = { ok: intake.ok, refusal: intake.refusal, summary: intake.summary, questions: intake.questions, cost: intake.cost, ...(intake.mature ? { mature: intake.mature } : {}) };
    const st = intake.state as { axes?: Record<string, unknown>; choice?: Record<string, string> } | null;
    if (st?.axes) result.axes = { genre: st.axes.genre, view: st.axes.view, combat: st.axes.combat, choice: st.choice };
    if (job.intakeOnly) {
      result.ok = intake.ok;
    } else if (!intake.ok) {
      result.ok = false;
      result.error = `refused: ${intake.refusal}`;
    } else {
      const input: PipelineInput = { jobId: "smoke", gameId: slug(job.prompt).slice(0, 24), prompt: job.prompt, answers: answersById(intake.state, job.answers), intake: intake.state, seed: 1234, ...(job.mature && intake.mature?.length ? { mature: true } : {}) };
      // The reviewed path, as the server's job runner takes it: plan, an optional change request, then build from the plan's state.
      let planState: unknown;
      if (job.review) {
        const tp = Date.now();
        let planned = await runPlanDetailed(input, host, { meter });
        const first = { ok: planned.ok, seconds: round((Date.now() - tp) / 1000, 1), plan: planned.plan };
        let revised: Record<string, unknown> | undefined;
        if (job.review.change && planned.ok) {
          const tr = Date.now();
          const again = await runPlanDetailed({ ...input, plan: { state: planned.state }, planChanges: [job.review.change] }, host, { meter });
          revised = { change: job.review.change, ok: again.ok, ...(again.refusal ? { refusal: again.refusal } : {}), seconds: round((Date.now() - tr) / 1000, 1), plan: again.plan };
          if (again.ok) planned = again;
        }
        planState = planned.state;
        result.review = { first, ...(revised ? { revised } : {}) };
      }
      const { output, debug } = await runPipelineDetailed(
        planState !== undefined ? { ...input, plan: { state: planState } } : input,
        host,
        { meter, log: (l) => console.log(`[${slug(job.prompt).slice(0, 24)}] ${l}`) },
      );
      const r = output.report;
      const errors = r.issues.filter((i) => i.severity === "error" && !i.fixed);
      const s = output.bundle.spec;
      result.ok = true;
      if (job.mature) result.mature = { confirmed: !!(intake.mature?.length), meta: s.meta.mature ?? false, themes: s.meta.themes ?? [], gore: s.look.gore ?? false };
      result.headline = {
        title: s.meta.title, view: s.meta.view, regions: s.regions.length, enemies: s.enemies.length, bosses: s.bosses.length, npcs: s.npcs.length,
        quests: s.quests.length, dialogueNodes: s.dialogues.reduce((n, d) => n + d.nodes.length, 0), rules: s.rules.length,
        checklist: `${r.checklist.filter((c) => c.pass).length}/${r.checklist.length}`,
      };
      if (s.open) result.systems = systemsOf(s);
      if (job.answers) result.answers = job.answers;
      result.timings = Object.fromEntries(Object.entries(debug.timings).map(([k, v]) => [k, round(v / 1000, 1)]));
      result.pipelineSeconds = round(debug.totalMs / 1000, 1);
      result.routing = debug.routing;
      result.repair = { rounds: debug.repair.rounds, degraded: debug.repair.degraded, compileRepairs: debug.repair.compileRepairs, ladder: debug.repair.ladder };
      result.verify = {
        ok: r.ok, playtests: r.playtests.length, errors: errors.map((i) => `${i.code} ${i.path}: ${i.message}`),
        warns: r.issues.filter((i) => i.severity === "warn").map((i) => `${i.code}${i.fixed ? " (fixed)" : ""} ${i.path}`),
        checklist: r.checklist,
      };
      result.notes = debug.notes;
      result.text = debug.text;
      result.cost = output.cost;
      result.spec = s;
      // The authoring sections (before the ladder changed anything), for scripts/replay.ts.
      result.sections = debug.sections;
      if (job.bundle) {
        const dir = job.out ? path.join(outDir, job.out) : outDir;
        await mkdir(dir, { recursive: true });
        await writeFile(path.join(dir, `${job.bundle}.bundle.json`), JSON.stringify(output.bundle, null, 1) + "\n");
        result.bundle = `${job.bundle}.bundle.json`;
      }
      result.slots = { resolved: Object.keys(output.bundle.assets.slots).length, generated: Object.values(output.bundle.assets.slots).filter((x) => x.url).length };
      if (job.example) {
        const dir = path.resolve(here, "../examples", job.example);
        await rm(dir, { recursive: true, force: true });
        await mkdir(path.join(dir, "assets"), { recursive: true });
        for (const f of readdirSync(assetsDir)) await copyFile(path.join(assetsDir, f), path.join(dir, "assets", f));
        await writeFile(path.join(dir, "bundle.json"), JSON.stringify(output.bundle, null, 1) + "\n");
        await writeFile(path.join(dir, "report.json"), JSON.stringify(output.report, null, 1) + "\n");
        await writeFile(path.join(dir, "intake.json"), JSON.stringify(result.intake, null, 1) + "\n");
        result.example = `examples/${job.example}`;
      }
    }
  } catch (err) {
    result.ok = false;
    result.error = String((err as Error)?.stack ?? err).slice(0, 3000);
    // A game that failed verification still has text worth reading.
    const detail = (err as { detail?: { spec?: unknown; notes?: string[]; text?: unknown; ladder?: unknown; issues?: string[]; sections?: unknown } }).detail;
    if (detail?.spec) result.spec = detail.spec;
    if (detail?.sections) result.sections = detail.sections;
    if (detail?.ladder) result.failure = { ladder: detail.ladder, issues: detail.issues };
    if (detail?.notes) result.notes = detail.notes;
    if (detail?.text) result.text = detail.text;
  }
  result.seconds = round((Date.now() - t0) / 1000, 1);
  const calls = [...intakeMeter.calls, ...meter.calls];
  result.calls = calls.map((c) => ({
    label: c.label, model: c.model, kind: c.kind, ok: c.ok, seconds: round(c.ms / 1000, 1), stop: c.stop,
    tokensIn: c.usage.tokensIn, tokensOut: c.usage.tokensOut, cachedIn: c.usage.cachedIn, cacheWrite: c.usage.cacheWrite,
    images: c.usage.images, usd: round(c.usd), ...(c.instructed ? { instructed: true } : {}), ...(c.note ? { note: c.note } : {}), ...(c.raw ? { raw: c.raw } : {}),
  }));
  result.byModel = byModel(calls);
  result.meterNotes = [...intakeMeter.notes, ...meter.notes];
  result.usd = round(meter.usd + intakeMeter.usd);
  result.progress = progress;
  const dir = job.out ? path.join(outDir, job.out) : outDir;
  await mkdir(dir, { recursive: true });
  const file = path.join(dir, `${job.intakeOnly ? "intake_" : ""}${slug(job.prompt).slice(0, 48)}.json`);
  await writeFile(file, JSON.stringify(result, null, 1) + "\n");
  const head = result.headline as Record<string, unknown> | undefined;
  const ax = result.axes as { genre?: string; combat?: string } | undefined;
  const tx = result.text as { comprehension?: { label: string; pass: boolean }[]; issuesBefore?: string[]; issuesAfter?: string[] } | undefined;
  const comp = tx?.comprehension?.length ? `, comprehension ${tx.comprehension.map((c) => `${c.label} ${c.pass ? "pass" : "FAIL"}`).join(" > ")}, text issues ${tx.issuesBefore?.length ?? 0} > ${tx.issuesAfter?.length ?? 0}` : "";
  const line = (job.intakeOnly
    ? `${job.prompt.slice(0, 60)}: intake genre ${ax?.genre}, combat ${ax?.combat}, questions ${(result.intake as { questions?: { id: string }[] })?.questions?.map((q) => q.id).join("/")}`
    : result.ok
    ? `${job.prompt.slice(0, 60)}: ${result.seconds}s, $${result.usd}, ${head?.regions} regions, ${head?.quests} quests, ${head?.dialogueNodes} nodes, checklist ${head?.checklist}, path ${(result.repair as { ladder: { path: string; fullRuns: number; seeds: number[] } }).ladder.path}${(result.repair as { ladder: { steps?: string[] } }).ladder.steps?.length ? ` [${(result.repair as { ladder: { steps: string[] } }).ladder.steps.join(">")}]` : ""}, authored regions ${(result.repair as { ladder: { authoredRegions?: number } }).ladder.authoredRegions} (${(result.repair as { ladder: { fullRuns: number } }).ladder.fullRuns} full runs, ${(result.repair as { ladder: { seeds: number[] } }).ladder.seeds.length} seeds), verify ok ${(result.verify as { ok: boolean }).ok}, playtests ${(result.verify as { playtests: number }).playtests}`
    : `${job.prompt.slice(0, 60)}: FAILED after ${result.seconds}s: ${String(result.error).split("\n")[0]}`) + comp;
  console.log(`::${result.ok ? "notice" : "error"} title=smoke::${line.replace(/\n/g, " ")}`);
  return result;
}

async function main() {
  const [reqFile, outDir, conc] = process.argv.slice(2);
  if (!reqFile || !outDir) throw new Error("usage: smoke.ts <request file> <results dir> [concurrency]");
  const jobs = parseRequest(await readFile(reqFile, "utf8"));
  await mkdir(outDir, { recursive: true });
  const limit = Math.max(1, Math.min(3, Number(conc) || 2));
  console.log(`smoke: ${jobs.length} prompts, ${limit} at a time, claude key ${process.env.ANTHROPIC_API_KEY ? "present" : "absent"}`);
  if (!jobs.length) return;
  const queue = [...jobs];
  const summary: unknown[] = [];
  await Promise.all(
    Array.from({ length: limit }, async () => {
      for (let j = queue.shift(); j; j = queue.shift()) {
        const r = await runOne(j, outDir);
        summary.push({ prompt: r.prompt, ok: r.ok, seconds: r.seconds, usd: r.usd, axes: r.axes, timings: r.timings, headline: r.headline, comprehension: (r.text as { comprehension?: unknown } | undefined)?.comprehension, error: r.error ? String(r.error).split("\n")[0] : undefined });
      }
    }),
  );
  await writeFile(path.join(jobs[0]?.out ? path.join(outDir, jobs[0].out) : outDir, "_summary.json"), JSON.stringify({ at: new Date().toISOString(), runs: summary }, null, 1) + "\n");
}

main().catch((err) => {
  console.log(`::error title=smoke::${String((err as Error)?.message ?? err)}`);
  process.exit(1);
});
