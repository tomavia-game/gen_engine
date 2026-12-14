/**
 * Everything the image-gen suite measures about one image, as a pure function of its bytes and the
 * brief's job: the library's own processing (`processJobImage`: slicing, bounds, background, seams,
 * frame checks), then complexity at game scale, consistency across the frames of one subject, and
 * distance to the library's palette for that kind.
 */
import {
  alphaBox, blank, blit, checkSeams, crop, decode, encodeWebp, fit, processJobImage, sliceSheet,
  toSharp, type Job, type Processed, type Raster, type SlicedSprite,
} from "@gen/assets";
import type { AnimName, Asset } from "@gen/spec";
import { borderClearShare, clearShare, colorHistogram, complexity, histogramDistance, meanPairwise, relativeSpread } from "../../metrics/image";
import type { Brief } from "./briefs";
import { gameScale, libraryPalette, paletteDistance, poolStats, spriteStats } from "./palette";

/** Problem classes, from the strings `processJobImage` reports (`describeProblems` and the per-type checks). */
const PROBLEMS: [string, RegExp][] = [
  ["count", /^count /],
  ["rows", /^rows /],
  ["cutoff", /^cutoff/],
  ["touching", /^touching/],
  ["background", /opaque background/],
  ["sky", /sky not transparent/],
  ["transparent_texture", /texture has transparent/],
  ["view_cell", /not in its cell/],
  ["frame_heights", /heights/],
  ["seam", /^seams? /],
  ["bottom", /bottom not filled/],
  ["side_edges", /side edges/],
  ["misaligned", /misaligned/],
  ["empty", /^empty|found \d+ views/],
  ["processing", /processing error/],
];

export const problemName = (p: string): string => PROBLEMS.find(([, re]) => re.test(p))?.[0] ?? "other";

const CLASS: Record<string, "slice" | "bounds" | "background" | "seam" | "frames"> = {
  count: "slice", view_cell: "slice", misaligned: "slice", empty: "slice", processing: "slice",
  cutoff: "bounds", touching: "bounds", bottom: "bounds", side_edges: "bounds",
  background: "background", sky: "background", transparent_texture: "background",
  seam: "seam",
  frame_heights: "frames",
};

const GRID = new Set<Job["type"]>(["sheet", "poses", "states", "dirs"]);

/** How the library slices this job: sprite count and grid. */
export function gridOf(job: Job): { count: number; cols: number; rows: number } | undefined {
  switch (job.type) {
    case "sheet": return { count: job.entries.length, cols: job.cols, rows: job.rows };
    case "poses": return { count: job.anims!.length, cols: job.cols, rows: job.rows };
    case "states": return { count: job.entries.length * 2, cols: job.entries.length, rows: 2 };
    case "dirs": return { count: 6, cols: 3, rows: 2 };
    default: return undefined;
  }
}

/** Distinct frames of the processed outputs, cut from their atlases. Aliases (idle repeating dir[0]) count once. */
export async function framesOf(outputs: Processed["outputs"]): Promise<{ asset: Asset; img: Raster }[]> {
  const out: { asset: Asset; img: Raster }[] = [];
  for (const o of outputs) {
    const atlas = await decode(o.file);
    const seen = new Set<string>();
    for (const anim of Object.keys(o.asset.frames) as AnimName[])
      for (const f of o.asset.frames[anim] ?? []) {
        const key = `${f.x},${f.y},${f.w},${f.h}`;
        if (seen.has(key)) continue;
        seen.add(key);
        out.push({ asset: o.asset, img: crop(atlas, { x: f.x, y: f.y, w: f.w, h: f.h }) });
      }
  }
  return out;
}

export interface Consistency {
  heightSpread: number;
  framePaletteDistance: number;
  footSpread: number;
  frameConsistency: number;
}

/**
 * Consistency of the frames of one subject (a pose sheet, a direction sheet), measured on the sliced
 * sprites in sheet coordinates: the relative spread of their drawn heights, the mean distance between
 * their colour histograms (3 bits per channel), and the foot line (each sprite's lowest opaque row)
 * spread within a sheet row relative to the median height. `skip` leaves out frames whose feet leave
 * the ground on purpose (a jump) from the foot line. `frameConsistency` is 1 minus the mean of the three.
 */
