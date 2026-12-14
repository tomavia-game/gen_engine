export interface Img {
  w: number;
  h: number;
  data: Uint8Array | string;
}
export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}
export function bytes(img: Img): Uint8Array;
export function meanAbsDiff(a: Img, b: Img): number;
export function luminance(img: Img, box?: Box): number;
export function diffMask(img: Img, bg: Img, thr?: number): Uint8Array;
export function principalAxis(mask: Uint8Array, w: number): { angle: number; elong: number; n: number };
export function axisDeltaDeg(a: number, b: number): number;
export function calibrate(noise: number, smallest: number, margin?: number): { thr: number; ok: boolean };
export function maskBox(mask: Uint8Array, w: number): Box | null;
export function clipMask(mask: Uint8Array, w: number, box: Box, pad?: number): Uint8Array;
export function changedPct(a: Img, b: Img, thr?: number): number;
export function meanAbsDiffIn(a: Img, b: Img, mask: Uint8Array): number;
export function changedPctIn(a: Img, b: Img, mask: Uint8Array, thr?: number): number;
export function smokeRegion(mask: Uint8Array, w: number, rise?: number, pad?: number): Uint8Array;
