/**
 * Resolving slot keys to images for the HUD. Pure functions; the components
 * in SlotImage.tsx turn the result into CSS backgrounds so sprites that live
 * in sheets can be cropped without canvas work.
 */
import type { Asset, ResolvedAssets } from "@gen/spec";

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface SlotImg {
  url: string;
  /** Pixel size of the whole file, when known. */
  w: number;
  h: number;
  /** The sprite's frame inside the file (the first idle frame), when known. */
  frame: Rect | null;
  hue?: number;
  tint?: string;
  /** Which way the sprite faces in the file. */
  facing?: "right" | "front" | "none";
}

function join(base: string, file: string): string {
  if (/^(https?:|data:|blob:|\/)/.test(file)) return file;
  if (!base) return file;
  return base.replace(/\/+$/, "") + "/" + file.replace(/^\/+/, "");
}

export function resolveSlot(assets: ResolvedAssets | null | undefined, key: string): SlotImg | null {
  if (!assets?.slots) return null;
  const slot = assets.slots[key];
  if (!slot) return null;
  const asset: Asset | undefined = assets.assets?.[slot.asset];
  const url = slot.url ?? (asset ? join(assets.base, asset.file) : null);
  if (!url) return null;
  const frame = asset?.frames?.idle?.[0] ?? (asset ? { x: 0, y: 0, w: asset.w, h: asset.h } : null);
  return {
    url,
    w: asset?.w ?? 0,
    h: asset?.h ?? 0,
    frame: frame ? { x: frame.x, y: frame.y, w: frame.w, h: frame.h } : null,
    hue: slot.hue,
    tint: slot.tint,
    facing: asset?.facing,
  };
}

/** Resolve an asset id directly (spec.look.titleCard). */
export function resolveAssetId(assets: ResolvedAssets | null | undefined, id: string | undefined): SlotImg | null {
  if (!assets || !id) return null;
  const asset = assets.assets?.[id];
  if (!asset) return null;
  return { url: join(assets.base, asset.file), w: asset.w, h: asset.h, frame: null };
}

/**
 * The upper part of a character sprite, as a square, for dialogue portraits
 * when no painted portrait exists. Heads sit in roughly the top half of the
 * library's upright, feet-pivoted character art.
 */
export function portraitCrop(frame: Rect, facing: SlotImg["facing"] = "none"): Rect {
  const side = Math.max(1, Math.min(frame.w, frame.h * 0.6));
  // A side-facing character's face sits ahead of the body's centre line.
  const centre = facing === "right" ? 0.56 : 0.5;
  const x = Math.max(frame.x, Math.min(frame.x + frame.w - side, frame.x + frame.w * centre - side / 2));
  return { x, y: frame.y + frame.h * 0.02, w: side, h: side };
}

export interface CropCss {
  backgroundImage: string;
  backgroundSize: string;
  backgroundPosition: string;
}

export function cssUrl(url: string): string {
  return `url("${url.replace(/["\\\n]/g, (c) => encodeURIComponent(c))}")`;
}

/**
 * Background properties that show `rect` of an image of size (w, h) filling
 * an element with the same aspect ratio as `rect`. Falls back to `contain`
 * when the image size is unknown.
 */
export function cropCss(img: SlotImg, rect: Rect | null): CropCss {
  const bg = cssUrl(img.url);
  if (!rect || !img.w || !img.h || rect.w <= 0 || rect.h <= 0) {
    return { backgroundImage: bg, backgroundSize: "contain", backgroundPosition: "center" };
  }
  const sx = (img.w / rect.w) * 100;
  const sy = (img.h / rect.h) * 100;
  const px = img.w - rect.w === 0 ? 0 : (rect.x / (img.w - rect.w)) * 100;
  const py = img.h - rect.h === 0 ? 0 : (rect.y / (img.h - rect.h)) * 100;
  return {
    backgroundImage: bg,
    backgroundSize: `${round(sx)}% ${round(sy)}%`,
    backgroundPosition: `${round(px)}% ${round(py)}%`,
  };
}

const round = (n: number) => Math.round(n * 1000) / 1000;
