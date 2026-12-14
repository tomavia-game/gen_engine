/**
 * The undersides of floating islands (assets/skyFloor.ts): where an islands
 * channel is open sky, the chunk draws no water bed and no water surface there,
 * and every island hangs a skirt of rock under its edge instead. A rim wall drops
 * straight down from the edge, then the underside tapers inward and down like an
 * upturned cone, so an island reads as floating from the chase, overhead and
 * first-person cameras. Bridges (narrow runs of land between two sky edges) get a
 * thin deck instead of a hanging rock.
 *
 * The underside is a height field on tile corners (`under`), so neighbouring
 * tiles share their vertices and the skirt has no cracks at corners. Pure data,
 * no three.js: chunk.ts reads it, tests run it in Node.
 */
import type { Area } from "@gen/spec";
import { skyMask } from "../../assets/skyFloor";
import type { OpenHeights } from "./heights";

/** Straight drop of the rim wall below the island's edge, in tiles. */
export const SKY_LIP = 1.6;
/** Extra depth per tile inland, in tiles. */
export const SKY_SLOPE = 1.5;
/** How far inland (tiles) the underside is drawn; past it the cone is closed by distance and fog. */
export const SKY_REACH = 8;
/** Deepest hang below the ground, for K.Under's depth fraction. */
export const SKY_DEPTH = SKY_LIP + SKY_REACH * SKY_SLOPE + 4;
/** Thickness of a bridge deck over the void, in tiles. */
export const SKY_DECK = 0.55;
/** Height of the parapet along a bridge deck's open sides, in tiles. */
export const RAIL_H = 0.45;
/** A run of land between two sky tiles this short or shorter is a deck (a bridge), not an island. */
export const DECK_RUN = 6;
/** How far below the lowest island the cloud layer floats, in tiles. */
export const CLOUD_DROP = 26;

const jit = (x: number, y: number): number => {
  let h = Math.imul((x | 0) ^ 0x5bd1e995, 0x9e3779b1) ^ Math.imul((y | 0) + 0x27d4eb2d, 0x85ebca77);
  h ^= h >>> 15;
  h = Math.imul(h, 0x2c1b3c6d);
  h ^= h >>> 12;
  return (h >>> 0) / 4294967296;
};

export class SkyVoid {
  readonly w: number;
  readonly h: number;
  /** 1 per open-sky tile. */
  readonly mask: Uint8Array;
  /** 1 per land tile that is a deck (a bridge between two sky edges). */
  readonly deck: Uint8Array;
  /** Underside height per corner, (w + 1) * (h + 1); NaN where no land touches the corner. */
  readonly under: Float32Array;
  /** Corner distance inland from the rim, in tiles (0 on the rim, NaN for air corners). */
  readonly dist: Float32Array;
  /** Lowest island ground, for the cloud layer. */
  readonly low: number;

  /** Null for an area without open sky: the caller draws water exactly as before. */
  static of(area: Area, H: OpenHeights): SkyVoid | null {
    const mask = skyMask(area);
    return mask ? new SkyVoid(area, H, mask) : null;
  }

