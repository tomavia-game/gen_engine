/**
 * Ground height of an open area for the 3D renderer. `OpenArea.elev` is per
 * tile; the terrain mesh is smooth, so heights live on tile corners (the mean
 * of the ground-like tiles touching each corner) and anything standing on the
 * ground samples them bilinearly. Water sits in a bed below its surface,
 * cliffs and border rock rise above their surroundings, and corners shared
 * with ground take the ground's height so banks and cliff feet stay joined.
 *
 * Pure data, no three.js: chunk building, entities, vehicles and the camera
 * all read the same heights, and tests run it in Node.
 */
import { Tile, type Area } from "@gen/spec";

/** Tile classes the renderer draws differently. */
export const TC = { Ground: 0, Water: 1, Rock: 2, Building: 3, Block: 4 } as const;

/** Depth of a water bed below the surface, and the surface below the bank, in tiles. */
export const WATER_BED = 0.6;
export const WATER_DROP = 0.18;

export class OpenHeights {
  readonly w: number;
  readonly h: number;
  /** Per tile class (TC). */
  readonly cls: Uint8Array;
  /** Per tile height from `elev` (0 without it). */
  readonly tile: Float32Array;
  /** Per corner, (w + 1) * (h + 1). */
  readonly corner: Float32Array;

  constructor(area: Area, solidBlock?: (i: number) => boolean) {
    const w = (this.w = area.w), h = (this.h = area.h);
    const elev = area.open?.elev;
    this.cls = new Uint8Array(w * h);
    this.tile = new Float32Array(w * h);
    const inBuilding = new Uint8Array(w * h);
    for (const b of area.open?.buildings ?? [])
      for (let y = Math.max(0, b.rect.y); y < Math.min(h, b.rect.y + b.rect.h); y++)
        for (let x = Math.max(0, b.rect.x); x < Math.min(w, b.rect.x + b.rect.w); x++) inBuilding[y * w + x] = 1;
    for (let i = 0; i < w * h; i++) {
      this.tile[i] = elev?.[i] ?? 0;
      const t = area.tiles[i];
      const blk = area.open?.block[i] ?? 0;
      this.cls[i] =
        inBuilding[i] ? TC.Building
        : t === Tile.Water ? TC.Water
        : blk && (solidBlock ? solidBlock(i) : t === Tile.Solid) ? TC.Block
        : t === Tile.Solid ? TC.Rock
        : TC.Ground;
    }
    // A lone solid tile is an obstacle under a prop (a park tree, a post), not a cliff: the prop shows,
    // and the ground under it stays ground rather than a pedestal of wall texture. Cliffs run in lines.
    const lone: number[] = [];
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const i = y * w + x;
        if (this.cls[i] !== TC.Rock || x === 0 || y === 0 || x === w - 1 || y === h - 1) continue;
        let n = 0;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if ((dx || dy) && this.cls[i + dy * w + dx] === TC.Rock) n++;
        if (n <= 1) lone.push(i);
      }
    for (const i of lone) this.cls[i] = TC.Ground;
    this.corner = new Float32Array((w + 1) * (h + 1));
    for (let cy = 0; cy <= h; cy++)
      for (let cx = 0; cx <= w; cx++) {
        // Ground-like tiles decide a corner; failing those water beds, then rock.
        let g = 0, gn = 0, wv = 0, wn = 0, r = 0, rn = 0;
        for (let dy = -1; dy <= 0; dy++)
          for (let dx = -1; dx <= 0; dx++) {
            const x = cx + dx, y = cy + dy;
            if (x < 0 || y < 0 || x >= w || y >= h) continue;
            const i = y * w + x;
            const c = this.cls[i]!;
            if (c === TC.Water) (wv += this.tile[i]! - WATER_BED), wn++;
            else if (c === TC.Rock) (r += this.tile[i]!), rn++;
            else (g += this.tile[i]!), gn++;
          }
        this.corner[cy * (w + 1) + cx] = gn ? g / gn : wn ? wv / wn : rn ? r / rn : 0;
      }
  }

  /** Height of the drawn ground (or water bed) at a point, bilinear over corners. */
  at(x: number, y: number): number {
    const w = this.w, h = this.h;
    const fx = Math.max(0, Math.min(w - 1e-4, x)), fy = Math.max(0, Math.min(h - 1e-4, y));
    const ix = Math.floor(fx), iy = Math.floor(fy);
    const u = fx - ix, v = fy - iy;
    const s = w + 1, c = this.corner;
    const a = c[iy * s + ix]!, b = c[iy * s + ix + 1]!, d = c[(iy + 1) * s + ix]!, e = c[(iy + 1) * s + ix + 1]!;
    return a + (b - a) * u + (d - a) * v + (a - b - d + e) * u * v;
  }

  /** Where things stand: the ground, or the water surface over water (boats, swimmers). */
  stand(x: number, y: number): number {
    const ix = Math.floor(x), iy = Math.floor(y);
    if (ix >= 0 && iy >= 0 && ix < this.w && iy < this.h && this.cls[iy * this.w + ix] === TC.Water) return this.waterAt(ix, iy);
    return this.at(x, y);
  }

  /** Water surface height of a water tile. */
  waterAt(ix: number, iy: number): number {
    return this.tile[iy * this.w + ix]! - WATER_DROP;
  }

  /** Corner height by corner coordinates. */
  c(cx: number, cy: number): number {
    return this.corner[Math.max(0, Math.min(this.h, cy)) * (this.w + 1) + Math.max(0, Math.min(this.w, cx))]!;
  }

  /** Lowest and highest corner height under a rectangle of tiles. */
  range(x: number, y: number, rw: number, rh: number): { lo: number; hi: number } {
    let lo = Infinity, hi = -Infinity;
    for (let cy = y; cy <= y + rh; cy++)
      for (let cx = x; cx <= x + rw; cx++) {
        const v = this.c(cx, cy);
        if (v < lo) lo = v;
        if (v > hi) hi = v;
      }
    return { lo, hi };
  }
}
