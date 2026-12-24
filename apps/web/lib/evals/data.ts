import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { EvalIndex, EvalRun, SCHEMA_VERSION, SUITE_IDS, type IndexEntry, type SuiteInfo } from "@gen/evals/record";
import type { Agreement } from "./facts";
import type { ExpectedSubject } from "./rank";
import expectedJson from "./subjects.json";

export interface EvalData {
  index: EvalIndex;
  present: boolean;
  dir: string;
}

const EMPTY: EvalIndex = { schema: SCHEMA_VERSION, suites: [], runs: [], totalSpendUsd: 0 };

// bundle: `turbopackIgnore` keeps Turbopack from tracing the whole project for these dynamic paths.
export function evalsDir(): string {
  return path.resolve(/*turbopackIgnore: true*/ process.env.EVALS_DIR ?? path.resolve(/*turbopackIgnore: true*/ process.cwd(), "../../evals"));
}

let cached: EvalData | undefined;
const runCache = new Map<string, EvalRun>();

export function loadEvals(): EvalData {
  const dir = evalsDir();
  if (cached && cached.dir === dir) return cached;
  runCache.clear();
  const file = path.join(/*turbopackIgnore: true*/ dir, "index.json");
  if (!existsSync(file)) {
    cached = { index: EMPTY, present: false, dir };
    return cached;
  }
  const parsed = EvalIndex.safeParse(JSON.parse(readFileSync(file, "utf8")));
  if (!parsed.success) throw new Error(`evals: ${file} does not match the EvalIndex schema: ${parsed.error.message}`);
  cached = { index: parsed.data, present: true, dir };
  return cached;
}

export function loadRun(entry: Pick<IndexEntry, "id" | "file">): EvalRun {
  const hit = runCache.get(entry.id);
  if (hit) return hit;
  const { dir } = loadEvals();
  const file = path.join(/*turbopackIgnore: true*/ dir, entry.file);
  if (!existsSync(file)) throw new Error(`evals: index.json lists ${entry.file}, which is missing under ${dir}`);
  const parsed = EvalRun.safeParse(JSON.parse(readFileSync(file, "utf8")));
  if (!parsed.success) throw new Error(`evals: ${file} does not match the EvalRun schema: ${parsed.error.message}`);
  runCache.set(entry.id, parsed.data);
  return parsed.data;
}

export function loadAgreement(): Agreement | undefined {
  const file = path.resolve(/*turbopackIgnore: true*/ process.cwd(), "../../packages/evals/src/suites/match/gold/agreement.json");
  if (!existsSync(file)) return undefined;
  const raw = JSON.parse(readFileSync(file, "utf8")) as Partial<Agreement>;
  const o = raw.overall;
  if (typeof raw.first !== "string" || typeof raw.second !== "string" || !o || typeof o.overlap !== "number" || typeof o.kappa !== "number" || typeof o.slots !== "number") return undefined;
  return { first: raw.first, second: raw.second, overall: { slots: o.slots, overlap: o.overlap, kappa: o.kappa } };
}

export const ALL_SUITE_IDS: readonly string[] = SUITE_IDS;

export function suiteInfo(id: string): SuiteInfo | undefined {
  return loadEvals().index.suites.find((s) => s.id === id);
}

export function expectedSubjects(): ExpectedSubject[] {
  return expectedJson as unknown as ExpectedSubject[];
}

export interface SubjectRef extends ExpectedSubject {
  hasRuns: boolean;
}

export function allSubjects(): SubjectRef[] {
  const out = new Map<string, SubjectRef>();
  for (const r of loadEvals().index.runs) {
    if (!out.has(r.subject.id)) out.set(r.subject.id, { ...r.subject, hasRuns: true });
  }
  for (const s of expectedSubjects()) if (!out.has(s.id)) out.set(s.id, { ...s, hasRuns: false });
  return [...out.values()];
}
