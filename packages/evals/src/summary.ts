import { createHash } from "node:crypto";
import type { EvalItem, Judged, MetricDef, Stat } from "./record";

const r6 = (n: number) => Math.round(n * 1e6) / 1e6;

export function stat(values: number[]): Stat | undefined {
  const v = values.filter((x) => Number.isFinite(x));
  if (!v.length) return undefined;
  return { mean: r6(v.reduce((a, b) => a + b, 0) / v.length), min: r6(Math.min(...v)), max: r6(Math.max(...v)), n: v.length };
}

export function judged(scores: number[]): Judged {
  const s = stat(scores)!;
  return { scores, mean: s.mean, n: s.n, spread: r6(s.max - s.min) };
}

/** `Stat.itemsKey`: a short hash of the sorted distinct item ids. Two runs measured on the same items share it. */
export function itemsKeyOf(ids: Iterable<string>): string {
  return createHash("sha256").update([...new Set(ids)].sort().join("\n")).digest("hex").slice(0, 12);
}

/** `items` and `itemsKey` of a Stat from the item ids behind it. */
function itemsOf(ids: Iterable<string>): Pick<Stat, "items" | "itemsKey"> {
  const set = new Set(ids);
  return { items: set.size, itemsKey: itemsKeyOf(set) };
}

/** The spread fields of a Stat from per-repetition values (one number per repetition that reported the metric). */
function spread(perRep: number[]): Pick<Stat, "reps" | "repMin" | "repMax"> {
  const v = perRep.filter((x) => Number.isFinite(x));
  if (!v.length) return {};
  return { reps: v.length, repMin: r6(Math.min(...v)), repMax: r6(Math.max(...v)) };
}

/** The value of a metric on an item; "usd" and "seconds" are the built-in columns. */
const value = (it: EvalItem, k: string) => (k === "usd" ? it.usd : k === "seconds" ? it.seconds : it.metrics[k]);

/** Items grouped by repetition, in repetition order. */
function byRep(items: EvalItem[]): EvalItem[][] {
  const groups = new Map<number, EvalItem[]>();
  for (const it of items) (groups.get(it.rep) ?? groups.set(it.rep, []).get(it.rep)!).push(it);
  return [...groups.keys()].sort((a, b) => a - b).map((r) => groups.get(r)!);
}

/** Every column of one set of items: `ok`, `seconds`, `usd`, the suite's metrics and `judged.<criterion>`, with the item ids behind each. */
function columns(items: EvalItem[]): Map<string, { values: number[]; ids: Set<string> }> {
  const cols = new Map<string, { values: number[]; ids: Set<string> }>();
  const push = (k: string, v: number, id: string) => {
    if (!Number.isFinite(v)) return;
    const c = cols.get(k) ?? cols.set(k, { values: [], ids: new Set() }).get(k)!;
    c.values.push(v);
    c.ids.add(id);
  };
  for (const it of items) {
    push("ok", it.ok ? 1 : 0, it.item);
    push("seconds", it.seconds, it.item);
    push("usd", it.usd, it.item);
    for (const [k, v] of Object.entries(it.metrics)) push(k, v, it.item);
    for (const [k, j] of Object.entries(it.judged ?? {})) push(`judged.${k}`, j.mean, it.item);
  }
  return cols;
}

/**
 * One Stat per metric over a run's items. `ok`, `seconds` and `usd` cover every item; a suite's
 * own metrics cover the items that report them (a failed item reports none, so validity metrics
 * a suite wants counted on failures must be written as 0 by the suite). Judged criteria become
 * `judged.<criterion>`, the mean of each item's mean.
 *
 * Each Stat also carries the spread across repetitions (`reps`, `repMin`, `repMax`): the same mean
 * taken over one repetition's items at a time. With one repetition the spread is that one mean.
 * `items` and `itemsKey` say which distinct items reported the metric.
 */
export function summarise(items: EvalItem[]): Record<string, Stat> {
  const cols = columns(items);
  const perRep = new Map<string, number[]>();
  for (const group of byRep(items)) {
    for (const [k, c] of columns(group)) {
      const s = stat(c.values);
      if (s) (perRep.get(k) ?? perRep.set(k, []).get(k)!).push(s.mean);
    }
  }
  const out: Record<string, Stat> = {};
  for (const k of [...cols.keys()].sort()) {
    const c = cols.get(k)!;
    const s = stat(c.values);
    if (s) out[k] = { ...s, ...spread(perRep.get(k) ?? []), ...itemsOf(c.ids) };
  }
  return out;
}

