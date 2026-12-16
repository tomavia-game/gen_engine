/**
 * Shipped-only columns over the games every compared line-up shipped: the like-for-like block of the whole-games suite.
 *
 * A column such as "Bugs left in what ships" has no value for a game that did not ship, so each line-up's mean covers
 * the prompts it shipped. When one line-up shipped a prompt another did not, their item sets differ and the ranking
 * rule ranks neither. This module picks the prompts every compared line-up shipped at least once and recomputes those
 * columns over only those prompts' shipped results, as `common.<id>`, with `items` and `itemsKey` filled as
 * `summariseWith` fills them, so every line-up stands on the same item set.
 *
 * "Compared line-ups" are the runs the ranking rule ranks together: each subject's newest complete run on the
 * reference code and library (`latest` and `referenceOf`/`setReason` in `rank.ts`). The common set depends on several
 * runs, so it never goes into a run file's own summary: the index adds it to its entries (`buildIndex` in `store.ts`).
 * Pure: no file access.
 */
import type { EvalItem, MetricDef, Stat } from "./record";
import { referenceOf, setReason, type RankEntry } from "./rank";
import { summariseWith } from "./summary";

/** The scope of the like-for-like columns, and the prefix of their ids. */
export const COMMON_SCOPE = "common";
export const commonId = (id: string) => `${COMMON_SCOPE}.${id}`;

/** A result that ended in a shipped game: the suite's `shipped` metric when present, else `ok`. */
export const shippedResult = (it: EvalItem) => (it.metrics.shipped ?? (it.ok ? 1 : 0)) === 1;

/** The runs compared on a suite: each subject's newest complete run on the reference code and library. */
export function comparedRuns<T extends RankEntry>(entries: T[]): T[] {
  const latest = entries.filter((e) => e.latest);
  const reference = referenceOf(latest);
  return latest.filter((e) => !setReason(e, reference));
}

/**
 * The item ids every compared run shipped at least once, sorted. Empty with fewer than two runs: with one line-up
 * there is nothing to compare, and its plain columns already say everything.
 */
export function commonItems(compared: { items: EvalItem[] }[]): string[] {
  if (compared.length < 2) return [];
  const sets = compared.map((r) => new Set(r.items.filter(shippedResult).map((i) => i.item)));
  return [...sets[0]!].filter((id) => sets.every((s) => s.has(id))).sort();
}

/**
 * The `common.<id>` Stats of one run: each of `defs` (the suite's shipped-only columns) over the run's shipped results
 * of the common items only. A line-up that shipped a common prompt in one repetition of three contributes that one
 * result, so its spread stands on one repetition and the rule says so. Empty when the run shipped none of them.
 */
export function commonStats(defs: MetricDef[], items: EvalItem[], common: string[]): Record<string, Stat> {
  const keep = new Set(common);
  const rows = items.filter((it) => keep.has(it.item) && shippedResult(it));
  if (!rows.length) return {};
  const sum = summariseWith(defs, rows);
  const out: Record<string, Stat> = {};
  for (const d of [...defs].sort((a, b) => a.id.localeCompare(b.id))) if (sum[d.id]) out[commonId(d.id)] = sum[d.id]!;
  return out;
}

/** The fields of an index entry this module reads. */
export interface CommonEntry extends RankEntry {
  suite: string;
}

/**
 * Index entries with the `common.*` Stats added to the summaries of every latest run of each suite that has
 * shipped-only columns. Entries are copied, never changed in place; a suite with no common item, or with fewer than
 * two compared runs, is returned as it was. `itemsOf` gives a run's results; `shippedOnly` a suite's shipped-only
 * column definitions (empty for a suite without any).
 */
export function withCommonStats<T extends CommonEntry>(entries: T[], itemsOf: (e: T) => EvalItem[], shippedOnly: (suite: string) => MetricDef[]): T[] {
  const add = new Map<string, Record<string, Stat>>();
  for (const suite of [...new Set(entries.map((e) => e.suite))]) {
    const defs = shippedOnly(suite);
    if (!defs.length) continue;
    const mine = entries.filter((e) => e.suite === suite);
    const common = commonItems(comparedRuns(mine).map((e) => ({ items: itemsOf(e) })));
    if (!common.length) continue;
    for (const e of mine.filter((x) => x.latest)) {
      const stats = commonStats(defs, itemsOf(e), common);
      if (Object.keys(stats).length) add.set(e.id, stats);
    }
  }
  return entries.map((e) => (add.has(e.id) ? { ...e, summary: { ...e.summary, ...add.get(e.id)! } } : e));
}
