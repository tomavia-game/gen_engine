import type { EvalItem, MetricDef, Stat } from "./record";
import { referenceOf, setReason, type RankEntry } from "./rank";
import { summariseWith } from "./summary";

export const COMMON_SCOPE = "common";
export const commonId = (id: string) => `${COMMON_SCOPE}.${id}`;

export const shippedResult = (it: EvalItem) => (it.metrics.shipped ?? (it.ok ? 1 : 0)) === 1;

export function comparedRuns<T extends RankEntry>(entries: T[]): T[] {
  const latest = entries.filter((e) => e.latest);
  const reference = referenceOf(latest);
  return latest.filter((e) => !setReason(e, reference));
}

export function commonItems(compared: { items: EvalItem[] }[]): string[] {
  if (compared.length < 2) return [];
  const sets = compared.map((r) => new Set(r.items.filter(shippedResult).map((i) => i.item)));
  return [...sets[0]!].filter((id) => sets.every((s) => s.has(id))).sort();
}

export function commonStats(defs: MetricDef[], items: EvalItem[], common: string[]): Record<string, Stat> {
  const keep = new Set(common);
  const rows = items.filter((it) => keep.has(it.item) && shippedResult(it));
  if (!rows.length) return {};
  const sum = summariseWith(defs, rows);
  const out: Record<string, Stat> = {};
  for (const d of [...defs].sort((a, b) => a.id.localeCompare(b.id))) if (sum[d.id]) out[commonId(d.id)] = sum[d.id]!;
  return out;
}

export interface CommonEntry extends RankEntry {
  suite: string;
}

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
