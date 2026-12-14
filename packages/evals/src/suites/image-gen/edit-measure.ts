/**
 * What the image-gen suite measures about one state picture (an edit of a base sprite), as a pure function of
 * the result's bytes and the base file's bytes.
 *
 * Two verdicts:
 *   - The product's own acceptance check, `checkStateImage` in `@gen/pipeline/visuals/imageCheck` (stream B,
 *     Milestone 2), when that module is in the tree. It is loaded dynamically so this suite keeps working
 *     without it; `stateCheck` says which verdict scored an item ("product" or "independent").
 *   - The suite's independent checks, always measured:
 *       background  the slicer finds no opaque background and at least `MIN_BORDER_CLEAR` of the border ring is clear;
 *       one figure  the library's slicer finds exactly one sprite, not cut off by the picture's edge;
 *       size        the figure's box is between `MIN_SIZE_RATIO` and `MAX_SIZE_RATIO` times the base's, in each direction
 *                   on average (the square root of the box areas' ratio): not a tiny figure, not one blown up;
 *       shape       the figure's height-to-width ratio is within `MAX_HEIGHT_RATIO` of the base's (either way);
 *       foot        after scaling to the base's height and bottom-aligning (as the atlas draws it), the feet sit
 *                   within `MAX_FOOT_OFFSET` base widths of where the base's feet sit relative to the figure's centre;
 *       same        the 3-bit colour histogram is within `MAX_BASE_HISTOGRAM` (total variation) of the base's;
 *       changed     at least `MIN_CHANGED_SHARE` of the figure differs from the base after aligning both on the foot
 *                   centre: an edit that hands the input back unchanged fails as `unchanged`.
 * An item is `ok` when the product's check passes (if present) or else every independent check holds; an
 * unchanged picture fails either way (the product's check does not look for it).
 *
 * The limb proxy (`solidityRatio`, `limbGain`) is reported, not part of `ok`: it aims at B's failure (an edit of a
 * legless body that grows limbs) and needs more real pictures before it can reject anything.
 */
import { createRequire } from "node:module";
import { blank, blit, components, decode, fit, sliceSheet, trim, type Raster } from "@gen/assets";
import { borderClearShare, colorHistogram, histogramDistance, OPAQUE } from "../../metrics/image";
import { paletteDistance, poolStats, spriteStats } from "./palette";

// Every threshold says what it was set from. "Ranked pictures": the 36 edits of the two ranked 2.6 runs of
// 14 December (all re-measured from their stored PNGs). "Dry stand-in": syntheticEdit on the three bases.
// "Sanity pictures": the hand-made figures of edits.test.ts.

/** Basis: the library's own sheet check (the same ring and bar as a sheet's backgroundClean); the ranked pictures sit at 0.988 to 1. */
export const MIN_BORDER_CLEAR = 0.9;
/** Basis: set before the ranked runs from B's wind-up poses (a crouch or a lean changes proportions by up to about a third); the ranked pictures span 0.80 to 1.54, and the one over 1.5 (a wolf's hurt pose) is the only shape failure. */
export const MAX_HEIGHT_RATIO = 1.5;
/** Basis: a quarter of the base's width is where a figure drawn on the base's foot line visibly slides sideways in the game; the ranked pictures that pass sit at 0.01 to 0.23, the three foot failures at 0.27 to 0.35. */
export const MAX_FOOT_OFFSET = 0.25;
/** Basis: the sanity pictures (a recoloured figure is far above it) and the dry stand-in, whose tint alone gives 0.38 to 0.53; the ranked pictures span 0.11 to 0.36, so no ranked edit fails on it. */
export const MAX_BASE_HISTOGRAM = 0.6;
/** Below this share of differing figure pixels the result is the input handed back. Basis: resampling alone moves about 0.02 to 0.05 on the sanity pictures; the ranked pictures are all above 0.55. */
export const MIN_CHANGED_SHARE = 0.1;
/**
 * The size check: the figure's box over the base's box, as a linear scale (square root of the area ratio).
 * Lower bound, basis: the atlas only ever scales a pose down to the base's height (`fit` never enlarges), so a
 * figure smaller than the base is drawn smaller than the character beside it; a 32x32 picture of a 300 px base is
 * at about 0.1. Upper bound, basis: the ranked pictures sit at 2.7 to 3.5 and the dry stand-in at 2.1 to 2.4
 * (a 1024 picture cannot hold much more than 3.6 times these 240 to 320 px bases), and the dry stand-in on the
 * 120 px sanity figure at about 7; ten leaves room for smaller bases and fires only when a figure would be shrunk
 * more than ten times to sit beside its base.
 */
