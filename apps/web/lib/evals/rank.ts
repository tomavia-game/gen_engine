/**
 * Pure logic behind the /evals pages: which runs count, how subjects rank on a metric, what each
 * leaderboard holds and which value is best in a column. No file access here, so it is tested
 * without data on disk.
 *
 * The ranking rule itself (same code and art library, three repetitions, overlapping spreads tie)
 * is `@gen/evals/rank`, the one implementation the site and the package share.
 */
import { CATEGORIES, CATEGORY_LABELS, type Category, type EvalIndex, type IndexEntry, type MetricDef, type Stat, type SuiteInfo } from "@gen/evals/record";
import { placeOf, rankMetric, type Ranked, type Unranked, type UnrankedReason } from "@gen/evals/rank";

export { MIN_REPS, UNRANKED, type Ranked, type Unranked, type UnrankedReason } from "@gen/evals/rank";

/** The runs leaderboards and tables use: the newest complete run per suite and subject. */
export function latestRuns(index: EvalIndex, suite?: string): IndexEntry[] {
  return index.runs.filter((r) => r.latest && (!suite || r.suite === suite));
}

/** Where a bar starts and ends: shares run to 100%, judged scores to 5, anything else to the largest value or spread end shown. */
export function barMax(metric: MetricDef, values: number[]): number {
  if (metric.unit === "share") return 1;
  if (metric.kind === "judged" || (metric.unit === "score" && values.every((v) => v <= 5))) return 5;
  const max = Math.max(0, ...values);
  return max > 0 ? max : 1;
}

export const barFraction = (value: number, max: number) => (max > 0 ? Math.max(0, Math.min(1, value / max)) : 0);

/** The values a bar scale must hold for a stat: its mean and, when recorded, its spread across repetitions. */
export const statExtent = (s: Stat) => [s.mean, ...(s.repMax !== undefined ? [s.repMax] : [])];

export interface LeaderboardBlock {
  suite: SuiteInfo;
  metric: MetricDef;
  /** Rows the rule ranks, best first; tied rows share a rank. */
  ranked: Ranked<IndexEntry>[];
  /** Rows shown below the ranked ones, each with the reason it is not ranked. */
  unranked: Unranked<IndexEntry>[];
  max: number;
}

export interface Leaderboard {
  category: Category;
  label: string;
  blocks: LeaderboardBlock[];
}

/**
 * One leaderboard per category, in the fixed category order. A block per suite metric that names
 * the category (a suite may name one category on several metrics). Blocks with no rows stay, so
 * the page can say plainly that nothing has been run yet.
 */
export function leaderboards(index: EvalIndex): Leaderboard[] {
  return CATEGORIES.map((category) => {
    const blocks: LeaderboardBlock[] = [];
    for (const suite of index.suites) {
      const latest = latestRuns(index, suite.id);
      for (const metric of suite.metrics.filter((x) => x.category === category)) {
        const { ranked, unranked } = rankMetric(latest, metric);
        blocks.push({ suite, metric, ranked, unranked, max: barMax(metric, [...ranked, ...unranked].flatMap((r) => statExtent(r.stat))) });
      }
    }
    return { category, label: CATEGORY_LABELS[category], blocks };
  });
}

/** The metrics of a suite that at least one of the given runs reports, in the suite's order. */
export function reportedMetrics(suite: SuiteInfo, entries: { summary: Record<string, Stat> }[]): MetricDef[] {
  return suite.metrics.filter((m) => entries.some((e) => e.summary[m.id] !== undefined));
}

/** For each metric, the subject ids ranked first by the rule (all of them on a tie). */
export function bestPerColumn(metrics: MetricDef[], entries: IndexEntry[]): Map<string, Set<string>> {
  const out = new Map<string, Set<string>>();
  for (const m of metrics) {
    if (m.better === "none") continue;
    const { ranked } = rankMetric(entries, m);
    // A column where every ranked row ties, or only one is ranked, has no "best" worth highlighting.
    if (ranked.length < 2 || ranked.every((r) => r.rank === 1)) continue;
    out.set(m.id, new Set(ranked.filter((r) => r.rank === 1).map((r) => r.entry.subject.id)));
  }
  return out;
}

