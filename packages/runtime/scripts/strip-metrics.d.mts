import type { Img } from "./pixels.d.mts";
export function ringAround(mask: Uint8Array, w: number, h: number, pad?: number): Uint8Array;
export function contrastIn(img: Img, mask: Uint8Array, ring: Uint8Array): { body: number; ground: number; contrast: number; px: number };
export function lumaQuantileDiff(img: Img, bg: Img, region: Uint8Array): { mean: number; p90: number };
