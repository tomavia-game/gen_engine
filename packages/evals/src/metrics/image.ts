import { type Raster, resize, rgbToHsv } from "@gen/assets";

export const OPAQUE = 128;

export const luma = (r: number, g: number, b: number) => (0.299 * r + 0.587 * g + 0.114 * b) / 255;

export function opaqueCount(img: Raster, alpha = OPAQUE): number {
  let n = 0;
  for (let i = 3; i < img.data.length; i += 4) if (img.data[i]! > alpha) n++;
  return n;
}

export async function scaleTo(img: Raster, side: number, by: "max" | "h" = "max"): Promise<Raster> {
  const cur = by === "h" ? img.h : Math.max(img.w, img.h);
  if (!cur || cur === side) return img;
  const s = side / cur;
  return resize(img, Math.max(1, Math.round(img.w * s)), Math.max(1, Math.round(img.h * s)));
}

export const EDGE_THRESHOLD = 0.5;

export function edgeDensity(img: Raster, threshold = EDGE_THRESHOLD, alpha = OPAQUE): number {
  const { w, h, data } = img;
  const L = new Float64Array(w * h);
  const on = new Uint8Array(w * h);
  for (let p = 0; p < w * h; p++) {
    const i = p * 4;
    L[p] = luma(data[i]!, data[i + 1]!, data[i + 2]!);
    on[p] = data[i + 3]! > alpha ? 1 : 0;
  }
  let edges = 0, opaque = 0;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const p = y * w + x;
      if (!on[p]) continue;
      opaque++;
      const c = L[p]!;
      const v = (dx: number, dy: number) => {
        const q = Math.min(h - 1, Math.max(0, y + dy)) * w + Math.min(w - 1, Math.max(0, x + dx));
        return on[q] ? L[q]! : c;
      };
      const gx = v(1, -1) + 2 * v(1, 0) + v(1, 1) - v(-1, -1) - 2 * v(-1, 0) - v(-1, 1);
      const gy = v(-1, 1) + 2 * v(0, 1) + v(1, 1) - v(-1, -1) - 2 * v(0, -1) - v(1, -1);
      if (Math.sqrt(gx * gx + gy * gy) > threshold) edges++;
    }
  return opaque ? edges / opaque : 0;
}

export function distinctColors(img: Raster, bits = 5, alpha = OPAQUE): number {
  const shift = 8 - bits;
  const seen = new Set<number>();
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3]! <= alpha) continue;
    seen.add(((d[i]! >> shift) << (2 * bits)) | ((d[i + 1]! >> shift) << bits) | (d[i + 2]! >> shift));
  }
  return seen.size;
}

export function luminanceEntropy(img: Raster, alpha = OPAQUE): number {
  const bins = new Float64Array(256);
  let n = 0;
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3]! <= alpha) continue;
    bins[Math.min(255, Math.round(luma(d[i]!, d[i + 1]!, d[i + 2]!) * 255))]!++;
    n++;
  }
  let e = 0;
  for (const c of bins) if (c) e -= (c / n) * Math.log2(c / n);
  return e;
}

export interface Complexity {
  edgeDensity: number;
  colors: number;
  entropy: number;
  complexity: number;
}

export function complexityScore(edge: number, colors: number, entropy: number): number {
  const c = (Math.min(1, edge) + Math.min(1, Math.log2(1 + colors) / 15) + Math.min(1, entropy / 8)) / 3;
  return Math.max(0, Math.min(1, c));
}

export function complexity(img: Raster): Complexity {
  const e = edgeDensity(img), c = distinctColors(img), h = luminanceEntropy(img);
  return { edgeDensity: e, colors: c, entropy: h, complexity: complexityScore(e, c, h) };
}

export function colorHistogram(img: Raster, bits = 3, alpha = OPAQUE): Float64Array {
  const shift = 8 - bits;
  const out = new Float64Array(1 << (3 * bits));
  let n = 0;
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3]! <= alpha) continue;
    out[((d[i]! >> shift) << (2 * bits)) | ((d[i + 1]! >> shift) << bits) | (d[i + 2]! >> shift)]!++;
    n++;
  }
  if (n) for (let k = 0; k < out.length; k++) out[k]! /= n;
  return out;
}

