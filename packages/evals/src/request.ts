/**
 * The request file of the evals workflow (`evals/request`): one run per line,
 *
 *   <suite> <model or line-up> [--reps N] [--items a,b]
 *
 * or one of the fixed jobs (`JOBS`), each a set sequence of commands with no arguments of its own,
 *
 *   @job <name>
 *
 * with `#` comments and blank lines ignored. Each line becomes an argument list for the eval
 * command; it is checked word by word against the known suites, subjects and item ids, and
 * anything else is rejected, because the line comes from a pushed file and ends up on a command
 * line. Nothing here ever goes through a shell.
 */
export interface RunLine {
  /** 1-based line number in the request file. */
  line: number;
  suite: string;
  subject: string;
  reps?: number;
  items?: string[];
}

export interface Known {
  /** Suite id to the item ids it has. */
  suites: Record<string, string[]>;
  /** Subject ids (a line-up may also be named without its "lineup-" prefix). */
  subjects: string[];
}

export const MAX_REPS = 5;

/**
 * Fixed jobs a request may name with "@job <name>" (scripts/job.ts runs them; nothing of the line reaches a command):
 * gold-second: the match gold set's second labeller on the slots of the newest list in evals/gold-relabel/.
 * refs-all: the references measurement's library pass and, when a card has an ok human verdict, its `all` arm.
 */
export const JOBS = ["gold-second", "refs-all"] as const;
export type JobName = (typeof JOBS)[number];
const WORD = /^[a-z0-9][a-z0-9.-]*$/;

export function parseRequest(text: string, known: Known): { runs: RunLine[]; jobs: JobName[]; errors: string[] } {
  const runs: RunLine[] = [];
  const jobs: JobName[] = [];
  const errors: string[] = [];
  text.split("\n").forEach((raw, i) => {
    const n = i + 1;
    const line = raw.trim();
    if (!line || line.startsWith("#")) return;
    // "@branch <name>" says which branch the request is for; the workflow reads it, and it is not a run.
    if (/^@branch\s+\S+$/.test(line)) return;
    const bad = (why: string) => void errors.push(`line ${n}: ${why}`);
    const job = /^@job\s+(\S+)$/.exec(line)?.[1];
    if (job !== undefined) {
      if (!(JOBS as readonly string[]).includes(job)) return bad(`unknown job "${job.slice(0, 40)}"; known: ${JOBS.join(", ")}`);
      if (!jobs.includes(job as JobName)) jobs.push(job as JobName);
      return;
    }
    const words = line.split(/\s+/);
    // Every word is plain lower-case text, a flag, or a number list: no quotes, semicolons, pipes or dollar signs.
    const odd = words.find((w) => !WORD.test(w) && !/^--(reps|items)$/.test(w) && !/^[a-z0-9-]+(,[a-z0-9-]+)*$/.test(w));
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
      if (flag === "--reps") {
        const r = Number(value);
        if (!value || !/^\d+$/.test(value) || r < 1 || r > MAX_REPS) return bad(`--reps takes a whole number from 1 to ${MAX_REPS}`);
        run.reps = r;
      } else if (flag === "--items") {
        const items = (value ?? "").split(",").filter(Boolean);
        const unknown = items.filter((it) => !known.suites[suite]!.includes(it));
        if (!items.length || unknown.length) return bad(`--items must name items of ${suite}: ${known.suites[suite]!.join(", ")}`);
        run.items = items;
      } else return bad(`unknown option "${flag}"; only --reps N and --items a,b`);
    }
    runs.push(run);
  });
  return { runs, jobs, errors };
}

/** The eval command's arguments for one run line (after `eval`). */
export function argsOf(run: RunLine): string[] {
  return [run.suite, "--model", run.subject, ...(run.reps ? ["--reps", String(run.reps)] : []), ...(run.items ? ["--items", run.items.join(",")] : [])];
}
