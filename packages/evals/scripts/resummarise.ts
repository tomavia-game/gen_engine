/**
 * Recomputes the `summary` of every committed run file with the package's own `summariseSuite` and today's
 * metric definitions (scopes, `items`, `itemsKey`, the edit block), with no model call:
 *
 *   pnpm --filter @gen/evals exec tsx scripts/resummarise.ts [--raw <raw dir>] [--write]
 *
 * Items are left exactly as they are, except the edit items of image-gen runs whose pictures are in `<raw dir>`
 * (`<raw>/image-gen/<model>/<item>-r<rep>/raw.png`, default the package's out/raw): those are measured again with
 * today's edit measure, which adds `sizeRatio` and `keptBase`. A picture is used only when measuring it again
 * gives back every number the item already has (so it is the picture of this run, not of a later one), and the
 * script refuses to write when the new size check would change an item's verdict.
 *
 * For every summary key that existed before and still exists, mean, min, max, n and the spread must be unchanged,
 * except the image-gen sheet columns of runs that had edit items (they used to include the edits). Every changed
 * key is printed with the reason. Failures whose cause is known to be the engine (ENGINE_CAUSE) get the flag
 * `cause: "engine"` and a run note. Without `--write` nothing is written.
 */
import { existsSync, readFileSync } from "node:fs";
import { writeFile } from "node:fs/promises";
import path from "node:path";
import { EvalRun, type EvalItem, type Stat } from "../src/record";
import { metricsOf, summariseSuite } from "../src/catalogue";
import { rankMetric, type RankEntry } from "../src/rank";
import { listRuns, REPO, roots, runFile } from "../src/store";
import { EDITS, baseFile } from "../src/suites/image-gen/edits";
import { measureEdit } from "../src/suites/image-gen/edit-measure";

const args = process.argv.slice(2);
const flag = (k: string) => {
  const i = args.indexOf(k);
  return i >= 0 ? args[i + 1] : undefined;
};
const RAW = path.resolve(flag("--raw") ?? roots(false).raw);
const WRITE = args.includes("--write");
const root = path.join(REPO, "evals");

const before = listRuns(root);
const after: EvalRun[] = [];
const report: string[] = [];
const notRecomputed: string[] = [];

/** Edit items measured again from their stored pictures; returns the new items and whether any changed. */
async function remeasureEdits(run: EvalRun): Promise<{ items: EvalItem[]; touched: number }> {
  let touched = 0;
  const items: EvalItem[] = [];
  for (const it of run.items) {
    const edit = EDITS.find((e) => e.id === it.item);
    if (!edit) {
      items.push(it);
      continue;
    }
    const file = path.join(RAW, "image-gen", run.subject.id, `${it.item}-r${it.rep}`, "raw.png");
    if (!existsSync(file)) {
      notRecomputed.push(`${run.id} ${it.item} r${it.rep}: no stored picture at ${file}${it.ok ? "" : " (the edit produced no picture)"}`);
      items.push(it);
      continue;
    }
    const m = await measureEdit(new Uint8Array(readFileSync(file)), baseFile(edit.base));
    const differs = Object.entries(m.metrics).filter(([k, v]) => k in it.metrics && it.metrics[k] !== v);
    if (differs.length) {
      notRecomputed.push(`${run.id} ${it.item} r${it.rep}: the stored picture is not this run's (${differs.map(([k, v]) => `${k} ${it.metrics[k]} -> ${v}`).join(", ")})`);
      items.push(it);
      continue;
    }
    if (m.ok !== it.ok) throw new Error(`${run.id} ${it.item} r${it.rep}: the size check would change the verdict (${m.problems.join(", ")}); decide by hand, nothing written`);
    const metrics = { ...it.metrics, sizeRatio: m.metrics.sizeRatio!, keptBase: m.independentOk ? 1 : 0 };
    if (metrics.keptBase !== it.metrics.editsPassed) throw new Error(`${run.id} ${it.item} r${it.rep}: keptBase ${metrics.keptBase} differs from the stored pass ${it.metrics.editsPassed}; nothing written`);
    touched++;
    // Same key order as a fresh run would write is not needed: readers go by key.
    items.push({ ...it, metrics });
  }
  return { items, touched };
}

/**
 * Failures whose cause is known to be the engine, not the models, from a replay of their raw records. Each listed
 * item gets the flag `cause: "engine"` and the run the note; nothing else in those items changes.
 */
const ENGINE_CAUSE: Record<string, { items: string[]; note: string }> = {
  "games--lineup-openai--20261214-a59dc7e": {
    items: ["side#1", "side#2", "side#3"],
    note: "The three side-view games that did not ship were replayed without a model by the regional stream; its write-up is docs/feedback/streams/l-regional.md, under \"Stream A's three failed side-view games: what stopped each\" (the longer entry is in docs/study/ROOT-CAUSES.md). What it shows: the climbs the failure sentence named were the cause in none of the three. Common to all three was a check (inject.gate_leaks) on a generated key door the player can get over, which the Milestone 1 repair ladder answered with cuts that could not mend it; repetition 1 also had a gate on a flag only a conversation choice sets, and repetition 3 also stalls on its first world for a reason that is not settled. The Milestone 2 code changes the check and the ladder, and on it the three records replay to shipped games; the generator's gate tower is not changed yet. These are replays, not new builds with models, so nothing here has been measured again.",
  },
};

/** The old Stat's numbers are unchanged (a file written before the spread fields gains them; that is an addition). */
const same = (a: Stat, b: Stat) => a.mean === b.mean && a.min === b.min && a.max === b.max && a.n === b.n && (a.reps === undefined || (a.reps === b.reps && a.repMin === b.repMin && a.repMax === b.repMax));