export type Place = { rank: number; tied: boolean; of: number } | { reason: UnrankedReason };

/** A subject's place among the latest runs of a suite on one metric: "=2nd of 7", or why it is not ranked. */
export function rankOf(entries: IndexEntry[], metric: MetricDef, subjectId: string): Place | null {
  const mine = entries.find((e) => e.subject.id === subjectId && e.latest);
  return mine ? placeOf(entries, metric, mine.id) : null;
}

/** For the method page: every latest run of a suite that is not ranked on any of its ranked metrics, with the reasons. */
export function unrankedRuns(index: EvalIndex, suite: SuiteInfo): { entry: IndexEntry; reasons: UnrankedReason[] }[] {
  const latest = latestRuns(index, suite.id);
  const out = new Map<string, { entry: IndexEntry; reasons: Set<UnrankedReason>; ranked: boolean }>();
  for (const m of suite.metrics.filter((x) => x.better !== "none")) {
    const r = rankMetric(latest, m);
    for (const row of r.ranked) (out.get(row.entry.id) ?? out.set(row.entry.id, { entry: row.entry, reasons: new Set(), ranked: false }).get(row.entry.id)!).ranked = true;
    for (const row of r.unranked) (out.get(row.entry.id) ?? out.set(row.entry.id, { entry: row.entry, reasons: new Set(), ranked: false }).get(row.entry.id)!).reasons.add(row.reason);
  }
  return [...out.values()].filter((x) => !x.ranked && x.reasons.size).map((x) => ({ entry: x.entry, reasons: [...x.reasons] }));
}

export interface ExpectedSubject {
  id: string;
  label: string;
  kind: "text" | "image" | "lineup";
  provider: string;
  models: Record<string, string>;
}

export interface Coverage {
  suite: SuiteInfo;
  /** Subjects with a complete run. */
  run: string[];
  /** Subjects with only incomplete runs. */
  partial: string[];
  /** Expected subjects of the suite's kind with no run at all. */
  missing: ExpectedSubject[];
}

/** Which expected subjects each suite has, has partly, and has not measured. */
export function coverage(index: EvalIndex, expected: ExpectedSubject[]): Coverage[] {
  return index.suites.map((suite) => {
    const runs = index.runs.filter((r) => r.suite === suite.id);
    const run = [...new Set(runs.filter((r) => r.latest).map((r) => r.subject.id))];
    const partial = [...new Set(runs.map((r) => r.subject.id))].filter((id) => !run.includes(id));
    const missing = expected.filter((s) => s.kind === suite.subjectKind && !run.includes(s.id) && !partial.includes(s.id));
    return { suite, run, partial, missing };
  });
}

/** Line-ups one text model takes part in, matched on "<provider>:<model>" in any role. */
export function lineupsWith<T extends { kind: string; models: Record<string, string> }>(subject: { kind: string; provider: string; models: Record<string, string> }, lineups: T[]): T[] {
  if (subject.kind !== "text") return [];
  const model = subject.models.model;
  if (!model) return [];
  const ref = `${subject.provider}:${model}`;
  return lineups.filter((l) => l.kind === "lineup" && Object.values(l.models).some((v) => v === ref || v === model));
}

export interface Overview {
  runs: number;
  latestRuns: number;
  subjects: number;
  newestDate: string | null;
  totalSpendUsd: number;
  anyEstimated: boolean;
}

export function overview(index: EvalIndex): Overview {
  const dates = index.runs.map((r) => r.date).sort();
  return {
    runs: index.runs.length,
    latestRuns: index.runs.filter((r) => r.latest).length,
    subjects: new Set(index.runs.map((r) => r.subject.id)).size,
    newestDate: dates.length ? dates[dates.length - 1]! : null,
    totalSpendUsd: index.totalSpendUsd,
    anyEstimated: index.runs.some((r) => r.usdEstimated),
  };
}

/** True when a metric's values are dollars that may be tier estimates for this run. */
export const isEstimated = (metric: MetricDef, entry: { usdEstimated?: boolean }) => metric.unit === "usd" && !!entry.usdEstimated;
