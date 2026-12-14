// Readability measures for scripts/wreck-strip.mjs (tested in test/strip-metrics.test.ts): how far a shape's
// luminance stands from the ground round it, and how much a smoke column changes the pixels behind it.
import { bytes, maskBox } from "./pixels.mjs";

const lumAt = (d, i) => 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];

/**
 * The ring round a mask: its bounding box grown by `pad` of its size on each side, minus the box grown by
 * a twentieth (so the shape's own soft edge is not counted as ground). Empty when the mask is.
 */
export function ringAround(mask, w, h, pad = 0.35) {
  const m = new Uint8Array(mask.length);
  const b = maskBox(mask, w);
  if (!b) return m;
  const g = (p) => ({ x0: b.x - Math.round(b.w * p), x1: b.x + b.w + Math.round(b.w * p), y0: b.y - Math.round(b.h * p), y1: b.y + b.h + Math.round(b.h * p) });
  const o = g(pad), i = g(0.05);
  for (let y = Math.max(0, o.y0); y < Math.min(h, o.y1); y++)
    for (let x = Math.max(0, o.x0); x < Math.min(w, o.x1); x++) if (!(x >= i.x0 && x < i.x1 && y >= i.y0 && y < i.y1)) m[y * w + x] = 1;
  return m;
}

/**
 * A shape against the ground round it: mean luminance (0 to 255) inside `mask` and inside `ring`, and the
 * contrast, their absolute difference.
 */
export function contrastIn(img, mask, ring) {
  const d = bytes(img);
  let a = 0, na = 0, b = 0, nb = 0;
  for (let p = 0; p < mask.length; p++) {
    if (mask[p]) (a += lumAt(d, p * 4)), na++;
    else if (ring[p]) (b += lumAt(d, p * 4)), nb++;
  }
  const body = na ? a / na : 0, ground = nb ? b / nb : 0;
  return { body: +body.toFixed(1), ground: +ground.toFixed(1), contrast: +Math.abs(body - ground).toFixed(1), px: na };
}

/**
 * How much `img` differs in luminance from `bg` (the same view without the smoke) over `region`: the mean
 * absolute difference and its 90th percentile (the dense part of the puffs: smoke covers part of a column).
 */
export function lumaQuantileDiff(img, bg, region) {
  const x = bytes(img), y = bytes(bg);
  const ds = [];
  for (let p = 0; p < region.length; p++) if (region[p]) ds.push(Math.abs(lumAt(x, p * 4) - lumAt(y, p * 4)));
  if (!ds.length) return { mean: 0, p90: 0 };
  ds.sort((a, b) => a - b);
  const mean = ds.reduce((t, v) => t + v, 0) / ds.length;
  return { mean: +mean.toFixed(1), p90: +ds[Math.min(ds.length - 1, Math.floor(ds.length * 0.9))].toFixed(1) };
}