for (const old of before) {
  const run: EvalRun = structuredClone(old);
  const hasEdits = run.suite === "image-gen" && run.items.some((i) => i.item.startsWith("edit-"));
  if (hasEdits) {
    const { items, touched } = await remeasureEdits(run);
    run.items = items;
    if (touched && !run.notes.some((n) => n.startsWith("On 2026-12-14 the edit items"))) run.notes.push(`On 2026-12-14 the edit items were measured again from their stored pictures with no model call: the size check (sizeRatio) and the measured-checks column (keptBase) were added to ${touched} edit items; every other number was reproduced exactly. The summary was recomputed with the sheets and edits in separate blocks.`);
  }
  const known = ENGINE_CAUSE[run.id];
  if (known) {
    run.items = run.items.map((it) => {
      if (!known.items.includes(`${it.item}#${it.rep}`)) return it;
      if (it.ok) throw new Error(`${run.id} ${it.item} r${it.rep} shipped; an engine cause is only for a game that did not ship`);
      return { ...it, flags: { ...it.flags, cause: "engine" } };
    });
    if (!run.notes.includes(known.note)) run.notes.push(known.note);
  }
  run.summary = summariseSuite(run.suite, run.items);
  // Nothing but the summary (and the added edit metrics and note) may move.
  const strip = (r: EvalRun) => JSON.stringify({ ...r, summary: {}, notes: [], items: r.items.map((i) => {
    const { cause: _c, ...flags } = i.flags ?? {};
    return { ...i, ...(i.flags ? { flags } : {}), metrics: Object.fromEntries(Object.entries(i.metrics).filter(([k]) => k !== "sizeRatio" && k !== "keptBase")) };
  }) });
  if (strip(run) !== strip(old)) throw new Error(`${run.id}: something besides the summary would change; nothing written`);
  const changed: string[] = [];
  const removed: string[] = [];
  for (const [k, s] of Object.entries(old.summary)) {
    const now = run.summary[k];
    if (!now) removed.push(k);
    else if (!same(s, now)) {
      const allowed = hasEdits && !k.startsWith("edit.");
      const line = `${k}: mean ${s.mean} -> ${now.mean}, n ${s.n} -> ${now.n}, [${s.repMin}, ${s.repMax}] -> [${now.repMin}, ${now.repMax}]`;
      if (!allowed) throw new Error(`${run.id}: ${line} changed and may not; nothing written`);
      changed.push(`${line} (the sheet column used to include the edit items)`);
    }
  }
  const added = Object.keys(run.summary).filter((k) => !(k in old.summary));
  if (changed.length || removed.length || added.length) {
    report.push(`${run.id}`);
    for (const c of changed) report.push(`  changed ${c}`);
    if (removed.length) report.push(`  moved to the edit block or no longer a column: ${removed.join(", ")}`);
    if (added.length) report.push(`  new: ${added.join(", ")}`);
  }
  after.push(EvalRun.parse(run));
}

for (const l of report) console.log(l);
for (const l of notRecomputed) console.log(`not recomputed: ${l}`);

// Before and after, on the boards the reader checked.
const entries = (runs: EvalRun[]): (RankEntry & { label: string })[] => {
  const newest = new Map<string, string>();
  for (const r of [...runs].sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id))) if (r.complete) newest.set(`${r.suite}|${r.subject.id}`, r.id);
  return runs.map((r) => ({
    id: r.id, label: r.subject.id, date: r.date, latest: newest.get(`${r.suite}|${r.subject.id}`) === r.id,
    ...(r.inputs.code ? { code: r.inputs.code } : {}), ...(r.inputs.library ? { library: r.inputs.library } : {}), ...(r.inputs.dirty ? { dirty: true } : {}),
    ...(r.usdEstimated ? { usdEstimated: true } : {}), subject: { id: r.subject.id }, summary: r.summary,
  }));
};
const board = (runs: EvalRun[], suite: EvalRun["suite"], id: string, old: boolean) => {
  const def = metricsOf(suite).find((m) => m.id === id);
  if (!def) return "  (no such column)";
  const r = rankMetric(entries(runs.filter((x) => x.suite === suite)), old ? { id: def.id, better: def.better } : def);
  return [
    ...r.ranked.map((x) => `  ${x.rank}${x.tied ? "=" : ""} ${x.entry.label} ${x.stat.mean} n ${x.stat.n}${x.stat.items !== undefined ? ` items ${x.stat.items}` : ""} [${x.stat.repMin}, ${x.stat.repMax}]`),
    ...r.unranked.map((x) => `  - ${x.entry.label} ${x.stat.mean} n ${x.stat.n}: ${x.reason}`),
  ].join("\n");
};
for (const [suite, id] of [["image-gen", "judged.style"], ["image-gen", "checksPassed"], ["image-gen", "usdPerUsable"], ["image-gen", "edit.usable"], ["image-gen", "edit.judgedSameCharacter"], ["image-gen", "edit.keptBase"], ["match", "goldAgreementBoth"], ["match", "goldAgreementSecond"]] as const) {
  console.log(`\n${suite} ${id}, before (old rule, old summaries):\n${board(before, suite, id, true)}`);
  console.log(`${suite} ${id}, after:\n${board(after, suite, id, false)}`);
}

if (WRITE) {
  let n = 0;
  for (const [i, run] of after.entries()) {
    const text = JSON.stringify(run, null, 1) + "\n";
    const file = path.join(root, runFile(run));
    if (readFileSync(file, "utf8") !== text) {
      await writeFile(file, text);
      n++;
    }
    void i;
  }
  console.log(`\nwrote ${n} run files`);
} else console.log("\n(dry: nothing written; pass --write)");
