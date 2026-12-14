/** Small numeric and formatting helpers shared by the derived files. */

/** Three significant digits (rates, seconds, ratios); integers above 999 are kept whole. */
export function sig3(x: number): number {
  if (!Number.isFinite(x) || x === 0) return 0;
  const a = Math.abs(x);
  if (a >= 1000) return Math.round(x);
  const digits = 2 - Math.floor(Math.log10(a));
  const f = Math.pow(10, digits);
  return Math.round(x * f) / f;
}

export function ratio(num: number, den: number): number {
  return den > 0 ? num / den : 0;
}

/** A share between 0 and 1, three significant digits. */
export function share(num: number, den: number): number {
  return sig3(Math.min(1, Math.max(0, ratio(num, den))));
}

/** Quantile of a list by linear interpolation (sorted copy), null when empty. */
export function listQuantile(values: readonly number[], q: number): number | null {
  if (values.length === 0) return null;
  const v = [...values].sort((a, b) => a - b);
  const pos = (v.length - 1) * q;
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  return v[lo]! + (v[hi]! - v[lo]!) * (pos - lo);
}

export function listQuartiles(values: readonly number[]): { p25: number; p50: number; p75: number } | null {
  if (values.length === 0) return null;
  return { p25: sig3(listQuantile(values, 0.25)!), p50: sig3(listQuantile(values, 0.5)!), p75: sig3(listQuantile(values, 0.75)!) };
}

/** Quartiles of a discrete distribution given as counts per value (value = index + offset). */
export function countQuartiles(counts: readonly number[], valueOf: (i: number) => number): { p25: number; p50: number; p75: number } | null {
  const total = counts.reduce((s, c) => s + Math.max(0, c), 0);
  if (total <= 0) return null;
  const at = (q: number) => {
    const target = q * total;
    let seen = 0;
    for (let i = 0; i < counts.length; i++) {
      seen += Math.max(0, counts[i]!);
      if (seen >= target && seen > 0) return valueOf(i);
    }
    return valueOf(counts.length - 1);
  };
  return { p25: at(0.25), p50: at(0.5), p75: at(0.75) };
}

export function roundQuartiles<T extends { p25: number; p50: number; p75: number } | null>(q: T): T {
  if (!q) return q;
  return { p25: sig3(q.p25), p50: sig3(q.p50), p75: sig3(q.p75) } as T;
}

/**
 * The UTC day of an export run ("2026-12-14"), for `generatedAt` and `lastExportAt`. The day and
 * no more: a run's time to the second, beside a release, would narrow when the last counted play
 * happened.
 */
export function isoDay(now: number): string {
  return new Date(now).toISOString().slice(0, 10);
}

/** Sorts string keys for deterministic output. */
export function byKey<T>(rec: Record<string, T>): [string, T][] {
  return Object.entries(rec).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
}

/**
 * JSON with two-space indentation and a trailing newline, keeping each object's key order
 * (callers build objects in a fixed order and pass accumulators through `canonical`), with
 * short arrays and objects of plain values on one line so diffs stay readable.
 */
export function stableJson(value: unknown): string {
  return write(value, "") + "\n";
}

const INLINE = 100;

function write(value: unknown, indent: string): string {
  if (value === null || typeof value !== "object") return JSON.stringify(value ?? null);
  const inner = indent + "  ";
  if (Array.isArray(value)) {
    if (value.length === 0) return "[]";
    const flat = value.every((x) => x === null || typeof x !== "object");
    if (flat) {
      const one = `[${value.map((x) => JSON.stringify(x)).join(", ")}]`;
      if (one.length + indent.length <= INLINE) return one;
    }
    return `[\n${value.map((x) => inner + write(x, inner)).join(",\n")}\n${indent}]`;
  }
  const entries = Object.entries(value as Record<string, unknown>).filter(([, v]) => v !== undefined);
  if (entries.length === 0) return "{}";
  const flat = entries.every(([, v]) => v === null || typeof v !== "object");
  if (flat) {
    const one = `{ ${entries.map(([k, v]) => `${JSON.stringify(k)}: ${JSON.stringify(v)}`).join(", ")} }`;
    if (one.length + indent.length <= INLINE) return one;
  }
  return `{\n${entries.map(([k, v]) => `${inner}${JSON.stringify(k)}: ${write(v, inner)}`).join(",\n")}\n${indent}}`;
}

/**
 * A map keyed by ids from a spec or a batch. Ids such as `constructor` or `toString` are valid
 * spec ids; on a plain object `r[id] ??= x` would find Object.prototype's member instead, so
 * every id-keyed record in the aggregator has no prototype.
 */
export function dict<T>(): Record<string, T> {
  return Object.create(null) as Record<string, T>;
}

/** `r[k]` when `r` has it as its own property, else undefined (never a prototype member). */
export function getOwn<T>(r: Readonly<Record<string, T>> | null | undefined, k: string): T | undefined {
  return r && Object.prototype.hasOwnProperty.call(r, k) ? r[k] : undefined;
}

/**
 * A deep copy of parsed JSON with every object re-homed into a null-prototype map, and any
 * `__proto__` key left out (no closed set admits that id). Every path that loads an
 * accumulator (game files, the pending store) goes through this.
 */
export function rehome<T>(value: T): T {
  if (Array.isArray(value)) return value.map((x) => rehome(x)) as T;
  if (value && typeof value === "object") {
    const out = dict<unknown>();
    for (const k of Object.keys(value)) {
      if (k === "__proto__") continue;
      out[k] = rehome((value as Record<string, unknown>)[k]);
    }
    return out as T;
  }
  return value;
}
