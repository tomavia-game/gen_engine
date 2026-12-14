/**
 * Seam checks and repair for tileable textures (both axes) and horizontally
 * tileable strips and backdrops.
 *
 * Score: the colour jump across the wrap edge divided by the typical jump
 * between neighbouring columns (or rows) inside the image. A value near 1
 * means the wrap is as smooth as the interior.
 *
 * Repair: blend the image with a copy rolled by half its size, weighting the
 * rolled copy only near the edges. The rolled copy is continuous across the
 * wrap, and its own seam sits in the middle where its weight is zero.
 */
import type { Raster } from "./raster";

const px = (r: Raster, x: number, y: number) => (y * r.w + x) * 4;

function colDiff(r: Raster, a: number, b: number): number {
  let s = 0;
  for (let y = 0; y < r.h; y++) {
    const i = px(r, a, y), j = px(r, b, y);
    const wa = r.data[i + 3] / 255, wb = r.data[j + 3] / 255;
    s += (Math.abs(r.data[i] * wa - r.data[j] * wb) + Math.abs(r.data[i + 1] * wa - r.data[j + 1] * wb) + Math.abs(r.data[i + 2] * wa - r.data[j + 2] * wb)) / 3 + Math.abs(r.data[i + 3] - r.data[j + 3]) * 0.5;
  }
  return s / r.h;
}

function rowDiff(r: Raster, a: number, b: number): number {
  let s = 0;
  for (let x = 0; x < r.w; x++) {
    const i = px(r, x, a), j = px(r, x, b);
    s += (Math.abs(r.data[i] - r.data[j]) + Math.abs(r.data[i + 1] - r.data[j + 1]) + Math.abs(r.data[i + 2] - r.data[j + 2])) / 3 + Math.abs(r.data[i + 3] - r.data[j + 3]) * 0.5;
  }
  return s / r.w;
}

/** Wrap-edge jump relative to interior jumps along one axis. */
export function seamScore(r: Raster, axis: "x" | "y"): number {
  const n = axis === "x" ? r.w : r.h;
  const diff = axis === "x" ? (a: number, b: number) => colDiff(r, a, b) : (a: number, b: number) => rowDiff(r, a, b);
  // Compare with the 98th percentile of interior jumps: regular patterns (bricks, planks)
  // have legitimate hard lines, and the wrap only needs to be no worse than those.
  const d: number[] = [];
  for (let i = 4; i < n - 5; i += Math.max(1, Math.floor(n / 128))) d.push(diff(i, i + 1));
  d.sort((a, b) => a - b);
  const p98 = d.length ? d[Math.floor(d.length * 0.98)] : 1;
  return diff(n - 1, 0) / Math.max(1, p98);
}

export interface SeamReport {
  x: number;
  y?: number;
  ok: boolean;
}

export function checkSeams(r: Raster, tile: "xy" | "x", limit = 1.6): SeamReport {
  const x = seamScore(r, "x");
  const y = tile === "xy" ? seamScore(r, "y") : undefined;
  return { x, y, ok: x <= limit && (y === undefined || y <= limit) };
}

const smooth = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));

/** Makes the image tile along one axis. `band` is the fraction of each half (from the edge inward) used for blending. */
export function repairAxis(r: Raster, axis: "x" | "y", band = 0.5): Raster {
  const { w, h, data } = r;
  const out = new Uint8Array(data.length);
  const n = axis === "x" ? w : h;
  const half = Math.floor(n / 2);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const t = axis === "x" ? x : y;
      // Distance from the image centre line, 0 in the middle, 1 at the edges.
      const d = Math.abs(t + 0.5 - n / 2) / (n / 2);
      const wr = smooth((d - (1 - band)) / band);
      const rx = axis === "x" ? (x + half) % w : x;
      const ry = axis === "y" ? (y + half) % h : y;
      const i = (y * w + x) * 4, j = (ry * w + rx) * 4;
      const a0 = data[i + 3] / 255, a1 = data[j + 3] / 255;
      const a = a0 * (1 - wr) + a1 * wr;
      out[i + 3] = Math.round(a * 255);
      for (let c = 0; c < 3; c++) out[i + c] = a > 0 ? Math.round((data[i + c] * a0 * (1 - wr) + data[j + c] * a1 * wr) / a) : 0;
    }
  return { w, h, data: out };
}

/**
 * Makes the image tile along one axis without moving anything: each line across the seam gets the
 * difference between its two edge pixels spread out as a ramp over `band` of the size from either
 * edge, so the edges meet at their average. For drawings with structure (a facade with windows),
 * where `repairAxis` would fade a shifted copy of the windows into the edges.
 */
export function matchEdges(r: Raster, axis: "x" | "y", band = 0.12): Raster {
  const { w, h, data } = r;
  const out = new Uint8Array(data);
  const n = axis === "x" ? w : h, m = axis === "x" ? h : w;
  const reach = Math.max(2, Math.round(n * band));
  const at = (line: number, t: number) => (axis === "x" ? line * w + t : t * w + line) * 4;
  for (let line = 0; line < m; line++)
    for (let c = 0; c < 3; c++) {
      // Edge colours averaged over a few pixels, so a single speck does not set the ramp.
      let a = 0, b = 0;
      for (let k = 0; k < 3; k++) { a += data[at(line, k) + c]; b += data[at(line, n - 1 - k) + c]; }
      const half = (a - b) / 6;
      for (let t = 0; t < reach; t++) {
        const f = smooth(1 - t / reach) * half;
        out[at(line, t) + c] = Math.max(0, Math.min(255, Math.round(data[at(line, t) + c] - f)));
        out[at(line, n - 1 - t) + c] = Math.max(0, Math.min(255, Math.round(data[at(line, n - 1 - t) + c] + f)));
      }
    }
  return { w, h, data: out };
}

export function makeTileable(r: Raster, tile: "xy" | "x", band = 0.5): Raster {
  let o = repairAxis(r, "x", band);
  if (tile === "xy") o = repairAxis(o, "y", band);
  return o;
}

/** Compresses luminance contrast toward the mean when the texture is busier than `maxStd` (0..1). */
export function calm(r: Raster, maxStd = 0.1): { img: Raster; std: number } {
  const { data } = r;
  let s = 0, s2 = 0;
  const n = r.w * r.h;
  for (let i = 0; i < data.length; i += 4) {
    const l = (0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]) / 255;
    s += l;
    s2 += l * l;
  }
  const mean = s / n, std = Math.sqrt(Math.max(0, s2 / n - mean * mean));
  if (std <= maxStd) return { img: r, std };
  const k = Math.max(0.65, maxStd / std);
  const out = new Uint8Array(data);
  const m = mean * 255;
  for (let i = 0; i < data.length; i += 4) for (let c = 0; c < 3; c++) out[i + c] = Math.max(0, Math.min(255, Math.round(m + (data[i + c] - m) * k)));
  return { img: { w: r.w, h: r.h, data: out }, std };
}
