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
 * that prompt (otherwise images are off). A line "@env KEY=VALUE" sets an env
 * override for the prompts after it (e.g. "@env MODEL_TOP=anthropic:claude-opus-5-5").
 *
 * Every prompt also emits a GitHub annotation (notice or error) with its
 * headline numbers, so a run can be read from the check-run annotations.
 * Secrets are never printed: only model ids, usage and outputs are written.
 */
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import type { AssetManifest, PipelineHost, ProgressUpdate } from "@gen/spec";
import { runPipelineDetailed } from "../src/index";
import { intake as runIntakeWith } from "../src/stages/intake";
import { CostMeter, type CallRecord } from "../src/providers/cost";
import { slug } from "../src/util/text";

interface Job {
  prompt: string;
  images: boolean;
  env: Record<string, string>;
}

function parseRequest(text: string): Job[] {
  const jobs: Job[] = [];
  let env: Record<string, string> = {};
  for (const raw of text.split("\n")) {
    const line = raw.trim();
    // "@probe [model]" is handled by the workflow's schema-probe step.
    if (!line || line.startsWith("#") || line.startsWith("@probe")) continue;
    if (line.startsWith("@env ")) {
      const [k, ...v] = line.slice(5).split("=");
      env = { ...env, [k!.trim()]: v.join("=").trim() };
      continue;
    }
    const images = line.startsWith("[images]");
    jobs.push({ prompt: images ? line.slice(8).trim() : line, images, env: { ...env } });
  }
  return jobs;
}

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
    cdnBase: "",
    loadLibrary: async (): Promise<AssetManifest> => ({ version: 1, style: "", generatedAt: "", assets: [] }),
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
    result.intake = { ok: intake.ok, refusal: intake.refusal, summary: intake.summary, questions: intake.questions, cost: intake.cost };
    if (!intake.ok) {
      result.ok = false;
      result.error = `refused: ${intake.refusal}`;
    } else {
      const { output, debug } = await runPipelineDetailed(
        { jobId: "smoke", gameId: slug(job.prompt).slice(0, 24), prompt: job.prompt, answers: {}, intake: intake.state, seed: 1234 },
        host,
        { meter, log: (l) => console.log(`[${slug(job.prompt).slice(0, 24)}] ${l}`) },
      );
      const r = output.report;
      const errors = r.issues.filter((i) => i.severity === "error" && !i.fixed);
      const s = output.bundle.spec;
      result.ok = true;
      result.headline = {
        title: s.meta.title, view: s.meta.view, regions: s.regions.length, enemies: s.enemies.length, bosses: s.bosses.length, npcs: s.npcs.length,
        quests: s.quests.length, dialogueNodes: s.dialogues.reduce((n, d) => n + d.nodes.length, 0), rules: s.rules.length,
        checklist: `${r.checklist.filter((c) => c.pass).length}/${r.checklist.length}`,
      };
      result.timings = Object.fromEntries(Object.entries(debug.timings).map(([k, v]) => [k, round(v / 1000, 1)]));
      result.pipelineSeconds = round(debug.totalMs / 1000, 1);
      result.routing = debug.routing;
      result.repair = { rounds: debug.repair.rounds, degraded: debug.repair.degraded, compileRepairs: debug.repair.compileRepairs };
      result.verify = {
        ok: r.ok, playtests: r.playtests.length, errors: errors.map((i) => `${i.code} ${i.path}: ${i.message}`),
        warns: r.issues.filter((i) => i.severity === "warn").map((i) => `${i.code}${i.fixed ? " (fixed)" : ""} ${i.path}`),
        checklist: r.checklist,
      };
      result.notes = debug.notes;
      result.cost = output.cost;
      result.spec = s;
    }
  } catch (err) {
    result.ok = false;
    result.error = String((err as Error)?.stack ?? err).slice(0, 3000);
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
  const file = path.join(outDir, `${slug(job.prompt).slice(0, 48)}.json`);
  await writeFile(file, JSON.stringify(result, null, 1) + "\n");
  const head = result.headline as Record<string, unknown> | undefined;
  const line = result.ok
    ? `${job.prompt.slice(0, 60)}: ${result.seconds}s, $${result.usd}, ${head?.regions} regions, ${head?.quests} quests, ${head?.dialogueNodes} nodes, checklist ${head?.checklist}, repair rounds ${(result.repair as { rounds: number }).rounds}, verify ok ${(result.verify as { ok: boolean }).ok}`
    : `${job.prompt.slice(0, 60)}: FAILED after ${result.seconds}s: ${String(result.error).split("\n")[0]}`;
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
  const queue = [...jobs];
  const summary: unknown[] = [];
  await Promise.all(
    Array.from({ length: limit }, async () => {
      for (let j = queue.shift(); j; j = queue.shift()) {
        const r = await runOne(j, outDir);
        summary.push({ prompt: r.prompt, ok: r.ok, seconds: r.seconds, usd: r.usd, timings: r.timings, headline: r.headline, error: r.error ? String(r.error).split("\n")[0] : undefined });
      }
    }),
  );
  await writeFile(path.join(outDir, "_summary.json"), JSON.stringify({ at: new Date().toISOString(), runs: summary }, null, 1) + "\n");
}

main().catch((err) => {
  console.log(`::error title=smoke::${String((err as Error)?.message ?? err)}`);
  process.exit(1);
});
