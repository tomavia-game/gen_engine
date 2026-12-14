/**
 * Runs one suite for one subject and writes its result file.
 *
 * The file is rewritten after every item, so a run that is cut short keeps what it paid for
 * and `resume` continues it. A dry run uses fake models and a frozen clock: two dry runs of
 * the same inputs are identical except for `date`.
 */
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { CostMeter, createModels, type Models } from "@gen/pipeline";
import { realClock } from "@gen/pipeline/util/clock";
import type { ImageRequest, JsonRequest, VisionRequest } from "@gen/pipeline/providers/types";
import { SCHEMA_VERSION, type EvalItem, type EvalRun } from "./record";
import { summariseWith } from "./summary";
import { metricsOf } from "./catalogue";
import { REPO, readRun, roots, runFile, writeRun, type Roots } from "./store";
import { applyPriceStandIns, priced, providersOf, type SubjectDef } from "./subjects";
import { DRY_PROVENANCE, provenance, type Provenance } from "./provenance";
import type { DryReplies, Suite, SuiteContext, SuiteItem } from "./suite";

export interface RunOptions {
  reps?: number;
  /** Only these item ids (a partial run; the result says which). */
  items?: string[];
  dry?: boolean;
  /** Keep the finished items of an existing run file with the same id and run only the rest. */
  resume?: boolean;
  env?: Record<string, string | undefined>;
  roots?: Roots;
  /** ISO start time and commit; given by tests, read from the clock and git otherwise. */
  date?: string;
  commit?: string;
  /** Code and library the run depends on; read from git and the manifest otherwise (fixed strings in a dry run). */
  provenance?: Provenance;
  log?: (line: string) => void;
}

const round = (n: number, d: number) => Math.round(n * 10 ** d) / 10 ** d;

function commitOf(): string {
  try {
    return execFileSync("git", ["rev-parse", "HEAD"], { cwd: REPO, encoding: "utf8" }).trim();
  } catch {
    return "unknown";
  }
}

/** The fake router of a dry run: replies come from the suite, nothing is spent or recorded. */
function dryModels(replies: DryReplies): Models {
  const need = <T>(v: T | undefined, what: string): T => {
    if (!v) throw new Error(`dry run: the suite gave no fake ${what} reply`);
    return v;
  };
  return {
    json: async <T>(req: JsonRequest) => need(replies.json, "json")(req) as T,
    vision: async <T>(req: VisionRequest) => need(replies.json, "json")(req) as T,
    moderate: async () => ({ flagged: false, categories: [] }),
    image: async (req: ImageRequest) => need(replies.image, "image")(req),
    routing: () => ({ small: { provider: "openai", model: "dry" }, mid: { provider: "openai", model: "dry" }, top: { provider: "openai", model: "dry" }, image: "dry", imageFast: "dry", notes: [] }),
  };
}

/** Credentials a real run needs. Anthropic is refused outright without a key: the router would quietly use a stand-in. */
export function missingCredentials(subject: SubjectDef, env: Record<string, string | undefined>): string | undefined {
  const need = providersOf(subject);
  if (need.has("anthropic") && !(env.ANTHROPIC_API_KEY || env.ANTHROPIC_AUTH_TOKEN)) return "this subject needs Claude, which runs only in the evals workflow (push evals/request)";
  if (need.has("subq") && !env.SUBQ_API_KEY) return "this subject needs SUBQ_API_KEY (in the build workspace: SUBQ_API_KEY=proxy-injected)";
  if (need.has("openai") && !env.OPENAI_API_KEY) return "this subject needs OPENAI_API_KEY (in the build workspace: OPENAI_API_KEY=proxy-injected)";
  return undefined;
}

