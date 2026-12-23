import type { MetricDef, Stat } from "./record";

export const MIN_REPS = 3;

export const UNRANKED = {
  reps: "fewer than three repetitions",
  code: "run on older code",
  library: "run on a different art library",
  dirty: "run with uncommitted changes",
  direction: "this measure is shown, not ranked",
  items: "measured on a different set of items",
  estimate: "its price is an estimate",
  alone: "nothing to rank it against on the same items",
  single: "a single sample: one item",
} as const;
export type UnrankedReason = (typeof UNRANKED)[keyof typeof UNRANKED] | (string & {});

export type RankMetric = Pick<MetricDef, "id" | "better"> & Partial<Pick<MetricDef, "unit" | "notRankedFor" | "notRankedWhy">>;

const NOT_RANKED_DEFAULT = "not ranked on this measure";

export interface RankEntry {
  id: string;
  date: string;
  latest: boolean;
  code?: string;
  library?: string;
  dirty?: boolean;
  usdEstimated?: boolean;
  subject?: { id: string };
  summary: Record<string, Stat>;
}

export interface Ranked<T> {
  entry: T;
  stat: Stat;
  rank: number;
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
  reference?: { code: string; library: string; date: string };
}

const clean = (e: RankEntry) => !!e.code && !!e.library && !e.dirty;

export function referenceOf(entries: RankEntry[]): Ranking<RankEntry>["reference"] {
  const ref = entries.filter((e) => e.latest && clean(e)).sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id))[0];
  return ref ? { code: ref.code!, library: ref.library!, date: ref.date } : undefined;
}

export function setReason(e: RankEntry, reference: Ranking<RankEntry>["reference"]): UnrankedReason | undefined {
  if (e.dirty) return UNRANKED.dirty;
  if (!e.code || !e.library || !reference) return UNRANKED.code;
  if (e.code !== reference.code) return UNRANKED.code;
  if (e.library !== reference.library) return UNRANKED.library;
  return undefined;
}

function referenceItems(eligible: RankEntry[], id: string): string | undefined {
  const sets = new Map<string | undefined, { runs: number; items: number; newest: string }>();
  for (const e of eligible) {
    const stat = e.summary[id]!;
    const cur = sets.get(stat.itemsKey) ?? { runs: 0, items: stat.items ?? 0, newest: "" };
    cur.runs++;
    const stamp = `${e.date}|${e.id}`;
    if (stamp > cur.newest) cur.newest = stamp;
    sets.set(stat.itemsKey, cur);
  }
  return [...sets.entries()].sort((a, b) => b[1].runs - a[1].runs || b[1].items - a[1].items || b[1].newest.localeCompare(a[1].newest))[0]?.[0];
}

export function overlaps(a: Stat, b: Stat): boolean {
  return a.repMin! <= b.repMax! && b.repMin! <= a.repMax!;
}

export function rankMetric<T extends RankEntry>(entries: T[], metric: RankMetric): Ranking<T> {
  const candidates = entries.filter((e) => e.latest);
  const reference = referenceOf(candidates);
  const dir = metric.better === "lower" ? 1 : -1;
  const order = (a: { entry: T; stat: Stat }, b: { entry: T; stat: Stat }) => dir * (a.stat.mean - b.stat.mean) || a.entry.id.localeCompare(b.entry.id);
  const inSet: { entry: T; stat: Stat }[] = [];
  const unranked: Unranked<T>[] = [];
  const reporting = candidates.filter((e) => e.summary[metric.id] && Number.isFinite(e.summary[metric.id]!.mean));
  const before = (e: T) => setReason(e, reference)
    ?? (metric.unit === "usd" && e.usdEstimated ? UNRANKED.estimate : undefined)
    ?? (e.subject && metric.notRankedFor?.includes(e.subject.id) ? metric.notRankedWhy ?? NOT_RANKED_DEFAULT : undefined);
  const items = referenceItems(reporting.filter((e) => !before(e)), metric.id);
  for (const entry of reporting) {
    const stat = entry.summary[metric.id]!;
    const reason = metric.better === "none" ? UNRANKED.direction
      : before(entry)
      ?? (stat.itemsKey !== items ? UNRANKED.items : undefined)
      ?? ((stat.reps ?? 0) < MIN_REPS || stat.repMin === undefined || stat.repMax === undefined ? UNRANKED.reps : undefined);
    if (reason) unranked.push({ entry, stat, reason });
    else inSet.push({ entry, stat });
  }
  if (inSet.length && inSet.every((r) => r.stat.items === 1)) for (const r of inSet.splice(0)) unranked.push({ ...r, reason: UNRANKED.single });
  if (inSet.length === 1) unranked.push({ ...inSet.pop()!, reason: UNRANKED.alone });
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

export function placeOf<T extends RankEntry>(entries: T[], metric: RankMetric, id: string): { rank: number; tied: boolean; of: number } | { reason: UnrankedReason } | null {
  const r = rankMetric(entries, metric);
  const mine = r.ranked.find((x) => x.entry.id === id);
  if (mine) return { rank: mine.rank, tied: mine.tied, of: r.ranked.length };
  const out = r.unranked.find((x) => x.entry.id === id);
  return out ? { reason: out.reason } : null;
}
