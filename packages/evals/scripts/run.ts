/**
 * Runs one suite for one model (or line-up) and writes one result file, then rebuilds the index.
 *
 *   pnpm --filter @gen/evals eval <suite> --model <id> [--reps N] [--items a,b] [--resume] [--dry]
 *   pnpm --filter @gen/evals eval list
 *
 * Results: evals/runs/<suite>/<model>--<date>-<commit>.json and evals/index.json (a dry run writes
 * to packages/evals/out/dry instead, with fake models, and spends nothing). EVALS_DIR moves both.
 * In the build workspace run paid suites with OPENAI_API_KEY=proxy-injected SUBQ_API_KEY=proxy-injected.
 */
import { loadAllSuites, loadSuite } from "../src/suites/index";
import { runSuite } from "../src/runner";
import { roots, writeIndex } from "../src/store";
import { findSubject, SUBJECTS } from "../src/subjects";

async function main() {
  const args = process.argv.slice(2).filter((a) => a !== "--");
  const flag = (name: string) => {
    const i = args.indexOf(`--${name}`);
    return i < 0 ? undefined : args[i + 1];
  };
  const has = (name: string) => args.includes(`--${name}`);
  const suiteId = args[0];
  if (!suiteId || suiteId === "list") {
    for (const s of await loadAllSuites()) console.log(`${s.id} (${s.subjectKind}): ${s.items.length} items, ${s.defaultReps} reps by default. ${s.title}`);
    console.log(`subjects: ${SUBJECTS.map((s) => `${s.id} [${s.kind}]`).join(", ")}`);
    return;
  }
  const model = flag("model") ?? flag("lineup");
  if (!model) throw new Error("usage: eval <suite> --model <id> [--reps N] [--items a,b] [--resume] [--dry]");
  const suite = await loadSuite(suiteId);
  const dry = has("dry");
  const { run, file } = await runSuite(suite, findSubject(model), {
    dry, resume: has("resume"),
    ...(flag("reps") ? { reps: Number(flag("reps")) } : {}),
    ...(flag("items") ? { items: flag("items")!.split(",") } : {}),
    log: (l) => console.log(`[${suiteId} ${model}] ${l}`),
  });
  await writeIndex(roots(dry).results, await loadAllSuites());
  const ok = run.items.filter((i) => i.ok).length;
  const line = `${run.suite} ${run.subject.id}: ${ok}/${run.items.length} ok, ${run.seconds}s, $${run.spendUsd}${run.usdEstimated ? " (estimated)" : ""} -> ${file}`;
  console.log(process.env.GITHUB_ACTIONS ? `::notice title=evals::${line}` : line);
}

main().catch((err) => {
  console.log(`${process.env.GITHUB_ACTIONS ? "::error title=evals::" : ""}${String((err as Error)?.message ?? err)}`);
  process.exit(1);
});
