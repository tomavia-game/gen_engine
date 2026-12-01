/**
 * Colour measurement: dominant hue and its share (used by the renderer to
 * recolour a sprite by rotating that hue band) and a few representative
 * colours (used to match sprites to a game's palette).
 */
import type { Raster } from "./raster";

export interface ColorStats {
  /** Dominant hue in degrees, 0..359. */
  hue: number;
  /** Share of opaque pixels within about 20 degrees of the dominant hue and saturated enough to read as that hue. */
  hueShare: number;
  /** Up to five representative colours, most common first, as #rrggbb. */
  colors: string[];
}

export function rgbToHsv(r: number, g: number, b: number): [number, number, number] {
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
  let h = 0;
  if (d > 0) {
    if (max === r) h = ((g - b) / d) % 6;
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  return [h, max === 0 ? 0 : d / max, max / 255];
}

const hex = (r: number, g: number, b: number) => "#" + [r, g, b].map((v) => Math.round(v).toString(16).padStart(2, "0")).join("");

export function measureColors(img: Raster): ColorStats {
  const bins = new Float64Array(36);
  const buckets = new Map<number, { n: number; r: number; g: number; b: number }>();
  let opaque = 0;
  const hues: number[] = [];
  const { data } = img;
  // Sample at most ~200k pixels.
  const step = Math.max(1, Math.floor((img.w * img.h) / 200_000));
  for (let p = 0; p < img.w * img.h; p += step) {
    const i = p * 4;
    if (data[i + 3] < 128) continue;
    opaque++;
    const r = data[i], g = data[i + 1], b = data[i + 2];
    const [h, s, v] = rgbToHsv(r, g, b);
    if (s > 0.2 && v > 0.18) {
      const bin = Math.floor(h / 10) % 36;
      // Weight by saturation so washed-out pixels do not decide the hue.
      bins[bin] += s;
      hues.push(h);
    }
    const key = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4);
    const bk = buckets.get(key);
    if (bk) { bk.n++; bk.r += r; bk.g += g; bk.b += b; } else buckets.set(key, { n: 1, r, g, b });
  }
  // Dominant hue: best window of three bins.
  let best = 0, bestW = -1;
  for (let i = 0; i < 36; i++) {
    const w = bins[(i + 35) % 36] + bins[i] + bins[(i + 1) % 36];
    if (w > bestW) { bestW = w; best = i; }
  }
  // Circular mean of hues in the window.
  let sx = 0, sy = 0;
  for (const h of hues) {
    const bin = Math.floor(h / 10) % 36;
    const d = Math.min(Math.abs(bin - best), 36 - Math.abs(bin - best));
    if (d <= 1) { sx += Math.cos((h * Math.PI) / 180); sy += Math.sin((h * Math.PI) / 180); }
  }
  let hue = hues.length ? (Math.atan2(sy, sx) * 180) / Math.PI : 0;
  if (hue < 0) hue += 360;
  let near = 0;
  for (const h of hues) {
    const d = Math.min(Math.abs(h - hue), 360 - Math.abs(h - hue));
    if (d <= 20) near++;
  }
  const hueShare = opaque ? near / opaque : 0;

  // Representative colours: most common 4-bit buckets, skipping near-duplicates.
  const sorted = [...buckets.values()].sort((a, b) => b.n - a.n);
  const colors: [number, number, number][] = [];
  for (const b of sorted) {
    const c: [number, number, number] = [b.r / b.n, b.g / b.n, b.b / b.n];
    if (colors.every((o) => Math.hypot(o[0] - c[0], o[1] - c[1], o[2] - c[2]) > 40)) colors.push(c);
    if (colors.length >= 5) break;
  }
  return { hue: Math.round(hue) % 360, hueShare: +hueShare.toFixed(3), colors: colors.map((c) => hex(...c)) };
}
