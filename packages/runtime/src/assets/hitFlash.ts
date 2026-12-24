import { luma as lumaOf, rgb } from "./color";

export const HIT_FLASH = {
  smallShare: 0.012,
  largeShare: 0.08,
  durSmall: 0.15,
  durLarge: 0.1,
  peakSmall: 0.9,
  peakLarge: 0.34,
  rimLarge: 0.95,
  paleLuma: 0.6,
  warm: 0xff5a2e,
  refrSmall: 0.1,
  refrLarge: 0.32,
  rearm: 0.45,
  minRise: 0.34,
} as const;

export const TICK = 1 / 60;

export interface FlashIn {
  share: number;
  since: number;
  luma: number;
  peak?: number;
}

export interface FlashOut {
  strength: number;
  mode: "add" | "tint";
  color: number;
  rim: number;
  dur: number;
}

const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);

export function sizeK(share: number): number {
  return clamp01((share - HIT_FLASH.smallShare) / (HIT_FLASH.largeShare - HIT_FLASH.smallShare));
}

export function isPale(luma: number): boolean {
  return luma >= HIT_FLASH.paleLuma;
}

export function hitFlash(i: FlashIn): FlashOut {
  const k = sizeK(i.share);
  const dur = HIT_FLASH.durSmall + (HIT_FLASH.durLarge - HIT_FLASH.durSmall) * k;
  const pale = isPale(i.luma);
  const mode = pale ? "tint" : "add";
  const color = pale ? HIT_FLASH.warm : 0xffffff;
  if (!(i.since >= 0) || i.since >= dur) return { strength: 0, mode, color, rim: 0, dur };
  const env = 1 - i.since / dur;
  const peak = clamp01(i.peak ?? 1);
  const top = HIT_FLASH.peakSmall + (HIT_FLASH.peakLarge - HIT_FLASH.peakSmall) * k;
  return { strength: top * env * peak, mode, color, rim: HIT_FLASH.rimLarge * k * env * peak, dur };
}

export function refractory(share: number): number {
  return HIT_FLASH.refrSmall + (HIT_FLASH.refrLarge - HIT_FLASH.refrSmall) * sizeK(share);
}

export function flashPeak(fullAt: number, now: number, share: number): { peak: number; fullAt: number } {
  if (now - fullAt >= refractory(share)) return { peak: 1, fullAt: now };
  return { peak: HIT_FLASH.rearm, fullAt };
}

export interface FlashMemo {
  lastHurt: number;
  fullAt: number;
  peak: number;
  roseAt: number;
  held: number;
}

export function flashMemo(): FlashMemo {
  return { lastHurt: -1, fullAt: -Infinity, peak: 1, roseAt: -Infinity, held: 0 };
}

export function flashStep(m: FlashMemo, hurtT: number, now: number, share: number): { peak: number; since: number } {
  const hit = hurtT >= 0 && (m.lastHurt < 0 || hurtT < m.lastHurt);
  if (hit) {
    const at = now - hurtT * TICK;
    if (share >= HIT_FLASH.smallShare && at - m.roseAt < HIT_FLASH.minRise) {
      m.held = at - m.roseAt;
    } else {
      const p = flashPeak(m.fullAt, at, share);
      m.peak = p.peak;
      m.fullAt = p.fullAt;
      m.roseAt = at;
      m.held = 0;
    }
  }
  m.lastHurt = hurtT;
  return { peak: m.peak, since: hurtT < 0 ? -1 : m.held + hurtT * TICK };
}

export function tintedLuma(artLuma: number, tint: number): number {
  return artLuma * lumaOf(tint);
}

export function flashMultiplier(f: FlashOut): [number, number, number] {
  if (f.strength <= 0) return [1, 1, 1];
  if (f.mode === "add") {
    const k = 1 + f.strength * 1.3;
    return [k, k, k];
  }
  const [r, g, b] = rgb(f.color);
  return [1 + (r / 255 - 1) * f.strength, 1 + (g / 255 - 1) * f.strength, 1 + (b / 255 - 1) * f.strength];
}

export function ghostLook(occluderLuma: number | null): { tint: number; alpha: number } {
  if (occluderLuma === null) return { tint: 0xe8f0ff, alpha: 0.3 };
  return occluderLuma >= 0.5 ? { tint: 0x1c2234, alpha: 0.62 } : { tint: 0xf2f6ff, alpha: 0.55 };
}

export function cardFlash(hurtT: number, area: number, luma: number | null, viewTiles2 = 24 * 13.5): [number, number, number] {
  if (!(hurtT >= 0)) return [1, 1, 1];
  return flashMultiplier(hitFlash({ share: area / viewTiles2, since: hurtT * TICK, luma: luma ?? 0.5 }));
}
