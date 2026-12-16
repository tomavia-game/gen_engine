import type { Img } from "./pixels.d.mts";
export function ringAround(mask: Uint8Array, w: number, h: number, pad?: number): Uint8Array;
export function contrastIn(img: Img, mask: Uint8Array, ring: Uint8Array): { body: number; ground: number; contrast: number; px: number };
export function lumaQuantileDiff(img: Img, bg: Img, region: Uint8Array): { mean: number; p90: number };
export function solidShape(mask: Uint8Array, w: number, h: number, seed?: { x: number; y: number; r?: number } | null): Uint8Array;
export function edgeBands(mask: Uint8Array, w: number, h: number, px?: number): { inside: Uint8Array; outside: Uint8Array };
export function edgeContrast(img: Img, mask: Uint8Array, w: number, h: number, px?: number): { inside: number; outside: number; contrast: number; px: number };
export function diffInside(a: Img, b: Img, mask: Uint8Array): { luma: number; rgb: number; px: number };