export function consistency(sprites: SlicedSprite[], cols: number, skip: (i: number) => boolean = () => false): Consistency {
  const boxes = sprites.map((s) => {
    const b = alphaBox(s.img, 16) ?? { x: 0, y: 0, w: s.img.w, h: s.img.h };
    return { h: b.h, bottom: s.box.y + b.y + b.h };
  });
  const heights = boxes.map((b) => b.h);
  const heightSpread = relativeSpread(heights);
  const hists = sprites.map((s) => colorHistogram(s.img));
  const framePaletteDistance = meanPairwise(hists, histogramDistance);
  const median = [...heights].sort((a, b) => a - b)[Math.floor(heights.length / 2)] ?? 1;
  let foot = 0;
  for (let r = 0; r * cols < boxes.length; r++) {
    const row = boxes.map((b, i) => ({ b, i })).filter(({ i }) => Math.floor(i / cols) === r && !skip(i)).map(({ b }) => b.bottom);
    if (row.length > 1) foot = Math.max(foot, Math.max(...row) - Math.min(...row));
  }
  const footSpread = median ? foot / median : 0;
  const frameConsistency = 1 - (Math.min(1, heightSpread) + framePaletteDistance + Math.min(1, footSpread)) / 3;
  return { heightSpread, framePaletteDistance, footSpread, frameConsistency };
}

export interface Measured {
  checksPassed: boolean;
  usable: number;
  hard: string[];
  soft: string[];
  metrics: Record<string, number>;
  tallies: Record<string, Record<string, number>>;
  outputs: Processed["outputs"];
  /** A small picture of the processed result (or of the raw image when processing produced nothing). */
  preview: Raster;
}

const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
const r4 = (n: number) => Math.round(n * 1e4) / 1e4;

export async function measureImage(png: Uint8Array, job: Job, brief: Brief): Promise<Measured> {
  const raw = await decode(png);
  let processed: Processed;
  try {
    processed = await processJobImage(png, job, 0);
  } catch (e) {
    processed = { outputs: [], hard: [`processing error: ${(e as Error).message}`], soft: [] };
  }
  const { outputs, hard, soft } = processed;
  const names = hard.map(problemName);
  const has = (cls: string) => names.some((n) => CLASS[n] === cls);
  const m: Record<string, number> = {};

  const grid = gridOf(job);
  const sliced = grid ? sliceSheet(raw, grid) : undefined;
  const frames = await framesOf(outputs);
  const checksPassed = !hard.length && outputs.length > 0;
  const usable = checksPassed ? frames.length : 0;

  m.checksPassed = checksPassed ? 1 : 0;
  m.spritesFound = sliced ? sliced.sprites.length : outputs.length;
  m.sliceOk = (sliced ? sliced.sprites.length === grid!.count : outputs.length === 1) && !has("slice") ? 1 : 0;
  m.boundsOk = outputs.length && !has("bounds") ? 1 : 0;
  m.backgroundOk = !has("background") ? 1 : 0;
  if (GRID.has(job.type)) m.backgroundClean = r4(borderClearShare(raw));
  else if (job.type === "backdrop") m.backgroundClean = r4(clearShare(raw, { x: 0, y: 0, w: raw.w, h: Math.round(raw.h * 0.25) }));
  m.frames = frames.length;
  m.framesOk = frames.length === brief.expected && !has("frames") ? 1 : 0;
  if ((job.type === "texture" || job.type === "backdrop") && frames[0]) {
    const s = checkSeams(frames[0].img, job.type === "texture" ? "xy" : "x");
    m.seam = r4(Math.max(s.x, s.y ?? 0));
    m.seamOk = has("seam") ? 0 : 1;
  }
  m.usablePerImage = usable;

  if (frames.length) {
    const scaled = await Promise.all(frames.map((f) => gameScale(f.img, brief.kind)));
    const cx = scaled.map(complexity);
    m.edgeDensity = r4(mean(cx.map((c) => c.edgeDensity)));
    m.colors = r4(mean(cx.map((c) => c.colors)));
    m.entropy = r4(mean(cx.map((c) => c.entropy)));
    m.complexity = r4(mean(cx.map((c) => c.complexity)));
    const ref = libraryPalette().kinds[brief.kind];
    if (ref) {
      const pd = paletteDistance(poolStats(scaled.map(spriteStats)), ref);
      m.paletteDistance = r4(pd.distance);
    }
  }

  if ((job.type === "poses" || job.type === "dirs") && sliced && sliced.sprites.length === grid!.count) {
    // A direction sheet's sixth cell is the top-down plan, a different view by design.
    const sprites = job.type === "dirs" ? sliced.sprites.slice(0, 5) : sliced.sprites;
    const c = consistency(sprites, grid!.cols, (i) => job.anims?.[i] === "jump");
    m.heightSpread = r4(c.heightSpread);
    m.framePaletteDistance = r4(c.framePaletteDistance);
    m.footSpread = r4(c.footSpread);
    m.frameConsistency = r4(c.frameConsistency);
  }

  const tally: Record<string, number> = {};
  for (const n of [...names, ...soft.map(problemName)]) tally[n] = (tally[n] ?? 0) + 1;
  return { checksPassed, usable, hard, soft, metrics: m, tallies: Object.keys(tally).length ? { problems: tally } : {}, outputs, preview: await previewOf(job, frames.map((f) => f.img), outputs.length, raw) };
}

