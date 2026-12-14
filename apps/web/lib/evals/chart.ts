/** Geometry for the small SVG charts: scales, ticks and label placement. Pure, so it is tested. */

export interface Scale {
  (v: number): number;
  ticks: number[];
  log: boolean;
}

/** Round tick values (1, 2, 5 times a power of ten) covering [lo, hi]. */
export function niceTicks(lo: number, hi: number, count = 5): number[] {
  if (!(hi > lo)) return [lo];
  const raw = (hi - lo) / Math.max(1, count);
  const pow = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * pow).find((s) => s >= raw) ?? 10 * pow;
  const out: number[] = [];
  const first = Math.floor(lo / step + 1e-9), last = Math.ceil(hi / step - 1e-9);
  for (let k = first; k <= last; k++) out.push(Number((k * step).toPrecision(12)));
  return out;
}

/** Linear scale over a domain widened to round ticks. */
export function linearScale(lo: number, hi: number, r0: number, r1: number, count = 5): Scale {
  if (!(hi > lo)) hi = lo + 1;
  const ticks = niceTicks(lo, hi, count);
  const d0 = Math.min(lo, ticks[0]!);
  const d1 = Math.max(hi, ticks[ticks.length - 1]!);
  const f = ((v: number) => r0 + ((v - d0) / (d1 - d0)) * (r1 - r0)) as Scale;
  f.ticks = ticks;
  f.log = false;
  return f;
}

/** Log scale over whole decades, for dollars that differ by tens of times between models. */
export function logScale(lo: number, hi: number, r0: number, r1: number): Scale {
  const a = Math.floor(Math.log10(lo));
  const b = Math.max(a + 1, Math.ceil(Math.log10(hi)));
  const f = ((v: number) => r0 + ((Math.log10(Math.max(v, 10 ** a)) - a) / (b - a)) * (r1 - r0)) as Scale;
  const ticks: number[] = [];
  for (let k = a; k <= b; k++) {
    ticks.push(Number((10 ** k).toPrecision(6)));
    if (b - a <= 2 && k < b) ticks.push(Number((3 * 10 ** k).toPrecision(6)));
  }
  f.ticks = ticks.sort((x, y) => x - y);
  f.log = true;
  return f;
}

/** Log when every value is positive and they span twenty times or more; linear from zero otherwise. */
export function autoScale(values: number[], r0: number, r1: number): Scale {
  const pos = values.filter((v) => v > 0);
  const min = Math.min(...pos), max = Math.max(...values, 0);
  if (pos.length === values.length && pos.length > 1 && max / min >= 20) return logScale(min, max, r0, r1);
  return linearScale(0, max > 0 ? max * 1.05 : 1, r0, r1);
}

export interface LabelBox {
  x: number;
  y: number;
  width: number;
  anchor: "start" | "end";
}

/**
 * Places a text label beside each point, flipping to the left near the right edge and nudging
 * down (then up) past labels already placed, so names do not print over each other.
 */
export function placeLabels(points: { x: number; y: number; text: string }[], opts: { right: number; charWidth: number; lineHeight: number; top: number; bottom: number }): LabelBox[] {
  const placed: { x0: number; x1: number; y: number }[] = [];
  const order = points.map((p, i) => ({ p, i })).sort((a, b) => a.p.y - b.p.y || a.p.x - b.p.x);
  const out: LabelBox[] = new Array(points.length);
  for (const { p, i } of order) {
    const width = p.text.length * opts.charWidth;
    const anchor: LabelBox["anchor"] = p.x + 8 + width > opts.right ? "end" : "start";
    const x0 = anchor === "start" ? p.x + 8 : p.x - 8 - width;
    const x1 = x0 + width;
    const clash = (y: number) => placed.some((q) => q.x0 < x1 && x0 < q.x1 && Math.abs(q.y - y) < opts.lineHeight);
    let y = p.y + 4;
    for (let step = 1; step < 12 && clash(y); step++) {
      const down = p.y + 4 + step * (opts.lineHeight / 2) * (step % 2 ? 1 : -1) * Math.ceil(step / 2);
      y = Math.max(opts.top, Math.min(opts.bottom, down));
    }
    placed.push({ x0, x1, y });
    out[i] = { x: anchor === "start" ? p.x + 8 : p.x - 8, y, width, anchor };
  }
  return out;
}
