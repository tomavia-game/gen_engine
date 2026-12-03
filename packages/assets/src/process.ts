/**
 * Turning one cut-out sprite into a library file plus its manifest entry.
 * The game pipeline calls `processSprite` for per-game generated sprites, so
 * it takes plain bytes and plain metadata and has no file-system side effects.
 */
import type { Asset, AssetKind, Frame } from "@gen/spec";
import { measureColors } from "./color";
import { type Raster, decode, encodeWebp, fit, trim } from "./raster";

export type PivotMode = "bottom" | "center" | "top" | "grip";

export interface SpriteMeta {
  kind: AssetKind;
  id: string;
  name: string;
  tags: string[];
  desc?: string;
  biomes?: string[];
  roles?: string[];
  tiles?: number;
  facing?: Asset["facing"];
  light?: Asset["light"];
  solid?: Asset["solid"];
  source?: Asset["source"];
  /** Library-relative output path; defaults to `<kind>/<id>.webp`. */
  file?: string;
  /** Largest output side in pixels (height for characters); defaults by kind. */
  maxSize?: number;
  pivot?: PivotMode;
  /** WebP quality, default 84. */
  quality?: number;
}

/** Default largest side per kind, from the library brief. */
export const MAX_SIZE: Record<AssetKind, number> = {
  character: 320,
  enemy: 320,
  boss: 640,
  prop: 512,
  item: 192,
  weapon: 384,
  projectile: 160,
  effect: 288,
  texture: 512,
  cap: 1024,
  backdrop: 1536,
  portrait: 512,
  titlecard: 1536,
  ui: 256,
  // Open world (A1, docs/OPENWORLD-ASSETS.md): one cell of a directional vehicle sheet.
  vehicle: 384,
  // Animals (A2, docs/FLESHOUT.md): one side view per file, shown whole as an upright card.
  creature: 384,
};

const DEFAULT_TILES: Partial<Record<AssetKind, number>> = { character: 1.5, enemy: 1.2, boss: 3.5, prop: 1.5, item: 0.6, weapon: 1, projectile: 0.4, effect: 1 };

export function defaultPivot(kind: AssetKind, roles: string[] = []): PivotMode {
  if (roles.includes("hanging")) return "top";
  if (kind === "weapon") return "grip";
  if (["item", "projectile", "effect", "ui", "portrait", "titlecard"].includes(kind)) return "center";
  return "bottom";
}

/** Pivot in pixels for a trimmed sprite. */
export function pivotOf(img: Raster, mode: PivotMode, roles: string[] = []): { px: number; py: number } {
  switch (mode) {
    case "center": return { px: Math.round(img.w / 2), py: Math.round(img.h / 2) };
    case "top": return { px: Math.round(img.w / 2), py: 0 };
    // Held weapons: vertical ones are gripped near the bottom; horizontal (guns) near the rear lower third.
    case "grip": return roles.includes("horizontal") ? { px: Math.round(img.w * 0.28), py: Math.round(img.h * 0.62) } : { px: Math.round(img.w / 2), py: Math.round(img.h * 0.88) };
    default: return { px: Math.round(img.w / 2), py: img.h };
  }
}

/** Column centroid of the lowest opaque rows: where the feet are, not where a sword reaches. */
export function footCenter(img: Raster, band = 0.14): number {
  const y0 = Math.floor(img.h * (1 - band));
  let s = 0, n = 0;
  for (let y = y0; y < img.h; y++)
    for (let x = 0; x < img.w; x++) {
      const a = img.data[(y * img.w + x) * 4 + 3];
      if (a > 64) { s += x * a; n += a; }
    }
  return n ? s / n : img.w / 2;
}

export function frameOf(img: Raster, pivot: { px: number; py: number }, x = 0, y = 0): Frame {
  return { x, y, w: img.w, h: img.h, px: pivot.px, py: pivot.py };
}

export function assetFrom(meta: SpriteMeta, img: Raster, frames: Asset["frames"], extra: Partial<Asset> = {}): Asset {
  const c = measureColors(img);
  return {
    id: meta.id,
    kind: meta.kind,
    name: meta.name,
    tags: meta.tags,
    desc: meta.desc ?? meta.name,
    biomes: meta.biomes ?? [],
    file: meta.file ?? `${meta.kind}/${meta.id}.webp`,
    w: img.w,
    h: img.h,
    frames,
    tiles: meta.tiles ?? DEFAULT_TILES[meta.kind] ?? 1,
    facing: meta.facing ?? "none",
    hue: c.hue,
    hueShare: c.hueShare,
    colors: c.colors,
    ...(meta.light ? { light: meta.light } : {}),
    ...(meta.solid ? { solid: meta.solid } : {}),
    roles: meta.roles ?? [],
    source: meta.source ?? { model: "external", sheet: "", batch: "" },
    ...extra,
  };
}

/** Trim, pivot, downscale and encode one sprite. Accepts PNG or any format sharp reads. */
export async function processSprite(png: Uint8Array, meta: SpriteMeta): Promise<{ file: Uint8Array; asset: Asset }> {
  return processRaster(await decode(png), meta);
}

export async function processRaster(src: Raster, meta: SpriteMeta): Promise<{ file: Uint8Array; asset: Asset; img: Raster }> {
  const trimmed = trim(src, 2);
  const max = meta.maxSize ?? MAX_SIZE[meta.kind];
  const { img } = await fit(trimmed, max, meta.kind === "character" ? "h" : "max");
  const pivot = pivotOf(img, meta.pivot ?? defaultPivot(meta.kind, meta.roles), meta.roles);
  const asset = assetFrom(meta, img, { idle: [frameOf(img, pivot)] });
  return { file: await encodeWebp(img, meta.quality), asset, img };
}
