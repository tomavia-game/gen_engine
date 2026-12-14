/**
 * Derived stand-ins (docs/feedback/streams/b-visuals.md, Design 3 and Decision 1): when a
 * bundle has no art for a vehicle's wreck, the renderer bakes one from the vehicle's own
 * sheet, so every game, including the ones published before state art existed, shows a
 * burnt hulk in the vehicle's own heading instead of swapping to a single-view picture.
 *
 * Three parts, shared by every renderer:
 * - `charPixels`: the pure pixel pass on RGBA bytes (no DOM; tested in Node);
 * - `charCanvas` / `CharCache`: the bake of a whole image (a sheet: every directional frame
 *   and the `top` frame at once, so frame rectangles stay valid) on a canvas, cached by
 *   asset (and optionally frame) so it runs once per look;
 * - `WRECK_CRUMPLE` and `crumpleOf`: draw-time squash, lean and sink, so the hulk sits lower.
 */
import { hash2 } from "./hash";

/** Draw-time crumple of a derived wreck: height factor, lean (card shear per unit height) and sink in tiles. */
export const WRECK_CRUMPLE = { squash: 0.88, lean: 0.05, sink: 0.04 } as const;

/** Look of the char pass; the defaults are the stand-in's look. */
export interface CharOptions {
  /** Seed for the rust and soot pattern (a hash of the asset id keeps each look stable). */
  seed?: number;
  /** Pixel size of a fleck cell; larger for big sheets so flecks keep their size on screen. */
  cell?: number;
}

const SOOT = [24, 21, 20] as const;
const RUST = [112, 58, 30] as const;

/**
 * Char an RGBA image in place: desaturate, darken toward soot in blotches, warm rust flecks
 * from a position hash, the brightest glassy regions (windows, chrome, highlights) burnt out
 * to black. Alpha is kept exactly, so the silhouette and every frame's pivot stay where they were.
 */
export function charPixels(d: Uint8ClampedArray, w: number, h: number, o: CharOptions = {}): Uint8ClampedArray {
  const seed = o.seed ?? 0;
  const cell = Math.max(1, Math.round(o.cell ?? 3));
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      if (d[i + 3]! < 3) continue;
      const r = d[i]! / 255, g = d[i + 1]! / 255, b = d[i + 2]! / 255;
      const max = Math.max(r, g, b), min = Math.min(r, g, b);
      const sat = max > 0 ? (max - min) / max : 0;
      const lum = 0.299 * r + 0.587 * g + 0.114 * b;
      // Large soot blotches (a coarse cell) and fine grain.
      const cx = Math.floor(x / (cell * 6)), cy = Math.floor(y / (cell * 6));
      const blotch = (hash2(cx, cy, seed) & 1023) / 1023;
      const grain = (hash2(x, y, seed + 1) & 255) / 255;
      let k = 0.3 + 0.16 * blotch + 0.05 * grain;
      let nr: number, ng: number, nb: number;
      const glass = lum > 0.7 && (sat < 0.22 || b >= r);
      if (glass) {
        // Burnt out: an empty dark frame where the glass was.
        nr = SOOT[0] * 0.7;
        ng = SOOT[1] * 0.7;
        nb = SOOT[2] * 0.7;
      } else {
        const v = Math.min(1, lum * k + 0.035) * 255;
        nr = v * 1.06;
        ng = v * 0.97;
        nb = v * 0.9;
        // Rust: fleck cells where the paint burnt through to metal.
        const f = (hash2(Math.floor(x / cell), Math.floor(y / cell), seed + 2) & 1023) / 1023;
        if (f > 0.86) {
          const t = Math.min(1, (f - 0.86) * 6) * (0.55 + 0.45 * lum);
          nr += (RUST[0] - nr) * t;
          ng += (RUST[1] - ng) * t;
          nb += (RUST[2] - nb) * t;
        } else if (blotch > 0.7) {
          // Thick soot over the hottest patches.
          k = (blotch - 0.7) * 1.6;
          nr += (SOOT[0] - nr) * k;
          ng += (SOOT[1] - ng) * k;
          nb += (SOOT[2] - nb) * k;
        }
      }
      d[i] = nr;
      d[i + 1] = ng;
      d[i + 2] = nb;
    }
  }
  return d;
}

type ImageLike = CanvasImageSource & { width: number; height: number };

/** A frame rectangle in source pixels. */
export interface CharRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Bake a charred copy of an image (or of one rectangle of it) on a new canvas. Browser only. */
export function charCanvas(img: ImageLike, o: CharOptions = {}, rect?: CharRect): HTMLCanvasElement {
  const r = rect ?? { x: 0, y: 0, w: img.width, h: img.height };
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(r.w));
  c.height = Math.max(1, Math.round(r.h));
  const g = c.getContext("2d", { willReadFrequently: true })!;
  g.drawImage(img, r.x, r.y, r.w, r.h, 0, 0, c.width, c.height);
  const data = g.getImageData(0, 0, c.width, c.height);
  charPixels(data.data, c.width, c.height, { cell: Math.max(2, Math.round(c.width / 500)), ...o });
  g.putImageData(data, 0, 0);
  return c;
}

/** The cache key of a charred bake: the asset, and the frame when only one frame is baked. */
export function charKey(assetId: string, frame?: CharRect | string): string {
  if (frame === undefined) return `char|${assetId}`;
  return typeof frame === "string" ? `char|${assetId}|${frame}` : `char|${assetId}|${frame.x},${frame.y},${frame.w},${frame.h}`;
}

/**
 * Charred bakes cached by asset and frame. Each renderer owns one and wraps the canvases in its
 * own texture type (three, Pixi); `clear` drops them on teardown. A bake that throws (a tainted
 * canvas, no DOM) is remembered as failed so it is not retried every frame.
 */
export class CharCache<T = HTMLCanvasElement> {
  private map = new Map<string, T | null>();

  constructor(private wrap: (c: HTMLCanvasElement) => T = (c) => c as unknown as T, private drop: (t: T) => void = () => undefined) {}

  /** The charred version of `img` (or of `frame` within it), baked on first need; null when it cannot be baked. */
  get(assetId: string, img: ImageLike, frame?: CharRect, o: CharOptions = {}): T | null {
    const k = charKey(assetId, frame);
    if (this.map.has(k)) return this.map.get(k)!;
    let out: T | null = null;
    try {
      if (typeof document !== "undefined") out = this.wrap(charCanvas(img, { seed: seedOf(assetId), ...o }, frame));
    } catch {
      out = null;
    }
    this.map.set(k, out);
    return out;
  }

  has(assetId: string, frame?: CharRect): boolean {
    return this.map.has(charKey(assetId, frame));
  }

  get size(): number {
    return this.map.size;
  }

  clear(): void {
    for (const t of this.map.values()) if (t) this.drop(t);
    this.map.clear();
  }
}

/** A stable pattern seed per asset. */
export function seedOf(id: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 0x01000193);
  return h >>> 0;
}

/** Crumple of one hulk: the shared squash and sink, the lean's side from the entity id so hulks differ. */
export function crumpleOf(id: number): { squash: number; lean: number; sink: number } {
  return { squash: WRECK_CRUMPLE.squash, lean: id % 2 ? WRECK_CRUMPLE.lean : -WRECK_CRUMPLE.lean, sink: WRECK_CRUMPLE.sink };
}
