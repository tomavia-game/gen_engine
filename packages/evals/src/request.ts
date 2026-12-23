export interface RunLine {
  line: number;
  suite: string;
  subject: string;
  reps?: number;
  items?: string[];
  extend?: boolean;
}

export interface Known {
  suites: Record<string, string[]>;
  subjects: string[];
}

export const MAX_REPS = 5;
export const MAX_PARALLEL = 5;
export const MAX_MINUTES = 50;

export const JOBS = ["gold-second", "refs-all"] as const;
export type JobName = (typeof JOBS)[number];
const WORD = /^[a-z0-9][a-z0-9.-]*$/;

export function parseRequest(text: string, known: Known): { runs: RunLine[]; jobs: JobName[]; errors: string[]; parallel?: number; minutes?: number } {
  const runs: RunLine[] = [];
  const jobs: JobName[] = [];
  const errors: string[] = [];
  let parallel: number | undefined;
  let minutes: number | undefined;
  text.split("\n").forEach((raw, i) => {
    const n = i + 1;
    const line = raw.trim();
    if (!line || line.startsWith("#")) return;
    if (/^@branch\s+\S+$/.test(line)) return;
    const bad = (why: string) => void errors.push(`line ${n}: ${why}`);
    const lanes = /^@parallel\s+(\S+)$/.exec(line)?.[1];
    if (lanes !== undefined) {
      if (!/^\d+$/.test(lanes) || Number(lanes) < 1 || Number(lanes) > MAX_PARALLEL) return bad(`@parallel takes a whole number from 1 to ${MAX_PARALLEL}`);
      parallel = Number(lanes);
      return;
    }
    const box = /^@minutes\s+(\S+)$/.exec(line)?.[1];
    if (box !== undefined) {
      if (!/^\d+$/.test(box) || Number(box) < 1 || Number(box) > MAX_MINUTES) return bad(`@minutes takes a whole number from 1 to ${MAX_MINUTES}`);
      minutes = Number(box);
      return;
    }
    const job = /^@job\s+(\S+)$/.exec(line)?.[1];
    if (job !== undefined) {
      if (!(JOBS as readonly string[]).includes(job)) return bad(`unknown job "${job.slice(0, 40)}"; known: ${JOBS.join(", ")}`);
      if (!jobs.includes(job as JobName)) jobs.push(job as JobName);
      return;
    }
    const words = line.split(/\s+/);
    const odd = words.find((w) => !WORD.test(w) && !/^--(reps|items|extend)$/.test(w) && !/^[a-z0-9_-]+(,[a-z0-9_-]+)*$/.test(w));
    if (odd !== undefined) return bad(`"${odd.slice(0, 40)}" is not a suite, model, flag or item list`);
    const [suite, subjectWord, ...rest] = words;
    if (!suite || !(suite in known.suites)) return bad(`unknown suite "${suite}"; known: ${Object.keys(known.suites).join(", ")}`);
    if (!subjectWord) return bad("no model or line-up");
    const subject = known.subjects.find((s) => s === subjectWord || s === `lineup-${subjectWord}`);
    if (!subject) return bad(`unknown model or line-up "${subjectWord}"`);
    const run: RunLine = { line: n, suite, subject };
    for (let k = 0; k < rest.length; k += 2) {
      const flag = rest[k]!;
      const value = rest[k + 1];
      if (flag === "--extend") {
        run.extend = true;
        k -= 1;
      } else if (flag === "--reps") {
        const r = Number(value);
        if (!value || !/^\d+$/.test(value) || r < 1 || r > MAX_REPS) return bad(`--reps takes a whole number from 1 to ${MAX_REPS}`);
        run.reps = r;
      } else if (flag === "--items") {
        const items = (value ?? "").split(",").filter(Boolean);
        const unknown = items.filter((it) => !known.suites[suite]!.includes(it));
        if (!items.length || unknown.length) return bad(`--items must name items of ${suite}: ${known.suites[suite]!.join(", ")}`);
        run.items = items;
      } else return bad(`unknown option "${flag}"; only --reps N, --items a,b and --extend`);
    }
    runs.push(run);
  });
  return { runs, jobs, errors, ...(parallel ? { parallel } : {}), ...(minutes ? { minutes } : {}) };
}

export const laneOf = (run: RunLine) => `${run.suite} ${run.subject}`;

export function nextRun(waiting: RunLine[], busy: ReadonlySet<string>): RunLine | undefined {
  return waiting.find((r) => !busy.has(laneOf(r)));
}

export function argsOf(run: RunLine): string[] {
  return [run.suite, "--model", run.subject, ...(run.reps ? ["--reps", String(run.reps)] : []), ...(run.items ? ["--items", run.items.join(",")] : []), ...(run.extend ? ["--extend"] : [])];
}