/** The sample picture: the processed frames of a sheet in the sheet's grid, a texture tiled two by two (so a seam shows), a backdrop as is. */
async function previewOf(job: Job, frames: Raster[], outputs: number, raw: Raster): Promise<Raster> {
  if (!outputs) return raw;
  if (job.type === "texture" && frames[0]) {
    const t = frames[0];
    const out = blank(t.w * 2, t.h * 2);
    for (const [x, y] of [[0, 0], [t.w, 0], [0, t.h], [t.w, t.h]] as const) blit(out, t, x, y);
    return out;
  }
  if (GRID.has(job.type) && frames.length) {
    const cw = Math.max(...frames.map((f) => f.w)) + 8, ch = Math.max(...frames.map((f) => f.h)) + 8;
    const cols = job.type === "states" ? job.entries.length : job.cols;
    const out = blank(cw * cols, ch * Math.ceil(frames.length / cols));
    frames.forEach((f, i) => blit(out, f, (i % cols) * cw + Math.round((cw - f.w) / 2), Math.floor(i / cols) * ch + (ch - 4 - f.h)));
    return out;
  }
  // A backdrop (one frame), or anything else: the frames in one row on a common baseline.
  const w = frames.reduce((s, f) => s + f.w + 6, -6), h = Math.max(...frames.map((f) => f.h));
  const out = blank(Math.max(1, w), Math.max(1, h));
  let x = 0;
  for (const f of frames) { blit(out, f, x, h - f.h); x += f.w + 6; }
  return out;
}

/** Encodes the preview as a WebP of at most 512 px on its longest side, lowering quality until it is under `maxBytes`. */
export async function sampleWebp(img: Raster, maxBytes = 45_000): Promise<Uint8Array> {
  const { img: small } = await fit(img, 512, "max");
  let bytes = await encodeWebp(small, 70);
  for (const q of [55, 40]) {
    if (bytes.length <= maxBytes) break;
    bytes = await encodeWebp(small, q);
  }
  // A noisy, half-transparent background (some models return one) does not compress: show it on paper
  // instead. The haze stays visible as a tint, which is what a judge should see.
  for (const q of [70, 50]) {
    if (bytes.length <= maxBytes) break;
    bytes = new Uint8Array(await toSharp(small).flatten({ background: "#f6f1e7" }).webp({ quality: q, effort: 6 }).toBuffer());
  }
  return bytes;
}