/** A ratio metric over some items: total numerator over total denominator, undefined when nothing counts. */
function ratioOf(d: Required<Pick<MetricDef, "ratio">>["ratio"], items: EvalItem[]): { value: number; rows: EvalItem[] } | undefined {
  const rows = items.filter((it) => value(it, d.num) !== undefined);
  const num = rows.reduce((s, it) => s + (value(it, d.num) ?? 0), 0);
  const den = rows.reduce((s, it) => s + (value(it, d.den) ?? 0), 0);
  if (!rows.length || den <= 0) return undefined;
  return { value: num / den, rows };
}

/** One block of a scoped suite: which items feed its columns, and the prefix its column ids carry. */
export interface ScopeRule {
  items: (it: EvalItem) => boolean;
  /**
   * A column of this scope reads the per-item value named by its id without this prefix: with prefix "edit.",
   * `edit.seconds` reads `seconds` and `edit.judged.style` reads `judged.style` of the scope's items.
   */
  prefix: string;
}

/**
 * How a suite's summary is made beyond the defaults, declared once by the suite (pure data and functions, no I/O).
 * `scopes`: when present, every column of the suite has a `scope`, is computed over that scope's items only, and
 * the summary holds only the suite's defined columns. `derived`: per-item values computed when summarising (from
 * judged scores, say), by per-item key; an item where the function returns undefined does not report it.
 */
export interface SummaryPlan {
  scopes?: Record<string, ScopeRule>;
  derived?: Record<string, (it: EvalItem) => number | undefined>;
}

/** The items with the plan's derived values written into their metrics (copies; the input is not touched). */
function withDerived(items: EvalItem[], plan?: SummaryPlan): EvalItem[] {
  const d = Object.entries(plan?.derived ?? {});
  if (!d.length) return items;
  return items.map((it) => {
    const metrics = { ...it.metrics };
    for (const [k, f] of d) {
      const v = f(it);
      if (v !== undefined) metrics[k] = v;
    }
    return { ...it, metrics };
  });
}

/** The ratio Stat of `d` over `items`, reading num and den without `prefix`; undefined when nothing counts. */
function ratioStat(d: MetricDef, items: EvalItem[], prefix = ""): Stat | undefined {
  const strip = (k: string) => (prefix && k.startsWith(prefix) ? k.slice(prefix.length) : k);
  const r = { num: strip(d.ratio!.num), den: strip(d.ratio!.den) };
  const all = ratioOf(r, items);
  if (!all) return undefined;
  const per = all.rows.map((it) => [value(it, r.num) ?? 0, value(it, r.den) ?? 0] as const).filter(([, b]) => b > 0).map(([a, b]) => a / b);
  const reps = byRep(items).map((g) => ratioOf(r, g)?.value).filter((v): v is number => v !== undefined);
  return {
    mean: r6(all.value),
    min: r6(per.length ? Math.min(...per) : all.value),
    max: r6(per.length ? Math.max(...per) : all.value),
    n: all.rows.length,
    ...spread(reps),
    ...itemsOf(all.rows.map((it) => it.item)),
  };
}

/**
 * `summarise`, then every ratio metric of `defs` replaced by total numerator over total denominator.
 * Its spread is the same ratio taken per repetition (a repetition whose denominator is 0 reports none).
 *
 * With a plan that has scopes, each column is computed over its scope's items only (the one place where
 * which items feed which column is decided), and only the defined columns are kept.
 */
export function summariseWith(defs: MetricDef[], items: EvalItem[], plan?: SummaryPlan): Record<string, Stat> {
  const all = withDerived(items, plan);
  if (!plan?.scopes) {
    const out = summarise(all);
    for (const d of defs) {
      if (!d.ratio) continue;
      const s = ratioStat(d, all);
      if (s) out[d.id] = s;
      else delete out[d.id];
    }
    return out;
  }
  const out: Record<string, Stat> = {};
  const seen = new Set<string>();
  for (const [name, rule] of Object.entries(plan.scopes)) {
    const sub = all.filter(rule.items);
    const cols = summarise(sub);
    for (const d of defs) {
      if (d.scope !== name || seen.has(d.id)) continue;
      seen.add(d.id);
      const s = d.ratio ? ratioStat(d, sub, rule.prefix) : cols[rule.prefix && d.id.startsWith(rule.prefix) ? d.id.slice(rule.prefix.length) : d.id];
      if (s) out[d.id] = s;
    }
  }
  const unscoped = defs.filter((d) => !d.scope || !plan.scopes![d.scope]).map((d) => d.id);
  if (unscoped.length) throw new Error(`summary: columns without a known scope in a scoped suite: ${[...new Set(unscoped)].join(", ")}`);
  return Object.fromEntries(Object.keys(out).sort().map((k) => [k, out[k]!]));
}
