/**
 * Blind judging of what code cannot measure (docs/feedback/streams/a-evals.md, "Judged scores").
 *
 *   pnpm --filter @gen/evals judge pack <suite>             writes packages/evals/out/judge/packets/<suite>/ and the key beside it
 *   pnpm --filter @gen/evals judge merge <suite> <answers.json> [<answers.json> ...]
 *
 * Between the two, each judge (a Fable sub-agent) is pointed at the packet folder and the rubric and
 * writes one answers file. Only the newest complete run of each subject is packed.
 */
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { SUITE_IDS, type SuiteId } from "../src/record";
import { listRuns, REPO, roots, writeIndex, writeRun } from "../src/store";
import { loadAllSuites, loadSuite } from "../src/suites/index";
import { merge, pack, readAnswers, type PacketKey } from "../src/judge/packets";
import { RUBRIC } from "../src/judge/rubric";

const [cmd, suiteId, ...rest] = process.argv.slice(2).filter((a) => a !== "--");
if (!cmd || !SUITE_IDS.includes(suiteId as SuiteId) || !RUBRIC[suiteId as SuiteId]) throw new Error(`usage: judge pack|merge <${Object.keys(RUBRIC).join("|")}> [answers...]`);
const suite = suiteId as SuiteId;
const r = roots(false);
const out = path.join(REPO, "packages/evals/out/judge");
const keyFile = path.join(out, "keys", `${suite}.json`);
const newest = () => {
  const latest = new Map<string, ReturnType<typeof listRuns>[number]>();
  for (const run of listRuns(r.results)) if (run.suite === suite && run.complete) latest.set(run.subject.id, run);
  return [...latest.values()];
};

if (cmd === "pack") {
  const s = await loadSuite(suite);
  const briefs = Object.fromEntries(s.items.map((i) => [i.id, (i as { brief?: string }).brief ?? i.label]));
  const refs = (s as { references?: (item: string) => string[] }).references;
  const key = await pack({ suite, runs: newest(), briefs, sampleFile: (p) => path.join(r.samples, p.slice(r.samplesUrl.length + 1)), ...(refs ? { references: refs } : {}), outDir: path.join(out, "packets") });
  await mkdir(path.dirname(keyFile), { recursive: true });
  await writeFile(keyFile, JSON.stringify(key, null, 1));
  console.log(`packed ${Object.keys(key.folders).length} folders into ${path.join(out, "packets", suite)}; key (not for judges): ${keyFile}`);
} else if (cmd === "merge") {
  const key = JSON.parse(await readFile(keyFile, "utf8")) as PacketKey;
  const merged = merge(newest(), key, await readAnswers(rest));
  for (const run of merged.runs) await writeRun(r.results, run);
  await writeIndex(r.results, await loadAllSuites());
  for (const line of merged.ignored) console.log(`ignored: ${line}`);
  console.log(`merged ${rest.length} judges into ${merged.runs.length} runs`);
} else throw new Error(`unknown command "${cmd}"`);
