/**
 * The ranking rule of every leaderboard, table highlight and "2nd of 7" on the site. Pure: no file
 * access and no imports but types, so the web app uses this module as it is.
 *
 * For one suite and one metric:
 *
 * 1. Each subject's newest complete run is a candidate (`latest` in the index).
 * 2. The reference is the newest candidate that recorded its code and art library and had no
 *    uncommitted changes. The ranking set is the candidates on the reference's code and library.
 *    A run outside it is listed as not ranked with the reason; a run without those records, or
 *    marked dirty, is never ranked.
 * 3. Inside the set, a run is ranked on the metric only when at least three repetitions reported it
 *    (`Stat.reps >= 3`): one or two repetitions say too little about how much a model varies.
 * 4. Ranked runs are ordered by mean in the metric's direction. A row ties with the row above it when
 *    their spreads across repetitions ([repMin, repMax]) overlap, and then shares its rank. Ties chain
 *    down the list in this simple way: if B ties A and C ties B, all three share A's rank even when the
 *    spreads of A and C do not overlap. The next untied row takes its position ("1, =1, 3").
 */
import type { MetricDef, Stat } from "./record";

/** Repetitions a number needs before it is ranked. */
export const MIN_REPS = 3;

/** Why a run is listed below the ranked rows, in the words the site shows. */
export const UNRANKED = {
  reps: "fewer than three repetitions",
  code: "run on older code",
  library: "run on a different art library",
  dirty: "run with uncommitted changes",
  direction: "this measure is shown, not ranked",
} as const;
export type UnrankedReason = (typeof UNRANKED)[keyof typeof UNRANKED];

/** The fields of an index entry the rule reads. */
export interface RankEntry {
  id: string;
  date: string;
  latest: boolean;
  code?: string;
  library?: string;
  dirty?: boolean;
  summary: Record<string, Stat>;
}

export interface Ranked<T> {
  entry: T;
  stat: Stat;
  /** 1-based; tied rows share the rank of the first row of their tie. */
  rank: number;
  /** True when the row shares its rank with another row. */
  tied: boolean;
}

export interface Unranked<T> {
  entry: T;
  stat: Stat;
  reason: UnrankedReason;
}

export interface Ranking<T> {
  ranked: Ranked<T>[];
  unranked: Unranked<T>[];
  /** The code and library of the ranking set; undefined when no candidate recorded them cleanly. */
  reference?: { code: string; library: string; date: string };
}

const clean = (e: RankEntry) => !!e.code && !!e.library && !e.dirty;

/** The newest clean candidate's code and library (newest by date, then by id so the choice is stable). */
export function referenceOf(entries: RankEntry[]): Ranking<RankEntry>["reference"] {
  const ref = entries.filter((e) => e.latest && clean(e)).sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id))[0];
  return ref ? { code: ref.code!, library: ref.library!, date: ref.date } : undefined;
}

/** Why a run is outside the ranking set, or undefined when it is inside. */
export function setReason(e: RankEntry, reference: Ranking<RankEntry>["reference"]): UnrankedReason | undefined {
  if (e.dirty) return UNRANKED.dirty;
  // A run that did not record its code predates the rule, so it ran on older code than any that did.
  if (!e.code || !e.library || !reference) return UNRANKED.code;
  if (e.code !== reference.code) return UNRANKED.code;
  if (e.library !== reference.library) return UNRANKED.library;
  return undefined;
}

/** True when two spreads across repetitions overlap (touching ends count as overlapping). */
export function overlaps(a: Stat, b: Stat): boolean {
  return a.repMin! <= b.repMax! && b.repMin! <= a.repMax!;
}

/**
 * Ranks one metric across a suite's runs by the rule above. Runs that do not report the metric are
 * left out; runs that do but may not be ranked are returned in `unranked` with the reason, ordered
 * the same way as the ranked rows.
 */
export function rankMetric<T extends RankEntry>(entries: T[], metric: Pick<MetricDef, "id" | "better">): Ranking<T> {
  const candidates = entries.filter((e) => e.latest);
  const reference = referenceOf(candidates);
  const dir = metric.better === "lower" ? 1 : -1;
  const order = (a: { entry: T; stat: Stat }, b: { entry: T; stat: Stat }) => dir * (a.stat.mean - b.stat.mean) || a.entry.id.localeCompare(b.entry.id);
  const inSet: { entry: T; stat: Stat }[] = [];
  const unranked: Unranked<T>[] = [];
  for (const entry of candidates) {
    const stat = entry.summary[metric.id];
    if (!stat || !Number.isFinite(stat.mean)) continue;
    const reason = metric.better === "none" ? UNRANKED.direction : setReason(entry, reference) ?? ((stat.reps ?? 0) < MIN_REPS || stat.repMin === undefined || stat.repMax === undefined ? UNRANKED.reps : undefined);
    if (reason) unranked.push({ entry, stat, reason });
    else inSet.push({ entry, stat });
  }
  inSet.sort(order);
  unranked.sort(order);
  const ranked: Ranked<T>[] = [];
  inSet.forEach((row, i) => {
    const above = ranked[i - 1];
    if (above && overlaps(above.stat, row.stat)) {
      above.tied = true;
      ranked.push({ ...row, rank: above.rank, tied: true });
    } else {
      ranked.push({ ...row, rank: i + 1, tied: false });
    }
  });
  return { ranked, unranked, ...(reference ? { reference } : {}) };
}

/** One run's place on a metric: its rank among the ranked rows, or why it is not ranked; null when it does not report the metric. */
export function placeOf<T extends RankEntry>(entries: T[], metric: Pick<MetricDef, "id" | "better">, id: string): { rank: number; tied: boolean; of: number } | { reason: UnrankedReason } | null {
  const r = rankMetric(entries, metric);
  const mine = r.ranked.find((x) => x.entry.id === id);
  if (mine) return { rank: mine.rank, tied: mine.tied, of: r.ranked.length };
  const out = r.unranked.find((x) => x.entry.id === id);
  return out ? { reason: out.reason } : null;
}