export function histogramDistance(a: ArrayLike<number>, b: ArrayLike<number>): number {
  if (a.length !== b.length) throw new Error(`histograms differ in length (${a.length} vs ${b.length})`);
  let s = 0;
  for (let i = 0; i < a.length; i++) s += Math.abs(a[i]! - b[i]!);
  return s / 2;
}

export const HSV_BINS = 12 * 2 * 3 + 3;

export function hsvHistogram(img: Raster, alpha = OPAQUE): Float64Array {
  const out = new Float64Array(HSV_BINS);
  let n = 0;
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3]! <= alpha) continue;
    out[hsvBin(d[i]!, d[i + 1]!, d[i + 2]!)]!++;
    n++;
  }
  if (n) for (let k = 0; k < out.length; k++) out[k]! /= n;
  return out;
}

export function hsvBin(r: number, g: number, b: number): number {
  const [h, s, v] = rgbToHsv(r, g, b);
  const vb = v < 0.35 ? 0 : v < 0.7 ? 1 : 2;
  if (s < 0.2) return 72 + vb;
  const hb = Math.min(11, Math.floor(h / 30));
  const sb = s < 0.55 ? 0 : 1;
  return (hb * 2 + sb) * 3 + vb;
}

export function mixHistograms(hs: ArrayLike<number>[], weights?: number[]): Float64Array {
  const out = new Float64Array(hs[0]?.length ?? 0);
  let total = 0;
  hs.forEach((h, j) => {
    const w = weights?.[j] ?? 1;
    total += w;
    for (let i = 0; i < out.length; i++) out[i]! += h[i]! * w;
  });
  if (total) for (let i = 0; i < out.length; i++) out[i]! /= total;
  return out;
}

const hexRgb = (h: string): [number, number, number] => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const MAX_RGB = Math.sqrt(3 * 255 * 255);

export function colorSetDistance(a: string[], b: string[]): number {
  if (!a.length || !b.length) return a.length || b.length ? 1 : 0;
  const B = b.map(hexRgb);
  let s = 0;
  for (const c of a.map(hexRgb)) s += Math.min(...B.map((o) => Math.hypot(o[0] - c[0], o[1] - c[1], o[2] - c[2])));
  return s / a.length / MAX_RGB;
}

export function clearShare(img: Raster, box = { x: 0, y: 0, w: img.w, h: img.h }, alpha = 16): number {
  let n = 0, clear = 0;
  for (let y = Math.max(0, box.y); y < Math.min(img.h, box.y + box.h); y++)
    for (let x = Math.max(0, box.x); x < Math.min(img.w, box.x + box.w); x++) {
      n++;
      if (img.data[(y * img.w + x) * 4 + 3]! <= alpha) clear++;
    }
  return n ? clear / n : 0;
}

export function borderClearShare(img: Raster, band = 0.02, alpha = 16): number {
  const b = Math.max(1, Math.round(Math.min(img.w, img.h) * band));
  let n = 0, clear = 0;
  for (let y = 0; y < img.h; y++)
    for (let x = 0; x < img.w; x++) {
      if (x >= b && x < img.w - b && y >= b && y < img.h - b) continue;
      n++;
      if (img.data[(y * img.w + x) * 4 + 3]! <= alpha) clear++;
    }
  return n ? clear / n : 0;
}

export function relativeSpread(values: number[]): number {
  if (values.length < 2) return 0;
  const max = Math.max(...values), min = Math.min(...values);
  return max > 0 ? (max - min) / max : 0;
}

export function meanPairwise<T>(xs: T[], f: (a: T, b: T) => number): number {
  let s = 0, n = 0;
  for (let i = 0; i < xs.length; i++) for (let j = i + 1; j < xs.length; j++) { s += f(xs[i]!, xs[j]!); n++; }
  return n ? s / n : 0;
}
