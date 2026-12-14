/**
 * Closeness to the library's palette. The reference for each asset kind is computed once, offline, by
 * `scripts/library-palette.ts` from a fixed sample of the library's own files and committed as
 * `library-palette.json`, so a run never reads the library and the reference only changes on purpose.
 * The script and the suite use the same functions below on sprites at the same game scale.
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { MAX_SIZE, measureColors, type Raster } from "@gen/assets";
import type { AssetKind } from "@gen/spec";
import { colorSetDistance, histogramDistance, hsvHistogram, mixHistograms, scaleTo } from "../../metrics/image";

export interface SpriteStats {
  hsv: Float64Array;
  /** `measureColors(...).colors`: up to five representative colours, most common first. */
  colors: string[];
}

export interface PaletteRef {
  /** Library assets the reference was computed from. */
  n: number;
  hsv: number[];
  colors: string[];
}

export interface PaletteFile {
  version: 1;
  about: string;
  kinds: Partial<Record<AssetKind, PaletteRef>>;
}

/** Game scale: the longest side the library stores for that kind (characters by height, as `processRaster` fits them). */
export const gameScale = (img: Raster, kind: AssetKind) => scaleTo(img, MAX_SIZE[kind], kind === "character" ? "h" : "max");

export function spriteStats(img: Raster): SpriteStats {
  return { hsv: hsvHistogram(img), colors: measureColors(img).colors };
}

const hex = (r: number, g: number, b: number) => "#" + [r, g, b].map((v) => Math.round(v).toString(16).padStart(2, "0")).join("");

/**
 * Pools colour lists into at most `k` colours: group by 4 bits per channel, keep the most frequent
 * groups (ties by key, so the order is fixed) and give each its members' mean.
 */
export function reduceColors(lists: string[][], k = 24): string[] {
  const groups = new Map<number, { n: number; r: number; g: number; b: number }>();
  for (const list of lists)
    for (const c of list) {
      const r = parseInt(c.slice(1, 3), 16), g = parseInt(c.slice(3, 5), 16), b = parseInt(c.slice(5, 7), 16);
      const key = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4);
      const cur = groups.get(key);
      if (cur) { cur.n++; cur.r += r; cur.g += g; cur.b += b; } else groups.set(key, { n: 1, r, g, b });
    }
  return [...groups.entries()]
    .sort((a, b) => b[1].n - a[1].n || a[0] - b[0])
    .slice(0, k)
    .map(([, v]) => hex(v.r / v.n, v.g / v.n, v.b / v.n));
}

/** Pools per-sprite stats (each sprite counts once) into one reference. */
export function poolStats(stats: SpriteStats[]): PaletteRef {
  const hsv = mixHistograms(stats.map((s) => s.hsv));
  return { n: stats.length, hsv: [...hsv].map((v) => Math.round(v * 1e5) / 1e5), colors: reduceColors(stats.map((s) => s.colors)) };
}

/**
 * Distance of an output from the library reference, 0..1, lower is closer: the mean of the total
 * variation distance between the hue/saturation/value histograms and the distance of the output's
 * representative colours from the library's (`colorSetDistance`).
 */
export function paletteDistance(out: PaletteRef, ref: PaletteRef): { distance: number; hsv: number; colors: number } {
  const hsv = histogramDistance(out.hsv, ref.hsv);
  const colors = colorSetDistance(out.colors, ref.colors);
  return { distance: (hsv + colors) / 2, hsv, colors };
}

export const PALETTE_FILE = fileURLToPath(new URL("./library-palette.json", import.meta.url));

let cached: PaletteFile | undefined;
export function libraryPalette(): PaletteFile {
  return (cached ??= JSON.parse(readFileSync(PALETTE_FILE, "utf8")) as PaletteFile);
}
