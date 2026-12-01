/**
 * Packing the poses of one animated sprite into a single atlas image.
 *
 * All poses get the same scale (taken from the reference pose, normally
 * idle), so a character does not grow when it jumps. Every frame's pivot is
 * the centre of its feet at the bottom of the frame, which puts all poses on
 * one baseline when drawn at the entity's position.
 */
import type { AnimName, Asset, Frame } from "@gen/spec";
import { footCenter } from "./process";
import { type Raster, blank, blit, resize, trim } from "./raster";

export interface PoseInput {
  anim: AnimName;
  img: Raster;
}

export interface AtlasOptions {
  /** Height of the reference pose after scaling. */
  height: number;
  /** Index of the reference pose. */
  ref?: number;
  /** Pivot: feet (bottom, foot centroid) or centre (projectiles, flying effects). */
  pivot?: "feet" | "center" | "bottom";
  maxWidth?: number;
  pad?: number;
}

export async function packAtlas(poses: PoseInput[], opts: AtlasOptions): Promise<{ img: Raster; frames: Asset["frames"]; scale: number }> {
  const pad = opts.pad ?? 2;
  const trimmed = poses.map((p) => ({ anim: p.anim, img: trim(p.img, 1) }));
  const ref = trimmed[opts.ref ?? 0].img;
  const scale = Math.min(1, opts.height / ref.h);
  const scaled = await Promise.all(trimmed.map(async (p) => ({ anim: p.anim, img: await resize(p.img, Math.max(1, p.img.w * scale), Math.max(1, p.img.h * scale)) })));
  const maxW = opts.maxWidth ?? 2048;
  // Shelf packing in pose order, keeping each shelf bottom-aligned.
  const placed: { x: number; y: number; img: Raster; anim: AnimName }[] = [];
  let x = 0, y = 0, shelfH = 0, width = 0;
  const shelves: { start: number; h: number; y: number }[] = [];
  let shelfStart = 0;
  for (const p of scaled) {
    if (x > 0 && x + p.img.w > maxW) {
      shelves.push({ start: shelfStart, h: shelfH, y });
      y += shelfH + pad;
      x = 0;
      shelfH = 0;
      shelfStart = placed.length;
    }
    placed.push({ x, y, img: p.img, anim: p.anim });
    x += p.img.w + pad;
    width = Math.max(width, x - pad);
    shelfH = Math.max(shelfH, p.img.h);
  }
  shelves.push({ start: shelfStart, h: shelfH, y });
  // Bottom-align within each shelf so the atlas reads naturally when previewed.
  shelves.forEach((s, i) => {
    const end = shelves[i + 1]?.start ?? placed.length;
    for (let k = s.start; k < end; k++) placed[k].y = s.y + s.h - placed[k].img.h;
  });
  const height = y + shelfH;
  const atlas = blank(width, height);
  const frames: Asset["frames"] = {};
  for (const p of placed) {
    blit(atlas, p.img, p.x, p.y);
    const mode = opts.pivot ?? "feet";
    const px = mode === "feet" ? Math.round(footCenter(p.img)) : Math.round(p.img.w / 2);
    const py = mode === "center" ? Math.round(p.img.h / 2) : p.img.h;
    const f: Frame = { x: p.x, y: p.y, w: p.img.w, h: p.img.h, px, py };
    (frames[p.anim] ??= []).push(f);
  }
  return { img: atlas, frames, scale };
}
