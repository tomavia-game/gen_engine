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
  if (!model) throw new Error("usage: eval <suite> --model <id> [--reps N] [--items a,b] [--resume] [--extend] [--minutes N] [--dry]");
  const suite = await loadSuite(suiteId);
  const dry = has("dry");
  const stopAt = flag("minutes") ? Date.now() + Number(flag("minutes")) * 60_000 : process.env.EVAL_STOP_AT ? Number(process.env.EVAL_STOP_AT) : undefined;
  const { run, file, left } = await runSuite(suite, findSubject(model), {
    dry, resume: has("resume"), extend: has("extend"), ...(stopAt ? { stopAt } : {}),
    ...(flag("reps") ? { reps: Number(flag("reps")) } : {}),
    ...(flag("items") ? { items: flag("items")!.split(",") } : {}),
    log: (l) => console.log(`[${suiteId} ${model}] ${l}`),
  });
  await writeIndex(roots(dry).results, await loadAllSuites());
  const ok = run.items.filter((i) => i.ok).length;
  const line = `${run.suite} ${run.subject.id}: ${ok}/${run.items.length} ok, ${run.seconds}s, $${run.spendUsd}${run.usdEstimated ? " (estimated)" : ""}${left ? `, out of time with ${left} results to go (the same line with --extend goes on)` : ""} -> ${file}`;
  console.log(process.env.GITHUB_ACTIONS ? `::notice title=evals::${line}` : line);
}

main().catch((err) => {
  console.log(`${process.env.GITHUB_ACTIONS ? "::error title=evals::" : ""}${String((err as Error)?.message ?? err)}`);
  process.exit(1);
});
