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
 *   asset (and optionally frame) so it runs once per look. The renderers ask for it ahead
 *   (`want`, when a vehicle starts smoking) and bake it off the hot frame: `pump` works through
 *   the queue in row bands within a few milliseconds a frame (review 5 f8: a whole sheet baked on
 *   the frame a vehicle first burnt was a hitch on phones). Until a bake is ready the body draws
 *   with the dark tint a body that cannot be charred has;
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
export function charPixels(d: Uint8ClampedArray, w: number, h: number, o: CharOptions = {}, oy = 0): Uint8ClampedArray {
  const seed = o.seed ?? 0;
  const cell = Math.max(1, Math.round(o.cell ?? 3));
  // `d` may be a band of a larger image whose first row is row `oy` of it: every pixel depends on
  // its own position alone, so a bake split into bands gives the same pixels as one pass.
  for (let row = 0; row < h; row++) {
    const y = row + oy;
    for (let x = 0; x < w; x++) {
      const i = (row * w + x) * 4;
      if (d[i + 3]! < 3) continue;
      const r = d[i]! / 255, g = d[i + 1]! / 255, b = d[i + 2]! / 255;
      const max = Math.max(r, g, b), min = Math.min(r, g, b);
      const sat = max > 0 ? (max - min) / max : 0;
      const lum = 0.299 * r + 0.587 * g + 0.114 * b;
      // Large soot blotches (a coarse cell) and fine grain.
      const cx = Math.floor(x / (cell * 6)), cy = Math.floor(y / (cell * 6));
      const blotch = (hash2(cx, cy, seed) & 1023) / 1023;
      const grain = (hash2(x, y, seed + 1) & 255) / 255;
      let k = 0.36 + 0.18 * blotch + 0.06 * grain;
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
        if (f > 0.84) {
          const t = Math.min(1, (f - 0.84) * 6) * (0.6 + 0.4 * lum);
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

/** The char pass's look for an image `w` pixels wide: flecks keep their size on screen on a big sheet. */
function charLook(w: number, o: CharOptions): CharOptions {
  return { cell: Math.max(2, Math.round(w / 500)), ...o };
}

/** Bake a charred copy of an image (or of one rectangle of it) on a new canvas, all at once. Browser only. */
export function charCanvas(img: ImageLike, o: CharOptions = {}, rect?: CharRect): HTMLCanvasElement {
  const r = rect ?? { x: 0, y: 0, w: img.width, h: img.height };
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(r.w));
  c.height = Math.max(1, Math.round(r.h));
  const g = c.getContext("2d", { willReadFrequently: true })!;
  g.drawImage(img, r.x, r.y, r.w, r.h, 0, 0, c.width, c.height);
  const data = g.getImageData(0, 0, c.width, c.height);
  charPixels(data.data, c.width, c.height, charLook(c.width, o));
  g.putImageData(data, 0, 0);
  return c;
}

/** The cache key of a charred bake: the asset, and the frame when only one frame is baked. */
export function charKey(assetId: string, frame?: CharRect | string): string {
  if (frame === undefined) return `char|${assetId}`;
  return typeof frame === "string" ? `char|${assetId}|${frame}` : `char|${assetId}|${frame.x},${frame.y},${frame.w},${frame.h}`;
}

/** Milliseconds a frame may spend on charred bakes (`CharCache.pump`): well under a 60 Hz frame on a phone. */
export const CHAR_BUDGET_MS = 3;
/** Pixels charred between two looks at the clock. */
const CHAR_BAND_PX = 16384;

/** A canvas of the given size, or null without a DOM (Node, a worker). */
export type CanvasMaker = (w: number, h: number) => HTMLCanvasElement | null;
const domCanvas: CanvasMaker = (w, h) => {
  if (typeof document === "undefined") return null;
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
};

interface CharJob {
  key: string;
  img: ImageLike;
  rect: CharRect;
  o: CharOptions;
  c?: HTMLCanvasElement;
  g?: CanvasRenderingContext2D;
  /** Next row to char. */
  y: number;
  /** Milliseconds spent on this bake so far, over every frame it took. */
  ms: number;
}

/** Timings of the bakes, for the harness (dev/wreck.ts) and the report. */
export interface CharStats {
  /** Bakes finished. */
  bakes: number;
  /** Work time of the last finished bake, all its slices together (ms). */
  lastBakeMs: number;
  /** The longest time one `pump` call spent (ms): what a frame pays. */
  maxPumpMs: number;
  /** Frames the last finished bake was spread over. */
  lastBakeFrames: number;
}

/**
 * Charred bakes cached by asset and frame. Each renderer owns one and wraps the canvases in its
 * own texture type (three, Pixi); `clear` drops them on teardown. A bake that throws (a tainted
 * canvas, no DOM) is remembered as failed so it is not retried every frame.
 *
 * Two ways in: `want` queues a bake and answers at once (the texture, null for a bake that failed,
 * undefined while it is pending); `pump`, once a frame, bakes queued work in row bands until its
 * time budget is spent. `get` bakes on the spot (tools and tests). `version` moves when a bake
 * finishes, so a drawer waiting on one knows to look again; `epoch` moves on `clear`, so anything
 * holding a texture from before knows it is gone.
 */
export class CharCache<T = HTMLCanvasElement> {
  private map = new Map<string, T | null>();
  private queue: CharJob[] = [];
  version = 0;
  epoch = 0;
  readonly stats: CharStats = { bakes: 0, lastBakeMs: 0, maxPumpMs: 0, lastBakeFrames: 0 };
  private frames = new Map<string, number>();

  constructor(
    private wrap: (c: HTMLCanvasElement) => T = (c) => c as unknown as T,
    private drop: (t: T) => void = () => undefined,
    private canvasOf: CanvasMaker = domCanvas,
    private now: () => number = () => (typeof performance !== "undefined" ? performance.now() : Date.now()),
  ) {}

  /** The charred version of `img` (or of `frame` within it), baked now if need be; null when it cannot be baked. */
  get(assetId: string, img: ImageLike, frame?: CharRect, o: CharOptions = {}): T | null {
    const k = charKey(assetId, frame);
    if (this.map.has(k)) return this.map.get(k)!;
    let job = this.queue.find((j) => j.key === k);
    if (job) this.queue.splice(this.queue.indexOf(job), 1);
    else job = this.job(k, assetId, img, frame, o);
    while (!this.step(job, Infinity));
    return this.map.get(k) ?? null;
  }

  /** The bake if it is done (null: it failed), else undefined, with the bake queued for `pump`. */
  want(assetId: string, img: ImageLike, frame?: CharRect, o: CharOptions = {}): T | null | undefined {
    const k = charKey(assetId, frame);
    if (this.map.has(k)) return this.map.get(k)!;
    if (!this.queue.some((j) => j.key === k)) this.queue.push(this.job(k, assetId, img, frame, o));
    return undefined;
  }

  /** Bake queued work for at most about `budgetMs`; returns how many bakes finished. */
  pump(budgetMs = CHAR_BUDGET_MS): number {
    if (!this.queue.length) return 0;
    const t0 = this.now();
    const until = t0 + budgetMs;
    let done = 0;
    for (const j of this.queue) this.frames.set(j.key, (this.frames.get(j.key) ?? 0) + 1);
    while (this.queue.length && this.now() < until) {
      const j = this.queue[0]!;
      if (this.step(j, until)) {
        this.queue.shift();
        done++;
      }
    }
    this.stats.maxPumpMs = Math.max(this.stats.maxPumpMs, this.now() - t0);
    return done;
  }

  /** Bakes waiting in the queue. */
  get pending(): number {
    return this.queue.length;
  }

  private job(key: string, assetId: string, img: ImageLike, frame: CharRect | undefined, o: CharOptions): CharJob {
    return { key, img, rect: frame ?? { x: 0, y: 0, w: img.width, h: img.height }, o: { seed: seedOf(assetId), ...o }, y: 0, ms: 0 };
  }

  /**
   * One slice of a bake, until `until` on this cache's clock; true when the bake is settled (done or
   * failed). The first slice copies the sheet onto the bake's canvas; each later one reads back a band
   * of rows, chars it and writes it back, so no single piece is the whole sheet.
   */
  private step(j: CharJob, until: number): boolean {
    const t0 = this.now();
    try {
      if (!j.g) {
        const w = Math.max(1, Math.round(j.rect.w)), h = Math.max(1, Math.round(j.rect.h));
        const c = this.canvasOf(w, h);
        const g = c?.getContext("2d", { willReadFrequently: true }) as CanvasRenderingContext2D | null | undefined;
        if (!c || !g) return this.settle(j, null, t0);
        g.drawImage(j.img, j.rect.x, j.rect.y, j.rect.w, j.rect.h, 0, 0, w, h);
        j.c = c;
        j.g = g;
        j.o = charLook(w, j.o);
        j.ms += this.now() - t0;
        return false;
      }
      const { width: w, height: h } = j.c!;
      const band = Math.max(1, Math.floor(CHAR_BAND_PX / w));
      do {
        const n = Math.min(band, h - j.y);
        const data = j.g.getImageData(0, j.y, w, n);
        charPixels(data.data, w, n, j.o, j.y);
        j.g.putImageData(data, 0, j.y);
        j.y += n;
      } while (j.y < h && this.now() < until);
      if (j.y < h) {
        j.ms += this.now() - t0;
        return false;
      }
      return this.settle(j, this.wrap(j.c!), t0);
    } catch {
      return this.settle(j, null, t0);
    }
  }

  private settle(j: CharJob, out: T | null, t0: number): true {
    j.ms += this.now() - t0;
    this.map.set(j.key, out);
    this.version++;
    this.stats.bakes++;
    this.stats.lastBakeMs = j.ms;
    this.stats.lastBakeFrames = this.frames.get(j.key) ?? 1;
    this.frames.delete(j.key);
    return true;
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
    this.queue = [];
    this.frames.clear();
    this.epoch++;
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
