// Pure pixel measures for the browser proofs (scripts/state-flow.mjs); tested in test/state-flow-pixels.test.ts.
// Images are { w, h, data } with data RGBA bytes (Uint8Array or a base64 string of them).

/** RGBA bytes of an image whose data may be base64. */
export function bytes(img) {
  return typeof img.data === "string" ? new Uint8Array(Buffer.from(img.data, "base64")) : img.data;
}

/** Mean absolute difference per colour channel (0 to 255) between two images of the same size. */
export function meanAbsDiff(a, b) {
  const x = bytes(a), y = bytes(b);
  if (x.length !== y.length) throw new Error(`size differs: ${x.length} vs ${y.length}`);
  let s = 0;
  for (let i = 0; i < x.length; i += 4) s += Math.abs(x[i] - y[i]) + Math.abs(x[i + 1] - y[i + 1]) + Math.abs(x[i + 2] - y[i + 2]);
  return s / ((x.length / 4) * 3);
}

/** Mean luminance (Rec. 601 weights, 0 to 255), optionally of a sub-box { x, y, w, h } only. */
export function luminance(img, box) {
  const d = bytes(img);
  const b = box ?? { x: 0, y: 0, w: img.w, h: img.h };
  let s = 0, n = 0;
  for (let y = Math.max(0, b.y); y < Math.min(img.h, b.y + b.h); y++)
    for (let x = Math.max(0, b.x); x < Math.min(img.w, b.x + b.w); x++) {
      const i = (y * img.w + x) * 4;
      s += 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
      n++;
    }
  return n ? s / n : 0;
}

/** Mask of pixels that differ from a background image by more than `thr` (sum of RGB differences). */
export function diffMask(img, bg, thr = 60) {
  const x = bytes(img), y = bytes(bg);
  const m = new Uint8Array(img.w * img.h);
  for (let p = 0; p < m.length; p++) {
    const i = p * 4;
    m[p] = Math.abs(x[i] - y[i]) + Math.abs(x[i + 1] - y[i + 1]) + Math.abs(x[i + 2] - y[i + 2]) > thr ? 1 : 0;
  }
  return m;
}

/**
 * Principal axis of a mask from its second moments: the angle of the long axis in radians
 * (0 along screen x, increasing toward screen y, in [0, pi)), the elongation (long over short
 * standard deviation, 1 for a disc) and the pixel count.
 */
export function principalAxis(mask, w) {
  let n = 0, sx = 0, sy = 0;
  for (let p = 0; p < mask.length; p++) if (mask[p]) {
    n++;
    sx += p % w;
    sy += Math.floor(p / w);
  }
  if (n < 3) return { angle: 0, elong: 1, n };
  const mx = sx / n, my = sy / n;
  let cxx = 0, cyy = 0, cxy = 0;
  for (let p = 0; p < mask.length; p++) if (mask[p]) {
    const dx = (p % w) - mx, dy = Math.floor(p / w) - my;
    cxx += dx * dx;
    cyy += dy * dy;
    cxy += dx * dy;
  }
  cxx /= n;
  cyy /= n;
  cxy /= n;
  const tr = cxx + cyy, det = cxx * cyy - cxy * cxy;
  const disc = Math.sqrt(Math.max(0, (tr * tr) / 4 - det));
  const l1 = tr / 2 + disc, l2 = Math.max(1e-9, tr / 2 - disc);
  let angle = 0.5 * Math.atan2(2 * cxy, cxx - cyy);
  if (angle < 0) angle += Math.PI;
  return { angle, elong: Math.sqrt(l1 / l2), n };
}

/** Difference of two axis angles (lines, so modulo pi), in degrees, 0 to 90. */
export function axisDeltaDeg(a, b) {
  let d = Math.abs(a - b) % Math.PI;
  if (d > Math.PI / 2) d = Math.PI - d;
  return (d * 180) / Math.PI;
}

/**
 * A threshold between a noise floor and the smallest real difference: the geometric mean of the
 * two, and whether it separates them with a margin (the noise times `margin` below the smallest).
 */
export function calibrate(noise, smallest, margin = 2) {
  const thr = Math.sqrt(Math.max(noise, 0.05) * smallest);
  return { thr, ok: smallest > Math.max(noise, 0.05) * margin && thr > noise && thr < smallest };
}

/** Bounding box { x, y, w, h } of a mask's set pixels, or null when none is set. */
export function maskBox(mask, w) {
  let x0 = Infinity, y0 = Infinity, x1 = -1, y1 = -1;
  for (let p = 0; p < mask.length; p++) if (mask[p]) {
    const x = p % w, y = Math.floor(p / w);
    if (x < x0) x0 = x;
    if (x > x1) x1 = x;
    if (y < y0) y0 = y;
    if (y > y1) y1 = y;
  }
  return x1 < 0 ? null : { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}

/** A copy of a mask with everything outside `box` (grown by `pad` of its size on each side) cleared. */
export function clipMask(mask, w, box, pad = 0.15) {
  const px = Math.round(box.w * pad), py = Math.round(box.h * pad);
  const x0 = box.x - px, x1 = box.x + box.w + px, y0 = box.y - py, y1 = box.y + box.h + py;
  const m = new Uint8Array(mask.length);
  for (let p = 0; p < mask.length; p++) {
    const x = p % w, y = Math.floor(p / w);
    m[p] = mask[p] && x >= x0 && x < x1 && y >= y0 && y < y1 ? 1 : 0;
  }
  return m;
}

/**
 * Percentage of pixels whose RGB difference (sum of the three channels) exceeds `thr`. Unlike the
 * mean, a faint shimmer spread over the whole crop does not add up; a puff of smoke or a flame does.
 */
export function changedPct(a, b, thr = 45) {
  const m = diffMask(a, b, thr);
  let n = 0;
  for (let i = 0; i < m.length; i++) n += m[i];
  return (100 * n) / m.length;
}

/** Mean absolute difference per colour channel over the pixels set in `mask` only (0 when none). */
export function meanAbsDiffIn(a, b, mask) {
  const x = bytes(a), y = bytes(b);
  let s = 0, n = 0;
  for (let p = 0; p < mask.length; p++) if (mask[p]) {
    const i = p * 4;
    s += Math.abs(x[i] - y[i]) + Math.abs(x[i + 1] - y[i + 1]) + Math.abs(x[i + 2] - y[i + 2]);
    n++;
  }
  return n ? s / (n * 3) : 0;
}

/** Percentage of the pixels set in `mask` whose RGB difference (sum of channels) exceeds `thr`. */
export function changedPctIn(a, b, mask, thr = 45) {
  const d = diffMask(a, b, thr);
  let c = 0, n = 0;
  for (let p = 0; p < mask.length; p++) if (mask[p]) {
    n++;
    c += d[p];
  }
  return n ? (100 * c) / n : 0;
}

/**
 * The smoke and fire region of a body mask: its bounding box widened by `pad` of its width on each
 * side and raised by `rise` times its height above it (smoke and flames climb), minus the body.
 */
export function smokeRegion(mask, w, rise = 1, pad = 0.15) {
  const b = maskBox(mask, w);
  const m = new Uint8Array(mask.length);
  if (!b) return m;
  const x0 = b.x - Math.round(b.w * pad), x1 = b.x + b.w + Math.round(b.w * pad), y0 = b.y - Math.round(b.h * rise), y1 = b.y + b.h;
  for (let p = 0; p < mask.length; p++) {
    const x = p % w, y = Math.floor(p / w);
    m[p] = !mask[p] && x >= x0 && x < x1 && y >= y0 && y < y1 ? 1 : 0;
  }
  return m;
}