export const MIN_SIZE_RATIO = 1;
export const MAX_SIZE_RATIO = 10;
/** A pixel of the aligned figures differs when its opacity differs or a colour channel moves by more than this. Basis: the sanity pictures (the dry stand-in's tint of 16 must not count, a recolour must). */
const CHANNEL_STEP = 48;
/** Bottom share of the figure's rows whose opaque pixels make the foot centre. Basis: the sanity pictures' legs (about the lowest 6% of a figure is feet). */
const FOOT_BAND = 0.06;

export type ProductCheck = (pose: Uint8Array, baseFile: Uint8Array) => Promise<{ rejected?: string }>;

const PRODUCT_MODULE = "@gen/pipeline/visuals/imageCheck";

/** True when the product's state-picture check is in this tree (resolved synchronously, for the suite's limits). */
export function productCheckPresent(): boolean {
  try {
    createRequire(import.meta.url).resolve(PRODUCT_MODULE);
    return true;
  } catch {
    return false;
  }
}

let loaded: Promise<ProductCheck | undefined> | undefined;
/** The product's `checkStateImage`, or undefined when the module is not in the tree. */
export function loadProductCheck(): Promise<ProductCheck | undefined> {
  return (loaded ??= (async () => {
    if (!productCheckPresent()) return undefined;
    try {
      const spec = PRODUCT_MODULE;
      const m = (await import(/* @vite-ignore */ spec)) as { checkStateImage?: ProductCheck };
      return typeof m.checkStateImage === "function" ? m.checkStateImage : undefined;
    } catch {
      return undefined;
    }
  })());
}

/** Problem names of the product's rejection reasons (imageCheck.ts). */
const PRODUCT_PROBLEMS: [string, RegExp][] = [
  ["product_empty", /^empty/],
  ["product_background", /background is not transparent/],
  ["product_shape", /^another shape/],
  ["product_body", /^another body/],
  ["product_unreadable", /could not be read/],
];
export const productProblem = (reason: string): string => PRODUCT_PROBLEMS.find(([, re]) => re.test(reason))?.[0] ?? "product_other";

const r4 = (n: number) => Math.round(n * 1e4) / 1e4;
const opaqueAt = (img: Raster, x: number, y: number) => x >= 0 && y >= 0 && x < img.w && y < img.h && img.data[(y * img.w + x) * 4 + 3]! > OPAQUE;

/** Foot centre of a trimmed figure, as an offset from its box's centre in pixels. */
function footOffsetPx(img: Raster): number {
  const band = Math.max(1, Math.round(img.h * FOOT_BAND));
  let s = 0, n = 0;
  for (let y = img.h - band; y < img.h; y++) for (let x = 0; x < img.w; x++) if (opaqueAt(img, x, y)) { s += x; n++; }
  return n ? s / n - img.w / 2 : 0;
}

/**
 * Share of pixels that differ between two figures drawn at the same height, bottom-aligned and aligned on their
 * foot centres: over every pixel opaque in either, the ones whose opacity differs or whose colour moves by more
 * than `CHANNEL_STEP` in any channel.
 */
export function changedShare(pose: Raster, base: Raster): number {
  const pf = pose.w / 2 + footOffsetPx(pose), bf = base.w / 2 + footOffsetPx(base);
  const dx = Math.round(bf - pf); // pose x + dx lands on base x
  const h = Math.max(pose.h, base.h);
  const x0 = Math.min(0, dx), x1 = Math.max(base.w, pose.w + dx);
  let union = 0, diff = 0;
  for (let y = 0; y < h; y++) {
    const yb = y - (h - base.h), yp = y - (h - pose.h);
    for (let x = x0; x < x1; x++) {
      const ob = opaqueAt(base, x, yb), op = opaqueAt(pose, x - dx, yp);
      if (!ob && !op) continue;
      union++;
      if (ob !== op) { diff++; continue; }
      const i = (yb * base.w + x) * 4, j = (yp * pose.w + (x - dx)) * 4;
      for (let c = 0; c < 3; c++) if (Math.abs(base.data[i + c]! - pose.data[j + c]!) > CHANNEL_STEP) { diff++; break; }
    }
  }
  return union ? diff / union : 0;
}