  private constructor(area: Area, H: OpenHeights, mask: Uint8Array) {
    const w = (this.w = area.w), h = (this.h = area.h);
    this.mask = mask;
    const sky = (x: number, y: number) => x < 0 || y < 0 || x >= w || y >= h || mask[y * w + x] === 1;
    // Decks: land whose run across (in x or in y) between two sky tiles is short.
    this.deck = new Uint8Array(w * h);
    const runX = new Uint16Array(w * h), runY = new Uint16Array(w * h);
    for (let y = 0; y < h; y++) {
      let x = 0;
      while (x < w) {
        if (sky(x, y)) { x++; continue; }
        let e = x;
        while (e < w && !sky(e, y)) e++;
        for (let k = x; k < e; k++) runX[y * w + k] = e - x;
        x = e;
      }
    }
    for (let x = 0; x < w; x++) {
      let y = 0;
      while (y < h) {
        if (sky(x, y)) { y++; continue; }
        let e = y;
        while (e < h && !sky(x, e)) e++;
        for (let k = y; k < e; k++) runY[k * w + x] = e - y;
        y = e;
      }
    }
    // A bridge keeps its narrow width for several rows; the rounded tip of an island narrows only
    // for a row or two, so a tile is a deck only when its neighbours along the run are narrow too.
    const narrowX = (x: number, y: number) => !sky(x, y) && runX[y * w + x]! <= DECK_RUN;
    const narrowY = (x: number, y: number) => !sky(x, y) && runY[y * w + x]! <= DECK_RUN;
    let low = Infinity;
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const i = y * w + x;
        if (mask[i]) continue;
        if ((narrowX(x, y) && narrowX(x, y - 1) && narrowX(x, y + 1)) || (narrowY(x, y) && narrowY(x - 1, y) && narrowY(x + 1, y))) this.deck[i] = 1;
        if (H.tile[i]! < low) low = H.tile[i]!;
      }
    this.low = Number.isFinite(low) ? low : 0;
    // Corner distance inland: 0 on corners touching both sky and land, a chamfer distance over
    // all-land corners, NaN on corners that touch no land.
    const W1 = w + 1, n = W1 * (h + 1);
    const dist = (this.dist = new Float32Array(n));
    const allDeck = new Uint8Array(n);
    for (let cy = 0; cy <= h; cy++)
      for (let cx = 0; cx <= w; cx++) {
        let land = 0, air = 0, decks = 0;
        for (let dy = -1; dy <= 0; dy++)
          for (let dx = -1; dx <= 0; dx++) {
            const x = cx + dx, y = cy + dy;
            if (sky(x, y)) air++;
            else {
              land++;
              if (this.deck[y * w + x]) decks++;
            }
          }
        const k = cy * W1 + cx;
        dist[k] = !land ? NaN : air ? 0 : 1e9;
        allDeck[k] = land > 0 && decks === land ? 1 : 0;
      }
    const relax = (k: number, j: number, c: number) => {
      const v = dist[j]! + c;
      if (v < dist[k]!) dist[k] = v;
    };
    const D = Math.SQRT2;
    for (let cy = 0; cy <= h; cy++)
      for (let cx = 0; cx <= w; cx++) {
        const k = cy * W1 + cx;
        if (!(dist[k]! > 0)) continue;
        if (cx > 0) relax(k, k - 1, 1);
        if (cy > 0) {
          relax(k, k - W1, 1);
          if (cx > 0) relax(k, k - W1 - 1, D);
          if (cx < w) relax(k, k - W1 + 1, D);
        }
      }
    for (let cy = h; cy >= 0; cy--)
      for (let cx = w; cx >= 0; cx--) {
        const k = cy * W1 + cx;
        if (!(dist[k]! > 0)) continue;
        if (cx < w) relax(k, k + 1, 1);
        if (cy < h) {
          relax(k, k + W1, 1);
          if (cx < w) relax(k, k + W1 + 1, D);
          if (cx > 0) relax(k, k + W1 - 1, D);
        }
      }
    this.under = new Float32Array(n);
    for (let cy = 0; cy <= h; cy++)
      for (let cx = 0; cx <= w; cx++) {
        const k = cy * W1 + cx;
        const d = dist[k]!;
        if (Number.isNaN(d)) {
          this.under[k] = NaN;
          continue;
        }
        const top = H.c(cx, cy);
        if (allDeck[k]) {
          this.under[k] = top - SKY_DECK;
          continue;
        }
        const r = Math.min(d, SKY_REACH);
        // Ragged rock: deeper corners wander more, so the cone's point is not a clean line.
        this.under[k] = top - SKY_LIP - r * SKY_SLOPE - (jit(cx, cy) - 0.3) * (0.8 + r * 0.5);
      }
  }

  sky(x: number, y: number): boolean {
    return x < 0 || y < 0 || x >= this.w || y >= this.h || this.mask[y * this.w + x] === 1;
  }

  /** Underside height at a corner (NaN for air). */
  u(cx: number, cy: number): number {
    return this.under[cy * (this.w + 1) + cx]!;
  }

  /** Whether a land tile's underside is drawn: decks always, island tiles within SKY_REACH of the rim. */
  hangs(x: number, y: number): boolean {
    if (this.sky(x, y)) return false;
    if (this.deck[y * this.w + x]) return true;
    const W1 = this.w + 1, d = this.dist;
    const k = y * W1 + x;
    return Math.min(d[k]!, d[k + 1]!, d[k + W1]!, d[k + W1 + 1]!) < SKY_REACH;
  }
}
