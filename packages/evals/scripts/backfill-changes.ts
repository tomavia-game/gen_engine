/**
 * Adds the `changesTold` column to a finished games run from its raw records, without a model call:
 *
 *   pnpm --filter @gen/evals exec tsx scripts/backfill-changes.ts <run file> <raw dir> [--date yyyy-mm-dd]
 *
 * `<raw dir>` holds the run's `<item>--rep<N>.json` records (out/raw/games/<line-up>/, or the evals
 * workflow's artifact). The count is read the way the suite reads it (collect.ts, changesOf): the
 * record's `changes` when it kept them, else its "changed: " notes. Each shipped item gets the
 * column only when its record is found and matches the item (same ok, seconds and dollars); a failed
 * item reports none, as in a fresh run. The summary is recomputed with the runner's own summariseWith
 * and the script refuses to write when any other number, item or the items' order would change.
 */
import { existsSync, readFileSync } from "node:fs";
import { writeFile } from "node:fs/promises";
import path from "node:path";
import { EvalRun, type EvalItem } from "../src/record";
import { metricsOf } from "../src/catalogue";
import { summariseWith } from "../src/summary";
import { changesOf } from "../src/suites/games/collect";
import type { GameRaw } from "../src/suites/games/raw";

const args = process.argv.slice(2);
const flag = (k: string) => {
  const i = args.indexOf(k);
  return i >= 0 ? args.splice(i, 2)[1] : undefined;
};
const date = flag("--date") ?? "2026-12-14";
const [runFile, rawDir] = args;
if (!runFile || !rawDir) throw new Error("usage: backfill-changes.ts <run file> <raw dir> [--date yyyy-mm-dd]");
if (!existsSync(rawDir)) throw new Error(`no raw records at ${rawDir}: nothing can be backfilled for this run`);

const before = EvalRun.parse(JSON.parse(readFileSync(runFile, "utf8")));
if (before.suite !== "games") throw new Error(`${runFile} is a ${before.suite} run, not games`);
if (before.items.some((i) => i.metrics.changesTold !== undefined)) throw new Error(`${runFile} already has changesTold; nothing to backfill`);
const run: EvalRun = structuredClone(before);

const done: string[] = [];
const skipped: string[] = [];
for (const it of run.items) {
  const key = `${it.item} ${it.rep}`;
  if (!it.ok) {
    skipped.push(`${key}: failed (ships nothing, reports none)`);
    continue;
  }
  const file = path.join(rawDir, `${it.item}--rep${it.rep}.json`);
  if (!existsSync(file)) {
    skipped.push(`${key}: no raw record`);
    continue;
  }
  const raw = JSON.parse(readFileSync(file, "utf8")) as GameRaw;
  // The raw folder is overwritten by later runs of the same line-up: take only the record of this run.
  if (raw.ok !== it.ok || raw.seconds !== it.seconds || raw.usd !== it.usd) {
    skipped.push(`${key}: the raw record is from another run (ok ${raw.ok}, ${raw.seconds}s, $${raw.usd})`);
    continue;
  }
  if (!raw.changes && !raw.notes) {
    skipped.push(`${key}: the record kept neither changes nor notes`);
    continue;
  }
  it.metrics.changesTold = changesOf(raw).length;
  done.push(`${key}: ${it.metrics.changesTold}${raw.changes ? "" : " (from notes)"}`);
}

const changed = done.length > 0;
if (changed) {
  run.summary = summariseWith(metricsOf("games"), run.items);
  const fromNotes = done.filter((d) => d.endsWith("(from notes)")).length;
  const failed = run.items.filter((i) => !i.ok).length;
  const missing = skipped.filter((s) => !s.includes("failed (")).map((s) => s.split(":")[0]);
  run.notes.push([
    `The column "changesTold" was backfilled from the raw records on ${date}, with no new model call: ${done.length} shipped item${done.length === 1 ? "" : "s"}`,
    fromNotes ? `, counted from the records' "changed: " notes (the records predate keeping the list itself)` : "",
    failed ? `; failed items report none, as in a fresh run` : "",
    missing.length ? `; not backfilled for lack of a matching record: ${missing.join(", ")}` : "",
    ".",
  ].join(""));
}

// Nothing else may move: every other metric, flag, tally, excerpt and the items' order, every other summary entry.
const strip = (items: EvalItem[]) => items.map((i) => {
  const { changesTold: _c, ...metrics } = i.metrics;
  return { ...i, metrics };
});
const same = (a: unknown, b: unknown, what: string) => {
  if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`backfill would change ${what}; nothing written`);
};
same(strip(run.items), strip(before.items), "the items");
const { changesTold: _s, ...rest } = run.summary;
same(rest, before.summary, "the summary");
same({ ...run, items: [], summary: {}, notes: run.notes.slice(0, before.notes.length) }, { ...before, items: [], summary: {} }, "the run's other fields");

for (const l of done) console.log(`backfilled ${l}`);
for (const l of skipped) console.log(`skipped ${l}`);
if (changed) {
  const parsed = EvalRun.parse(run);
  await writeFile(runFile, JSON.stringify(parsed, null, 1) + "\n");
  const s = parsed.summary.changesTold;
  console.log(`${runFile}: changesTold mean ${s?.mean} n ${s?.n} reps ${s?.reps} [${s?.repMin}, ${s?.repMax}]`);
} else console.log(`${runFile}: nothing backfilled, file unchanged`);
