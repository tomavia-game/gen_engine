import { spawn, spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { cpus, totalmem } from "node:os";
import path from "node:path";
import { loadAllSuites } from "../src/suites/index";
import { SUBJECTS } from "../src/subjects";
import { argsOf, laneOf, nextRun, parseRequest, type RunLine } from "../src/request";
import { REPO } from "../src/store";

const gh = !!process.env.GITHUB_ACTIONS;
const say = (kind: "notice" | "error", line: string) => console.log(gh ? `::${kind} title=evals request::${line}` : `${kind}: ${line}`);

async function main() {
  const args = process.argv.slice(2).filter((a) => a !== "--");
  const file = args.find((a) => !a.startsWith("--"));
  if (!file) throw new Error("usage: request.ts <request file> [--run]");
  const suites = Object.fromEntries((await loadAllSuites()).map((s) => [s.id, s.items.map((i) => i.id)]));
  const { runs, jobs, errors, parallel = 1 } = parseRequest(readFileSync(path.resolve(file), "utf8"), { suites, subjects: SUBJECTS.map((s) => s.id) });
  for (const e of errors) say("error", `rejected ${e}`);
  if (!runs.length && !jobs.length) {
    say("notice", "no run lines in the request file; nothing to do");
    process.exit(errors.length ? 1 : 0);
  }
  if (!args.includes("--run")) {
    for (const r of runs) console.log(`line ${r.line}: eval ${argsOf(r).join(" ")}`);
    for (const j of jobs) console.log(`job ${j}`);
    process.exit(errors.length ? 1 : 0);
  }
  let failed = 0;
  say("notice", `${runs.length} runs, ${parallel} at a time, on ${cpus().length} cores and ${Math.round(totalmem() / 2 ** 30)} GB`);
  const waiting = [...runs];
  const busy = new Set<string>();
  const one = (r: RunLine) =>
    new Promise<void>((done) => {
      say("notice", `line ${r.line}: eval ${argsOf(r).join(" ")}`);
      const child = spawn("pnpm", ["--filter", "@gen/evals", "eval", ...argsOf(r)], { cwd: REPO, stdio: "inherit", shell: false });
      const end = (how: number | string | null) => {
        if (how !== 0) {
          failed++;
          say("error", `line ${r.line} (${r.suite} ${r.subject}) exited with ${how}`);
        }
        done();
      };
      child.on("error", (err) => end(String(err.message)));
      child.on("exit", (code, signal) => end(code ?? signal));
    });
  await new Promise<void>((allDone) => {
    const fill = () => {
      if (!waiting.length && !busy.size) return allDone();
      while (busy.size < parallel) {
        const r = nextRun(waiting, busy);
        if (!r) return;
        waiting.splice(waiting.indexOf(r), 1);
        busy.add(laneOf(r));
        void one(r).then(() => {
          busy.delete(laneOf(r));
          fill();
        });
      }
    };
    fill();
  });
  for (const j of jobs) {
    say("notice", `job ${j}`);
    const res = spawnSync("pnpm", ["--filter", "@gen/evals", "exec", "tsx", "scripts/job.ts", j], { cwd: REPO, stdio: "inherit", shell: false });
    if (res.status !== 0) {
      failed++;
      say("error", `job ${j} exited with ${res.status ?? res.signal}`);
    }
  }
  process.exit(failed || errors.length ? 1 : 0);
}

main().catch((err) => {
  say("error", String((err as Error)?.message ?? err));
  process.exit(1);
});
