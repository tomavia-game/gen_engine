/**
 * Blind judging of what code cannot measure (docs/feedback/streams/a-evals.md, "Judged scores").
 *
 *   pnpm --filter @gen/evals judge pack <suite>             writes evals/judged/packets/<suite>/ and the key in evals/judged/keys/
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
// Packets, the key and the judges' answers are kept with the results, so a judged number can be traced to what was shown and said.
const out = path.join(r.results, "judged");
const keyFile = path.join(out, "keys", `${suite}.json`);
const newest = () => {
  const latest = new Map<string, ReturnType<typeof listRuns>[number]>();
  // Newest by the run's own date, then id: file names sort by commit hash, which says nothing about time.
  const stamp = (x: { date: string; id: string }) => `${x.date}|${x.id}`;
  for (const run of listRuns(r.results)) {
    if (run.suite !== suite || !run.complete) continue;
    const cur = latest.get(run.subject.id);
    if (!cur || stamp(run) > stamp(cur)) latest.set(run.subject.id, run);
  }
  return [...latest.values()];
};

if (cmd === "pack") {
  const s = await loadSuite(suite);
  // The brief a judge reads is exactly what the model was asked.
  const briefs = Object.fromEntries(s.items.map((i) => [i.id, i.input]));
  // Style references for image briefs: three library pictures of the same kind, always the same three.
  const manifest = JSON.parse(await readFile(path.join(REPO, "library/manifest.json"), "utf8")) as { assets: { id: string; kind: string; file: string }[] };
  const kindOf = new Map<string, string>();
  for (const run of newest()) for (const it of run.items) if (it.flags?.kind) kindOf.set(it.item, it.flags.kind);
  const refs = suite !== "image-gen" ? undefined : (item: string) => {
    const pool = manifest.assets.filter((a) => a.kind === kindOf.get(item)).sort((a, b) => a.id.localeCompare(b.id));
    return [0.2, 0.5, 0.8].map((f) => pool[Math.floor(pool.length * f)]).filter((a) => !!a).map((a) => path.join(REPO, "library", a!.file));
  };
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
