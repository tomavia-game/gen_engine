/** Reading and writing result files and the index. The only module that knows where results live. */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { EvalIndex, EvalRun, SCHEMA_VERSION, SUITE_IDS, type IndexEntry, type SuiteId, type SuiteInfo } from "./record";
import { metricsOf, shippedOnlyDefs } from "./catalogue";
import { withCommonStats } from "./common";
import type { Suite } from "./suite";

export const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");

export interface Roots {
  /** Where run files and index.json go: `evals/` in the repository, or a scratch folder for dry runs. */
  results: string;
  /** Where samples the site serves go, and the URL prefix they are served under. */
  samples: string;
  samplesUrl: string;
  /** Raw outputs (full-size images, model replies) for judges and debugging. Never committed. */
  raw: string;
}

export function roots(dry: boolean, env: Record<string, string | undefined> = process.env): Roots {
  const scratch = path.join(REPO, "packages/evals/out");
  if (dry || env.EVALS_DIR) {
    const results = env.EVALS_DIR ? path.resolve(env.EVALS_DIR) : path.join(scratch, "dry");
    return { results, samples: path.join(results, "samples"), samplesUrl: "/eval-samples", raw: path.join(results, "raw") };
  }
  return { results: path.join(REPO, "evals"), samples: path.join(REPO, "apps/web/public/eval-samples"), samplesUrl: "/eval-samples", raw: path.join(scratch, "raw") };
}

export const runFile = (run: Pick<EvalRun, "id" | "suite">) => `runs/${run.suite}/${run.id.slice(run.suite.length + 2)}.json`;

const json = (v: unknown) => JSON.stringify(v, null, 1) + "\n";

export async function writeRun(root: string, run: EvalRun): Promise<string> {
  const file = path.join(root, runFile(run));
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, json(EvalRun.parse(run)));
  return file;
}

export function readRun(file: string): EvalRun {
  return EvalRun.parse(JSON.parse(readFileSync(file, "utf8")));
}

export function listRuns(root: string): EvalRun[] {
  const out: EvalRun[] = [];
  for (const suite of SUITE_IDS) {
    const dir = path.join(root, "runs", suite);
    if (!existsSync(dir)) continue;
    for (const f of readdirSync(dir).sort()) if (f.endsWith(".json")) out.push(readRun(path.join(dir, f)));
  }
  return out;
}

export const suiteInfo = (s: Suite): SuiteInfo => ({
  id: s.id, title: s.title, about: s.about, subjectKind: s.subjectKind,
  items: s.items.map((i) => ({ id: i.id, label: i.label })), metrics: metricsOf(s.id), limits: s.limits,
});

/** The index is a pure function of the run files and the suites: no clock, sorted, so rebuilding it changes nothing. */
export function buildIndex(runs: EvalRun[], suites: Suite[]): EvalIndex {
  const sorted = [...runs].sort((a, b) => a.suite.localeCompare(b.suite) || a.subject.id.localeCompare(b.subject.id) || a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
  const newest = new Map<string, string>();
  for (const r of sorted) if (r.complete) newest.set(`${r.suite}|${r.subject.id}`, r.id);
  const entries: IndexEntry[] = sorted.map((r) => ({
    id: r.id, file: runFile(r), suite: r.suite, subject: r.subject, date: r.date, commit: r.commit,
    ...(r.inputs.code !== undefined ? { code: r.inputs.code } : {}), ...(r.inputs.library !== undefined ? { library: r.inputs.library } : {}), ...(r.inputs.dirty ? { dirty: true } : {}),
    runner: r.runner, reps: r.reps,
    items: r.items.length, okItems: r.items.filter((i) => i.ok).length, spendUsd: r.spendUsd, ...(r.usdEstimated ? { usdEstimated: true } : {}),
    latest: newest.get(`${r.suite}|${r.subject.id}`) === r.id, summary: r.summary,
  }));
  // Shipped-only columns over the games every compared line-up shipped: a cross-run quantity, so it lives in the
  // index only and the run files stay as they were written.
  const items = new Map(runs.map((r) => [r.id, r.items]));
  const withCommon = withCommonStats(entries, (e) => items.get(e.id) ?? [], (suite) => shippedOnlyDefs(suite as SuiteId));
  return EvalIndex.parse({
    schema: SCHEMA_VERSION,
    suites: suites.map(suiteInfo),
    runs: withCommon,
    totalSpendUsd: Math.round(runs.reduce((s, r) => s + r.spendUsd, 0) * 1e4) / 1e4,
  });
}

export async function writeIndex(root: string, suites: Suite[]): Promise<EvalIndex> {
  const index = buildIndex(listRuns(root), suites);
  await mkdir(root, { recursive: true });
  await writeFile(path.join(root, "index.json"), json(index));
  return index;
}
