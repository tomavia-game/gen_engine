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

/** Every column of one set of items: `ok`, `seconds`, `usd`, the suite's metrics and `judged.<criterion>`. */
function columns(items: EvalItem[]): Map<string, number[]> {
  const cols = new Map<string, number[]>();
  const push = (k: string, v: number) => void (cols.get(k) ?? cols.set(k, []).get(k)!).push(v);
  for (const it of items) {
    push("ok", it.ok ? 1 : 0);
    push("seconds", it.seconds);
    push("usd", it.usd);
    for (const [k, v] of Object.entries(it.metrics)) push(k, v);
    for (const [k, j] of Object.entries(it.judged ?? {})) push(`judged.${k}`, j.mean);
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
 */
export function summarise(items: EvalItem[]): Record<string, Stat> {
  const cols = columns(items);
  const perRep = new Map<string, number[]>();
  for (const group of byRep(items)) {
    for (const [k, vs] of columns(group)) {
      const s = stat(vs);
      if (s) (perRep.get(k) ?? perRep.set(k, []).get(k)!).push(s.mean);
    }
  }
  const out: Record<string, Stat> = {};
  for (const k of [...cols.keys()].sort()) {
    const s = stat(cols.get(k)!);
    if (s) out[k] = { ...s, ...spread(perRep.get(k) ?? []) };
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

/**
 * `summarise`, then every ratio metric of `defs` replaced by total numerator over total denominator.
 * Its spread is the same ratio taken per repetition (a repetition whose denominator is 0 reports none).
 */
export function summariseWith(defs: MetricDef[], items: EvalItem[]): Record<string, Stat> {
  const out = summarise(items);
  for (const d of defs) {
    if (!d.ratio) continue;
    const all = ratioOf(d.ratio, items);
    if (!all) {
      delete out[d.id];
      continue;
    }
    const per = all.rows.map((it) => [value(it, d.ratio!.num) ?? 0, value(it, d.ratio!.den) ?? 0] as const).filter(([, b]) => b > 0).map(([a, b]) => a / b);
    const reps = byRep(items).map((g) => ratioOf(d.ratio!, g)?.value).filter((v): v is number => v !== undefined);
    out[d.id] = {
      mean: r6(all.value),
      min: r6(per.length ? Math.min(...per) : all.value),
      max: r6(per.length ? Math.max(...per) : all.value),
      n: all.rows.length,
      ...spread(reps),
    };
  }
  return out;
}
