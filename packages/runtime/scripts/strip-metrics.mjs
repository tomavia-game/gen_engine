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

/**
 * A shape mask cleaned to one solid body: its largest 8-connected part, with the holes inside it filled (a
 * husk's pixels that happen to match the ground behind them would otherwise count as outline). With `seed`
 * ({ x, y, r } in the mask's pixels): the largest part that comes within `r` of that point (else the nearest part),
 * so another vehicle driving into the box (a passing van beside the husk) is not taken for it, nor a speck of the
 * husk's own edge that happens to lie nearer the point than its body.
 */
export function solidShape(mask, w, h, seed = null) {
  const lab = new Int32Array(mask.length).fill(-1);
  let best = -1, bestN = 0, bestD = Infinity, n = 0;
  const stack = [];
  for (let p = 0; p < mask.length; p++) {
    if (!mask[p] || lab[p] >= 0) continue;
    let c = 0, dmin = Infinity;
    lab[p] = n;
    stack.push(p);
    while (stack.length) {
      const q = stack.pop();
      c++;
      const x = q % w, y = (q - x) / w;
      if (seed) dmin = Math.min(dmin, (x - seed.x) ** 2 + (y - seed.y) ** 2);
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          const X = x + dx, Y = y + dy;
          if (X < 0 || Y < 0 || X >= w || Y >= h) continue;
          const r = Y * w + X;
          if (mask[r] && lab[r] < 0) (lab[r] = n), stack.push(r);
        }
    }
    if (seed) {
      // Within reach beats out of reach; among those within reach the larger, else the nearer.
      const r2 = (seed.r ?? 0) ** 2, inA = dmin <= r2, inB = bestD <= r2;
      if (best < 0 || (inA && !inB) || (inA && inB && c > bestN) || (!inA && !inB && dmin < bestD)) (bestN = c), (bestD = dmin), (best = n);
    } else if (c > bestN) (bestN = c), (best = n);
    n++;
  }
  const out = new Uint8Array(mask.length);
  if (best < 0) return out;
  // Outside: flood from the border over everything that is not the kept part; the rest is the solid shape.
  const outside = new Uint8Array(mask.length);
  for (let x = 0; x < w; x++) for (const y of [0, h - 1]) if (lab[y * w + x] !== best && !outside[y * w + x]) (outside[y * w + x] = 1), stack.push(y * w + x);
  for (let y = 0; y < h; y++) for (const x of [0, w - 1]) if (lab[y * w + x] !== best && !outside[y * w + x]) (outside[y * w + x] = 1), stack.push(y * w + x);
  while (stack.length) {
    const q = stack.pop();
    const x = q % w, y = (q - x) / w;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const X = x + dx, Y = y + dy;
      if (X < 0 || Y < 0 || X >= w || Y >= h) continue;
      const r = Y * w + X;
      if (!outside[r] && lab[r] !== best) (outside[r] = 1), stack.push(r);
    }
  }
  for (let p = 0; p < out.length; p++) out[p] = outside[p] ? 0 : 1;
  return out;
}

/** The bands either side of a mask's outline: mask pixels within `px` of the outside, and outside pixels within `px` of the mask (square distance). */
export function edgeBands(mask, w, h, px = 2) {
  const inside = new Uint8Array(mask.length), outside = new Uint8Array(mask.length);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const p = y * w + x;
      let other = false;
      for (let dy = -px; dy <= px && !other; dy++)
        for (let dx = -px; dx <= px; dx++) {
          const X = x + dx, Y = y + dy;
          // Off the image counts as outside for a mask pixel, never as mask for an outside one.
          const m = X >= 0 && Y >= 0 && X < w && Y < h ? mask[Y * w + X] : 0;
          if (m !== mask[p]) {
            other = true;
            break;
          }
        }
      if (other) (mask[p] ? inside : outside)[p] = 1;
    }
  return { inside, outside };
}

/**
 * Contrast across a shape's outline: mean luminance (0 to 255) in the band `px` wide just inside it and in the band
 * just outside it, and their absolute difference (how crisply the outline stands from the ground at its edge).
 */
export function edgeContrast(img, mask, w, h, px = 2) {
  const d = bytes(img);
  const { inside, outside } = edgeBands(mask, w, h, px);
  let a = 0, na = 0, b = 0, nb = 0;
  for (let p = 0; p < mask.length; p++) {
    if (inside[p]) (a += lumAt(d, p * 4)), na++;
    else if (outside[p]) (b += lumAt(d, p * 4)), nb++;
  }
  const i = na ? a / na : 0, o = nb ? b / nb : 0;
  return { inside: +i.toFixed(1), outside: +o.toFixed(1), contrast: +Math.abs(i - o).toFixed(1), px: na };
}

/** How far two images differ inside a mask: mean absolute luminance difference and mean summed RGB difference (0 to 765). */
export function diffInside(a, b, mask) {
  const x = bytes(a), y = bytes(b);
  let l = 0, c = 0, n = 0;
  for (let p = 0; p < mask.length; p++) {
    if (!mask[p]) continue;
    const i = p * 4;
    l += Math.abs(lumAt(x, i) - lumAt(y, i));
    c += Math.abs(x[i] - y[i]) + Math.abs(x[i + 1] - y[i + 1]) + Math.abs(x[i + 2] - y[i + 2]);
    n++;
  }
  return { luma: n ? +(l / n).toFixed(1) : 0, rgb: n ? +(c / n).toFixed(1) : 0, px: n };
}