export async function runSuite(suite: Suite, subject: SubjectDef, opts: RunOptions = {}): Promise<{ run: EvalRun; file: string }> {
  const dry = !!opts.dry;
  applyPriceStandIns();
  const log = opts.log ?? (() => {});
  if (subject.kind !== suite.subjectKind) throw new Error(`suite "${suite.id}" measures ${suite.subjectKind} subjects; "${subject.id}" is a ${subject.kind}`);
  const baseEnv = opts.env ?? process.env;
  const env: Record<string, string | undefined> = { ...baseEnv, ...subject.env };
  for (const [k, v] of Object.entries(subject.env)) if (v === "") env[k] = undefined;
  if (!dry) {
    const missing = missingCredentials(subject, env);
    if (missing) throw new Error(missing);
  }
  const r = opts.roots ?? roots(dry, baseEnv);
  const reps = Math.max(1, opts.reps ?? suite.defaultReps);
  const wanted = opts.items?.length ? suite.items.filter((i) => opts.items!.includes(i.id)) : suite.items;
  if (!wanted.length) throw new Error(`no items to run; the suite has: ${suite.items.map((i) => i.id).join(", ")}`);
  const date = opts.date ?? new Date().toISOString();
  const commit = opts.commit ?? commitOf();
  const prov = opts.provenance ?? (dry ? DRY_PROVENANCE : provenance(REPO));
  const id = `${suite.id}--${subject.id}--${date.slice(0, 10).replace(/-/g, "")}-${commit.slice(0, 7)}`;
  const t0 = dry ? 0 : Date.now();
  const hash = createHash("sha256");
  for (const it of wanted) hash.update(`${it.id}\n${suite.inputOf?.(it, env) ?? it.input}\n`);

  const run: EvalRun = {
    schema: SCHEMA_VERSION, id, suite: suite.id,
    subject: { kind: subject.kind, id: subject.id, label: subject.label, provider: subject.provider, models: subject.models },
    commit, date, runner: dry ? "dry" : baseEnv.GITHUB_ACTIONS ? "actions" : "workspace",
    inputs: { items: wanted.map((i) => i.id), hash: hash.digest("hex"), seeds: suite.seeds, code: prov.code, library: prov.library, ...(prov.dirty ? { dirty: true } : {}) },
    reps, spendUsd: 0, seconds: 0, complete: false, items: [], summary: {}, notes: [], limits: [...suite.limits],
    ...(priced(subject) ? {} : { usdEstimated: true }),
  };
  if (!priced(subject)) run.notes.push("A model in this run has no list price in the pipeline's table; its dollars are an estimate at the rates of a priced model of the same tier (image models: the library's image model).");
  if (prov.dirty) run.notes.push("Run with uncommitted changes under packages/ or in the library manifest: the recorded code version does not describe exactly what ran, so this run is never ranked.");
  for (const n of suite.notes ?? []) run.notes.push(n);
  if (wanted.length < suite.items.length) run.limits.push(`A partial run: ${wanted.length} of the suite's ${suite.items.length} items.`);

  const file = path.join(r.results, runFile(run));
  const kept = new Map<string, EvalItem>();
  if (opts.resume && existsSync(file)) {
    const old = readRun(file);
    // Items made on other code or another library would mix two versions under one recorded one: run them again.
    const same = old.inputs.hash === run.inputs.hash && old.inputs.code === run.inputs.code && old.inputs.library === run.inputs.library;
    if (same) {
      for (const it of old.items) if (it.ok) kept.set(`${it.item}#${it.rep}`, it);
    } else {
      log("not resuming: the earlier file was written on other inputs, code or library");
    }
    if (kept.size) log(`resuming: ${kept.size} finished items kept`);
    run.date = old.date;
  }

  const sampleDir = path.join(r.samples, suite.id, subject.id);
  const rawDir = path.join(r.raw, suite.id, subject.id);
  const ctx: SuiteContext = {
    subject, dry, env, repo: REPO,
    now: () => (dry ? 0 : Date.now()),
    models: (meter: CostMeter, replies: DryReplies) => (dry ? dryModels(replies) : createModels({ env, meter, clock: realClock })),
    saveSample: async (name, bytes) => {
      await mkdir(sampleDir, { recursive: true });
      await writeFile(path.join(sampleDir, name), bytes);
      return `${r.samplesUrl}/${suite.id}/${subject.id}/${name}`;
    },
    saveRaw: async (name, bytes) => {
      const f = path.join(rawDir, name);
      await mkdir(path.dirname(f), { recursive: true });
      await writeFile(f, bytes);
      return f;
    },
    log,
  };

  const jobs: { item: SuiteItem; rep: number }[] = [];
  for (const item of wanted) for (let rep = 1; rep <= reps; rep++) jobs.push({ item, rep });
  const done: EvalItem[] = [];
  const order = (a: EvalItem, b: EvalItem) => run.inputs.items.indexOf(a.item) - run.inputs.items.indexOf(b.item) || a.rep - b.rep;
  const flush = async (complete: boolean) => {
    run.items = [...done].sort(order);
    run.summary = summariseWith([...metricsOf(suite.id), ...suite.metrics], run.items);
    run.spendUsd = round(run.items.reduce((s, i) => s + i.usd, 0), 4);
    run.seconds = dry ? 0 : round((Date.now() - t0) / 1000, 1);
    run.complete = complete;
    await writeRun(r.results, run);
  };

  const queue = [...jobs];
  const workers = Math.max(1, Math.min(dry ? 1 : suite.concurrency?.(subject) ?? 1, queue.length));
  await Promise.all(Array.from({ length: workers }, async () => {
    for (let job = queue.shift(); job; job = queue.shift()) {
      const key = `${job.item.id}#${job.rep}`;
      const old = kept.get(key);
      if (old) {
        done.push(old);
        continue;
      }
      const s0 = ctx.now();
      let it: EvalItem;
      try {
        const out = await suite.run(ctx, job.item, job.rep);
        it = { item: job.item.id, rep: job.rep, ...out, seconds: round(out.seconds ?? (ctx.now() - s0) / 1000, 2), usd: round(out.usd, 5) };
      } catch (err) {
        // A suite reports a model's failure as ok: false itself; reaching here is a crash in the harness or the product code.
        it = { item: job.item.id, rep: job.rep, ok: false, seconds: round((ctx.now() - s0) / 1000, 2), usd: 0, metrics: {}, error: `crashed: ${String((err as Error)?.stack ?? err).slice(0, 1500)}` };
      }
      done.push(it);
      log(`${key}: ${it.ok ? "ok" : "FAILED"} ${it.seconds}s $${it.usd}${it.error ? ` ${it.error.split("\n")[0]!.slice(0, 160)}` : ""}`);
      await flush(false);
    }
  }));
  const failed = done.filter((i) => !i.ok).length;
  if (failed) run.notes.push(`${failed} of ${done.length} items did not finish; they count as failures in "ok" and report no other metric unless the suite wrote one.`);
  await flush(true);
  return { run, file };
}
