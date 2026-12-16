/**
 * The fixed jobs of the evals workflow's request file ("@job <name>", src/request.ts JOBS). Each is a set
 * sequence of commands with nothing taken from the request but its name, so a pushed file cannot put
 * anything on a command line. They exist for measurements that are not one suite run:
 *
 *   gold-second   the match gold set's second labeller on the slots the newest list in evals/gold-relabel/
 *                 names (gold-second.ts --slots); rewrites gold/<game>.second.json and gold/agreement.json.
 *   refs-all      stream F's references measurement on today's code: a library pass (references off, the
 *                 OpenAI line-up, the side and top prompts, once each) that leaves its cards, then the `all`
 *                 arm (twice each) on that library. The `all` arm runs only when a card carries an ok human
 *                 verdict: without one it would measure art reuse only, as the first measurement did.
 *                 Results go to docs/feedback/streams/a-refs-measurement/<date>/.
 */
import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { JOBS, type JobName } from "../src/request";
import { REPO } from "../src/store";

const gh = !!process.env.GITHUB_ACTIONS;
const say = (kind: "notice" | "error", line: string) => console.log(gh ? `::${kind} title=evals job::${line}` : `${kind}: ${line}`);
const PKG = path.join(REPO, "packages/evals");

function run(args: string[], env: Record<string, string> = {}): boolean {
  const res = spawnSync("pnpm", args, { cwd: REPO, stdio: "inherit", shell: false, env: { ...process.env, ...env } });
  return res.status === 0;
}

function goldSecond(): boolean {
  const dir = path.join(REPO, "evals/gold-relabel");
  const lists = existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith(".json")).sort() : [];
  const newest = lists[lists.length - 1];
  if (!newest) {
    say("error", "no slot list in evals/gold-relabel/: write one with scripts/gold-diff.ts --json before the first labeller's relabel");
    return false;
  }
  say("notice", `second labeller on the slots of ${newest}`);
  return run(["--filter", "@gen/evals", "exec", "tsx", "scripts/gold-second.ts", "--slots", path.join(dir, newest)]);
}

/** The run file a games run left under an EVALS_DIR, copied to `to`; false when there is none. */
function keep(evalsDir: string, to: string): boolean {
  const dir = path.join(evalsDir, "runs/games");
  const f = existsSync(dir) ? readdirSync(dir).filter((x) => x.endsWith(".json")).sort().pop() : undefined;
  if (!f) return false;
  cpSync(path.join(dir, f), to);
  return true;
}

function refsAll(): boolean {
  const scratch = path.join(PKG, "out/refs");
  rmSync(scratch, { recursive: true, force: true });
  const cards = path.join(scratch, "cards");
  const date = new Date().toISOString().slice(0, 10);
  const out = path.join(REPO, "docs/feedback/streams/a-refs-measurement", date);
  mkdirSync(out, { recursive: true });
  // EVALS_JOB_DRY=1 walks the same steps with the suite's dry run (no model call), to try the job itself.
  const dry = process.env.EVALS_JOB_DRY === "1" ? ["--dry"] : [];
  const games = (reps: string) => ["--filter", "@gen/evals", "eval", "games", "--lineup", "openai", "--items", "side,top", "--reps", reps, ...dry];

  const libOk = run(games("1"), { EVALS_DIR: path.join(scratch, "library"), EVALS_REFS_SAVE: cards, PIPELINE_REFERENCES: "0" });
  keep(path.join(scratch, "library"), path.join(out, "library.json"));
  const files = existsSync(cards) ? readdirSync(cards).filter((f) => f.endsWith(".json")).sort() : [];
  if (files.length) cpSync(cards, path.join(out, "cards"), { recursive: true });
  const verdicts = files.map((f) => (JSON.parse(readFileSync(path.join(cards, f), "utf8")) as { outcome?: { human?: { verdict?: string } } }).outcome?.human?.verdict ?? "none");
  const ok = verdicts.filter((v) => v === "ok").length;
  const note = `library pass: ${files.length} cards, human verdicts: ${verdicts.join(", ") || "no cards"}`;
  say("notice", note);
  if (!ok) {
    writeFileSync(path.join(out, "NOT-RUN.txt"), `${note}\nNo card carries an ok human verdict, so set-ups would not be offered and the all arm was not run: it would measure art reuse only, which the measurement of 2026-12-14 already did.\n`);
    say("notice", "no card with an ok human verdict: the all arm was not run");
    return libOk;
  }
  const allOk = run(games("2"), { EVALS_DIR: path.join(scratch, "all"), EVALS_REFS: cards, PIPELINE_REFERENCES: "all" });
  keep(path.join(scratch, "all"), path.join(out, "all.json"));
  return libOk && allOk;
}

const name = process.argv.slice(2).filter((a) => a !== "--")[0] as JobName | undefined;
if (!name || !(JOBS as readonly string[]).includes(name)) {
  say("error", `usage: job.ts <${JOBS.join("|")}>`);
  process.exit(1);
}
process.exit((name === "gold-second" ? goldSecond() : refsAll()) ? 0 : 1);