/** Opaque mask of a raster. */
const maskOf = (img: Raster) => {
  const m = new Uint8Array(img.w * img.h);
  for (let i = 0; i < m.length; i++) m[i] = img.data[i * 4 + 3]! > OPAQUE ? 1 : 0;
  return m;
};

/** Square erosion (`erode`) or dilation of a mask with radius r, separable, by window sums. */
function morph(m: Uint8Array, w: number, h: number, r: number, erode: boolean): Uint8Array {
  const pass = (src: Uint8Array, horizontal: boolean) => {
    const out = new Uint8Array(w * h);
    const outer = horizontal ? h : w, inner = horizontal ? w : h;
    const at = (o: number, k: number) => (horizontal ? o * w + k : k * w + o);
    for (let o = 0; o < outer; o++) {
      let sum = 0;
      for (let k = 0; k <= Math.min(r, inner - 1); k++) sum += src[at(o, k)]!;
      for (let k = 0; k < inner; k++) {
        const full = 2 * r + 1;
        out[at(o, k)] = erode ? (sum === full ? 1 : 0) : sum > 0 ? 1 : 0;
        const add = k + r + 1, drop = k - r;
        if (add < inner) sum += src[at(o, add)]!;
        if (drop >= 0) sum -= src[at(o, drop)]!;
      }
    }
    return out;
  };
  return pass(pass(m, true), false);
}

/** Area of the convex hull of the mask's row extremes (monotone chain). */
function hullArea(m: Uint8Array, w: number, h: number): number {
  const pts: [number, number][] = [];
  for (let y = 0; y < h; y++) {
    let first = -1, last = -1;
    for (let x = 0; x < w; x++) if (m[y * w + x]) { if (first < 0) first = x; last = x; }
    if (first >= 0) pts.push([first, y], [last + 1, y], [first, y + 1], [last + 1, y + 1]);
  }
  pts.sort((p, q) => p[0] - q[0] || p[1] - q[1]);
  if (pts.length < 3) return 0;
  const cross = (o: [number, number], p: [number, number], q: [number, number]) => (p[0] - o[0]) * (q[1] - o[1]) - (p[1] - o[1]) * (q[0] - o[0]);
  const half = (list: [number, number][]) => {
    const out: [number, number][] = [];
    for (const p of list) {
      while (out.length >= 2 && cross(out[out.length - 2]!, out[out.length - 1]!, p) <= 0) out.pop();
      out.push(p);
    }
    return out.slice(0, -1);
  };
  const hull = [...half(pts), ...half([...pts].reverse())];
  let s = 0;
  for (let i = 0; i < hull.length; i++) {
    const p = hull[i]!, q = hull[(i + 1) % hull.length]!;
    s += p[0] * q[1] - q[0] * p[1];
  }
  return Math.abs(s) / 2;
}

export interface Outline {
  /** Opaque area over its convex hull's area (1: a convex blob; lower: parts sticking out). */
  solidity: number;
  /** Thin parts: connected pieces an opening of radius 4% of the height removes, of at least 0.3% of the height squared. */
  protrusions: number;
}

/** The limb proxy of one figure (measured at the base's height so both use one scale). */
export function outline(img: Raster): Outline {
  const m = maskOf(img);
  let area = 0;
  for (const v of m) area += v;
  if (!area) return { solidity: 0, protrusions: 0 };
  const r = Math.max(2, Math.round(img.h * 0.04));
  const opened = morph(morph(m, img.w, img.h, r, true), img.w, img.h, r, false);
  const thin = blank(img.w, img.h);
  for (let i = 0; i < m.length; i++) if (m[i] && !opened[i]) thin.data[i * 4 + 3] = 255;
  const min = Math.max(4, img.h * img.h * 0.003);
  const protrusions = components(thin, 16).comps.filter((c) => c.area >= min).length;
  return { solidity: area / Math.max(1, hullArea(m, img.w, img.h)), protrusions };
}

export interface EditMeasured {
  /** The suite's verdict (see the header). */
  ok: boolean;
  /** All independent checks hold. */
  independentOk: boolean;
  /** The product's verdict: undefined when its check is not in the tree. */
  product?: { passed: boolean; rejected?: string };
  problems: string[];
  metrics: Record<string, number>;
  /** Base (left) and result trimmed and scaled to the base's height (right), bottom-aligned. */
  preview: Raster;
}

