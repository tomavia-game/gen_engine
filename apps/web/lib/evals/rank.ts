import { CATEGORIES, CATEGORY_LABELS, type Category, type EvalIndex, type IndexEntry, type MetricDef, type Stat, type SuiteInfo } from "@gen/evals/record";
import { rankMetric, type Ranked, type Ranking } from "@gen/evals/rank";

export { MIN_REPS, UNRANKED, type Ranked } from "@gen/evals/rank";

export type UnrankedReason = string;
export interface Unranked<T> {
  entry: T;
  stat: Stat;
  reason: UnrankedReason;
}

export const CONTRACT_REASONS = {
  items: "measured on a different set of items",
  estimate: "its price is an estimate",
  fallback: "not ranked on this measure",
} as const;

export function contractReason(entry: Pick<IndexEntry, "subject" | "usdEstimated" | "summary">, metric: Pick<MetricDef, "id" | "unit" | "notRankedFor" | "notRankedWhy">, referenceKey?: string): string | undefined {
  if (metric.notRankedFor?.includes(entry.subject.id)) return metric.notRankedWhy ?? CONTRACT_REASONS.fallback;
  if (metric.unit === "usd" && entry.usdEstimated) return CONTRACT_REASONS.estimate;
  const key = entry.summary[metric.id]?.itemsKey;
  if (referenceKey && key && key !== referenceKey) return CONTRACT_REASONS.items;
  return undefined;
}

export function rankOn<T extends IndexEntry>(entries: T[], metric: MetricDef): { ranked: Ranked<T>[]; unranked: Unranked<T>[]; reference?: Ranking<T>["reference"] } {
  const base = rankMetric(entries, metric);
  const ref = [...base.ranked].filter((r) => r.stat.itemsKey).sort((a, b) => b.entry.date.localeCompare(a.entry.date) || b.entry.id.localeCompare(a.entry.id))[0]?.stat.itemsKey;
  const off = new Map<string, string>();
  for (const r of base.ranked) {
    const why = contractReason(r.entry, metric, ref);
    if (why) off.set(r.entry.id, why);
  }
  if (!off.size) return base;
  const stripped = entries.map((e) => {
    if (!off.has(e.id)) return e;
    const { [metric.id]: _drop, ...summary } = e.summary;
    return { ...e, summary };
  });
  const again = rankMetric(stripped, metric);
  const original = new Map(entries.map((e) => [e.id, e]));
  const back = (e: T) => original.get(e.id) ?? e;
  const dir = metric.better === "lower" ? 1 : -1;
  const unranked: Unranked<T>[] = [
    ...again.unranked.map((u) => ({ ...u, entry: back(u.entry) })),
    ...entries.filter((e) => off.has(e.id)).map((e) => ({ entry: e, stat: e.summary[metric.id]!, reason: off.get(e.id)! })),
  ].sort((a, b) => dir * (a.stat.mean - b.stat.mean) || a.entry.id.localeCompare(b.entry.id));
  return { ranked: again.ranked.map((r) => ({ ...r, entry: back(r.entry) })), unranked, ...(again.reference ? { reference: again.reference } : {}) };
}

export function latestRuns(index: EvalIndex, suite?: string): IndexEntry[] {
  return index.runs.filter((r) => r.latest && (!suite || r.suite === suite));
}

export function barMax(metric: MetricDef, values: number[]): number {
  if (metric.unit === "share") return 1;
  if (metric.kind === "judged" || (metric.unit === "score" && values.every((v) => v <= 5))) return 5;
  const max = Math.max(0, ...values);
  return max > 0 ? max : 1;
}

export const barFraction = (value: number, max: number) => (max > 0 ? Math.max(0, Math.min(1, value / max)) : 0);

export const statExtent = (s: Stat) => [s.mean, ...(s.repMax !== undefined ? [s.repMax] : [])];

export interface LeaderboardBlock {
  suite: SuiteInfo;
  metric: MetricDef;
  ranked: Ranked<IndexEntry>[];
  unranked: Unranked<IndexEntry>[];
  max: number;
}

export interface Leaderboard {
  category: Category;
  label: string;
  blocks: LeaderboardBlock[];
}

export function leaderboards(index: EvalIndex): Leaderboard[] {
  return CATEGORIES.map((category) => {
    const blocks: LeaderboardBlock[] = [];
    for (const suite of index.suites) {
      const latest = latestRuns(index, suite.id);
      for (const metric of suite.metrics.filter((x) => x.category === category)) {
        const { ranked, unranked } = rankOn(latest, metric);
        blocks.push({ suite, metric, ranked, unranked, max: barMax(metric, [...ranked, ...unranked].flatMap((r) => statExtent(r.stat))) });
      }
    }
    return { category, label: CATEGORY_LABELS[category], blocks };
  });
}

export function reportedMetrics(suite: SuiteInfo, entries: { summary: Record<string, Stat> }[]): MetricDef[] {
  return suite.metrics.filter((m) => entries.some((e) => e.summary[m.id] !== undefined));
}

export function bestPerColumn(metrics: MetricDef[], entries: IndexEntry[]): Map<string, Set<string>> {
  const out = new Map<string, Set<string>>();
  for (const m of metrics) {
    if (m.better === "none") continue;
    const { ranked } = rankOn(entries, m);
    if (ranked.length < 2 || ranked.every((r) => r.rank === 1)) continue;
    out.set(m.id, new Set(ranked.filter((r) => r.rank === 1).map((r) => r.entry.subject.id)));
  }
  return out;
}

export type Place = { rank: number; tied: boolean; of: number } | { reason: UnrankedReason };

export function rankOf(entries: IndexEntry[], metric: MetricDef, subjectId: string): Place | null {
  const mine = entries.find((e) => e.subject.id === subjectId && e.latest);
  if (!mine) return null;
  const r = rankOn(entries, metric);
  const hit = r.ranked.find((x) => x.entry.id === mine.id);
  if (hit) return { rank: hit.rank, tied: hit.tied, of: r.ranked.length };
  const out = r.unranked.find((x) => x.entry.id === mine.id);
  return out ? { reason: out.reason } : null;
}

export function unrankedRuns(index: EvalIndex, suite: SuiteInfo): { entry: IndexEntry; reasons: UnrankedReason[] }[] {
  const latest = latestRuns(index, suite.id);
  const out = new Map<string, { entry: IndexEntry; reasons: Set<UnrankedReason>; ranked: boolean }>();
  for (const m of suite.metrics.filter((x) => x.better !== "none")) {
    const r = rankOn(latest, m);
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
  run: string[];
  partial: string[];
  missing: ExpectedSubject[];
}

export function coverage(index: EvalIndex, expected: ExpectedSubject[]): Coverage[] {
  return index.suites.map((suite) => {
    const runs = index.runs.filter((r) => r.suite === suite.id);
    const run = [...new Set(runs.filter((r) => r.latest).map((r) => r.subject.id))];
    const partial = [...new Set(runs.map((r) => r.subject.id))].filter((id) => !run.includes(id));
    const missing = expected.filter((s) => s.kind === suite.subjectKind && !run.includes(s.id) && !partial.includes(s.id));
    return { suite, run, partial, missing };
  });
}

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

export const isEstimated = (metric: MetricDef, entry: { usdEstimated?: boolean }) => metric.unit === "usd" && !!entry.usdEstimated;
