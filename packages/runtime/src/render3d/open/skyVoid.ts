import type { Area } from "@gen/spec";
import { skyMask } from "../../assets/skyFloor";
import type { OpenHeights } from "./heights";

export const SKY_LIP = 1.6;
export const SKY_SLOPE = 1.5;
export const SKY_REACH = 8;
export const SKY_DEPTH = SKY_LIP + SKY_REACH * SKY_SLOPE + 4;
export const SKY_DECK = 0.55;
export const RAIL_H = 0.45;
export const DECK_RUN = 6;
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
  readonly mask: Uint8Array;
  readonly deck: Uint8Array;
  readonly under: Float32Array;
  readonly dist: Float32Array;
  readonly low: number;

  static of(area: Area, H: OpenHeights): SkyVoid | null {
    const mask = skyMask(area);
    return mask ? new SkyVoid(area, H, mask) : null;
  }

  private constructor(area: Area, H: OpenHeights, mask: Uint8Array) {
    const w = (this.w = area.w), h = (this.h = area.h);
    this.mask = mask;
    const sky = (x: number, y: number) => x < 0 || y < 0 || x >= w || y >= h || mask[y * w + x] === 1;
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
        this.under[k] = top - SKY_LIP - r * SKY_SLOPE - (jit(cx, cy) - 0.3) * (0.8 + r * 0.5);
      }
  }

  sky(x: number, y: number): boolean {
    return x < 0 || y < 0 || x >= this.w || y >= this.h || this.mask[y * this.w + x] === 1;
  }

  u(cx: number, cy: number): number {
    return this.under[cy * (this.w + 1) + cx]!;
  }

  hangs(x: number, y: number): boolean {
    if (this.sky(x, y)) return false;
    if (this.deck[y * this.w + x]) return true;
    const W1 = this.w + 1, d = this.dist;
    const k = y * W1 + x;
    return Math.min(d[k]!, d[k + 1]!, d[k + W1]!, d[k + W1 + 1]!) < SKY_REACH;
  }
}
