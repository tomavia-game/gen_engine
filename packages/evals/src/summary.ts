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

/**
 * One Stat per metric over a run's items. `ok`, `seconds` and `usd` cover every item; a suite's
 * own metrics cover the items that report them (a failed item reports none, so validity metrics
 * a suite wants counted on failures must be written as 0 by the suite). Judged criteria become
 * `judged.<criterion>`, the mean of each item's mean.
 */
export function summarise(items: EvalItem[]): Record<string, Stat> {
  const cols = new Map<string, number[]>();
  const push = (k: string, v: number) => void (cols.get(k) ?? cols.set(k, []).get(k)!).push(v);
  for (const it of items) {
    push("ok", it.ok ? 1 : 0);
    push("seconds", it.seconds);
    push("usd", it.usd);
    for (const [k, v] of Object.entries(it.metrics)) push(k, v);
    for (const [k, j] of Object.entries(it.judged ?? {})) push(`judged.${k}`, j.mean);
  }
  const out: Record<string, Stat> = {};
  for (const k of [...cols.keys()].sort()) {
    const s = stat(cols.get(k)!);
    if (s) out[k] = s;
  }
  return out;
}

/** `summarise`, then every ratio metric of `defs` replaced by total numerator over total denominator. */
export function summariseWith(defs: MetricDef[], items: EvalItem[]): Record<string, Stat> {
  const out = summarise(items);
  const value = (it: EvalItem, k: string) => (k === "usd" ? it.usd : k === "seconds" ? it.seconds : it.metrics[k]);
  for (const d of defs) {
    if (!d.ratio) continue;
    const rows = items.filter((it) => value(it, d.ratio!.num) !== undefined);
    const num = rows.reduce((s, it) => s + (value(it, d.ratio!.num) ?? 0), 0);
    const den = rows.reduce((s, it) => s + (value(it, d.ratio!.den) ?? 0), 0);
    if (!rows.length || den <= 0) {
      delete out[d.id];
      continue;
    }
    const per = rows.map((it) => [value(it, d.ratio!.num) ?? 0, value(it, d.ratio!.den) ?? 0] as const).filter(([, b]) => b > 0).map(([a, b]) => a / b);
    out[d.id] = { mean: r6(num / den), min: r6(Math.min(...per)), max: r6(Math.max(...per)), n: rows.length };
  }
  return out;
}