export async function measureEdit(png: Uint8Array, baseFile: Uint8Array, check?: ProductCheck): Promise<EditMeasured> {
  const raw = await decode(png);
  const base = await decode(baseFile);
  const problems: string[] = [];
  const m: Record<string, number> = {};

  let opaque = 0;
  for (let i = 3; i < raw.data.length; i += 4) if (raw.data[i]! > OPAQUE) opaque++;
  // One figure expected; a grid of eight columns keeps the slicer's fallback (components merged per grid cell)
  // from joining two separate figures into one, while fragments still join their figure or drop as specks.
  const sliced = sliceSheet(raw, { count: 1, cols: 8, rows: 1 });
  m.backgroundClean = r4(borderClearShare(raw));
  const backgroundOk = !sliced.problems.some((p) => p.kind === "background") && m.backgroundClean >= MIN_BORDER_CLEAR;
  m.backgroundOk = backgroundOk ? 1 : 0;
  m.spritesFound = sliced.sprites.length;
  m.sliceOk = sliced.sprites.length === 1 ? 1 : 0;
  m.boundsOk = sliced.sprites.length && !sliced.problems.some((p) => p.kind === "cutoff") ? 1 : 0;
  if (!opaque) problems.push("empty");
  if (!backgroundOk) problems.push("background");
  if (opaque && sliced.sprites.length !== 1) problems.push("figures");
  if (opaque && !m.boundsOk && sliced.sprites.length) problems.push("cutoff");

  // The pose as the atlas draws it (stateImages.ts composeAtlas): trimmed, scaled to the base file's height.
  const pose = opaque ? (await fit(trim(raw, 2), base.h, "h")).img : undefined;
  const b = trim(base, 0, 16);
  let preview: Raster = base;
  if (pose) {
    const p = trim(pose, 0, 16);
    // Size is read on the picture as the model drew it, before the atlas's scaling.
    const fig = trim(raw, 0, 16);
    m.sizeRatio = r4(Math.sqrt((fig.w * fig.h) / (b.w * b.h)));
    if (!(m.sizeRatio >= MIN_SIZE_RATIO && m.sizeRatio <= MAX_SIZE_RATIO)) problems.push("size");
    m.heightRatio = r4(p.h / p.w / (b.h / b.w));
    if (!(m.heightRatio <= MAX_HEIGHT_RATIO && m.heightRatio >= 1 / MAX_HEIGHT_RATIO)) problems.push("shape");
    m.footOffset = r4(Math.abs(footOffsetPx(p) - footOffsetPx(b)) / b.w);
    if (m.footOffset > MAX_FOOT_OFFSET) problems.push("foot");
    m.basePaletteDistance = r4(paletteDistance(poolStats([spriteStats(p)]), poolStats([spriteStats(b)])).distance);
    m.baseHistogramDistance = r4(histogramDistance(colorHistogram(p), colorHistogram(b)));
    if (m.baseHistogramDistance > MAX_BASE_HISTOGRAM) problems.push("other_character");
    m.changedShare = r4(changedShare(p, b));
    if (m.changedShare < MIN_CHANGED_SHARE) problems.push("unchanged");
    const op = outline(p), ob = outline(b);
    m.solidityRatio = r4(ob.solidity ? op.solidity / ob.solidity : 0);
    m.limbGain = op.protrusions - ob.protrusions;
    const gap = 12;
    preview = blank(base.w + gap + pose.w, Math.max(base.h, pose.h));
    blit(preview, base, 0, preview.h - base.h);
    blit(preview, pose, base.w + gap, preview.h - pose.h);
  }
  const independentOk = problems.length === 0;

  let product: EditMeasured["product"];
  if (check) {
    const v = await check(png, baseFile).catch((e: unknown) => ({ rejected: `could not be read: ${String((e as Error)?.message ?? e).slice(0, 120)}` }));
    product = { passed: !v.rejected, ...(v.rejected ? { rejected: v.rejected } : {}) };
    m.stateCheckPassed = product.passed ? 1 : 0;
    if (v.rejected) problems.push(productProblem(v.rejected));
  }
  const ok = (product ? product.passed : independentOk) && !problems.includes("unchanged");
  return { ok, independentOk, ...(product ? { product } : {}), problems, metrics: m, preview };
}
