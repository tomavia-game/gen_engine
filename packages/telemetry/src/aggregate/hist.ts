export type Hist = Record<number, number>;

const LO = 0.5;
const RATIO = 1.2;
const LN_RATIO = Math.log(RATIO);
const MAX_BUCKET = 80;

export function bucketOf(value: number): number {
  if (!(value >= LO)) return 0;
  const b = 1 + Math.floor(Math.log(value / LO) / LN_RATIO + 1e-9);
  return Math.min(MAX_BUCKET, Math.max(1, b));
}

export function bucketRange(b: number): [number, number] {
  if (b <= 0) return [0, LO];
  return [LO * Math.pow(RATIO, b - 1), LO * Math.pow(RATIO, b)];
}

export function histAdd(h: Hist, value: number, count = 1): void {
  const b = bucketOf(value);
  const n = (h[b] ?? 0) + count;
  if (n === 0) delete h[b];
  else h[b] = n;
}

export function histMerge(into: Hist, from: Hist): void {
  for (const k of Object.keys(from)) {
    const b = Number(k);
    const n = (into[b] ?? 0) + from[b]!;
    if (n === 0) delete into[b];
    else into[b] = n;
  }
}

export function histCount(h: Hist): number {
  let n = 0;
  for (const k of Object.keys(h)) n += Math.max(0, h[Number(k)]!);
  return n;
}

export function histQuantile(h: Hist, q: number): number | null {
  const keys = Object.keys(h).map(Number).filter((b) => h[b]! > 0).sort((a, b) => a - b);
  const total = keys.reduce((s, b) => s + h[b]!, 0);
  if (total <= 0) return null;
  const target = Math.min(Math.max(q, 0), 1) * total;
  let seen = 0;
  for (const b of keys) {
    const c = h[b]!;
    if (seen + c >= target) {
      const frac = c > 0 ? (target - seen) / c : 0.5;
      const [lo, hi] = bucketRange(b);
      if (b === 0) return lo + (hi - lo) * frac;
      return lo * Math.pow(hi / lo, frac);
    }
    seen += c;
  }
  const [, hi] = bucketRange(keys[keys.length - 1]!);
  return hi;
}

export function histQuartiles(h: Hist): { p25: number; p50: number; p75: number } | null {
  const p50 = histQuantile(h, 0.5);
  if (p50 === null) return null;
  return { p25: histQuantile(h, 0.25)!, p50, p75: histQuantile(h, 0.75)! };
}
