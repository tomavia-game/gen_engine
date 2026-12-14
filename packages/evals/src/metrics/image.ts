/**
 * Image measurements shared by the suites that judge pictures (image models' sprites, text models'
 * rendered SVGs). Every function is a pure function of a `Raster` from `@gen/assets` (RGBA, row-major),
 * so a number repeats exactly for the same pixels. Nothing here knows about a suite, a brief or a model.
 *
 * "Opaque" means alpha above 128 throughout: that is where the library's own colour measurement
 * (`measureColors`) draws the line, so the numbers here describe the same pixels the library does.
 */
import { type Raster, resize, rgbToHsv } from "@gen/assets";

export const OPAQUE = 128;

/** Luminance 0..1 (Rec. 601 weights, as the library's `calm` uses). */
export const luma = (r: number, g: number, b: number) => (0.299 * r + 0.587 * g + 0.114 * b) / 255;

export function opaqueCount(img: Raster, alpha = OPAQUE): number {
  let n = 0;
  for (let i = 3; i < img.data.length; i += 4) if (img.data[i]! > alpha) n++;
  return n;
}

/**
 * Scales so the longest side (or the height, with `by: "h"`) is exactly `side` pixels, up or down.
 * Used to measure every sprite at the size the game draws it, so a model that returns more pixels
 * does not look more detailed for that alone.
 */
export async function scaleTo(img: Raster, side: number, by: "max" | "h" = "max"): Promise<Raster> {
  const cur = by === "h" ? img.h : Math.max(img.w, img.h);
  if (!cur || cur === side) return img;
  const s = side / cur;
  return resize(img, Math.max(1, Math.round(img.w * s)), Math.max(1, Math.round(img.h * s)));
}

/** Default Sobel magnitude above which a pixel counts as an edge: a luminance step of about 1/8 (32 of 255). */
export const EDGE_THRESHOLD = 0.5;

/**
 * Edge density: the share of opaque pixels whose Sobel gradient magnitude over luminance exceeds
 * `threshold`. Out-of-image neighbours repeat the nearest edge pixel; transparent neighbours take the
 * centre pixel's value, so the outline against an empty background is not counted, only drawn detail.
 */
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

/** Distinct colours among opaque pixels after keeping `bits` bits per channel (5: 32 levels each). */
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

/** Shannon entropy in bits (0..8) of the 256-bin luminance histogram of opaque pixels. */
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
  /** The fixed combination of the three, 0..1; see `complexityScore`. */
  complexity: number;
}

/**
 * One complexity number, 0..1: the mean of edge density (already a share), the distinct 5-bit colour
 * count on a log scale (log2(1 + colours) / 15, since 5 bits per channel allow 2^15 colours) and the
 * luminance entropy over its maximum of 8 bits. Fixed on purpose so results stay comparable across runs.
 */
export function complexityScore(edge: number, colors: number, entropy: number): number {
  const c = (Math.min(1, edge) + Math.min(1, Math.log2(1 + colors) / 15) + Math.min(1, entropy / 8)) / 3;
  return Math.max(0, Math.min(1, c));
}

export function complexity(img: Raster): Complexity {
  const e = edgeDensity(img), c = distinctColors(img), h = luminanceEntropy(img);
  return { edgeDensity: e, colors: c, entropy: h, complexity: complexityScore(e, c, h) };
}

/** Normalised RGB histogram of opaque pixels with `bits` bits per channel (3: 512 bins). Sums to 1, or all 0 when nothing is opaque. */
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

/** Total variation distance between two normalised histograms: 0 identical, 1 disjoint. */
export function histogramDistance(a: ArrayLike<number>, b: ArrayLike<number>): number {
  if (a.length !== b.length) throw new Error(`histograms differ in length (${a.length} vs ${b.length})`);
  let s = 0;
  for (let i = 0; i < a.length; i++) s += Math.abs(a[i]! - b[i]!);
  return s / 2;
}

/**
 * Hue, saturation and value histogram of opaque pixels, normalised: 12 hues (30 degrees each) times
 * 2 saturations (0.2 to 0.55, above 0.55) times 3 values (below 0.35, to 0.7, above) for coloured
 * pixels, then 3 value bins for greys (saturation below 0.2, whose hue means nothing). 75 bins.
 */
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

/** Weighted mean of normalised histograms (weights default to 1), renormalised to sum to 1. */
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

/**
 * How far one set of colours (#rrggbb) is from another: for each colour of `a`, the RGB distance to the
 * nearest colour of `b`, averaged and divided by the largest possible distance. 0: every colour of `a`
 * is in `b`; 1: black against white. Not symmetric on purpose: it asks whether `a` stays inside `b`.
 */
export function colorSetDistance(a: string[], b: string[]): number {
  if (!a.length || !b.length) return a.length || b.length ? 1 : 0;
  const B = b.map(hexRgb);
  let s = 0;
  for (const c of a.map(hexRgb)) s += Math.min(...B.map((o) => Math.hypot(o[0] - c[0], o[1] - c[1], o[2] - c[2])));
  return s / a.length / MAX_RGB;
}

/** Share of the pixels inside `box` (default: the whole image) with alpha at most `alpha` (16: the slicer's threshold). */
export function clearShare(img: Raster, box = { x: 0, y: 0, w: img.w, h: img.h }, alpha = 16): number {
  let n = 0, clear = 0;
  for (let y = Math.max(0, box.y); y < Math.min(img.h, box.y + box.h); y++)
    for (let x = Math.max(0, box.x); x < Math.min(img.w, box.x + box.w); x++) {
      n++;
      if (img.data[(y * img.w + x) * 4 + 3]! <= alpha) clear++;
    }
  return n ? clear / n : 0;
}

/** Share of the outer ring (`band` of the shorter side on each edge) with alpha at most `alpha`: a clean transparent sheet scores 1. */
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

/** (largest - smallest) / largest of positive values; 0 when all equal or fewer than two. */
export function relativeSpread(values: number[]): number {
  if (values.length < 2) return 0;
  const max = Math.max(...values), min = Math.min(...values);
  return max > 0 ? (max - min) / max : 0;
}

/** Mean of `f` over every unordered pair; 0 with fewer than two items. */
export function meanPairwise<T>(xs: T[], f: (a: T, b: T) => number): number {
  let s = 0, n = 0;
  for (let i = 0; i < xs.length; i++) for (let j = i + 1; j < xs.length; j++) { s += f(xs[i]!, xs[j]!); n++; }
  return n ? s / n : 0;
}
