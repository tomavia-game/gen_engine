/**
 * The hurt flash of a body (issue #142): how strong, in what colour and how long a hit
 * shows, from the body's size on screen, the time since the hit and the mean luminance
 * of its own art. Pure, so every renderer draws the same rule and it is tested.
 *
 * - Small bodies (a foe of a tile or two) flash fully for a few frames, as before.
 * - Large bodies (a boss at scale 2 fills a fifth of the screen) get a brief partial
 *   tint and an outline flash instead: their own art stays visible and they never turn
 *   into a solid white mass over the player, the telegraphs and the floor under them.
 * - A pale sprite cannot flash toward white (it is white already): it flashes toward a
 *   warm red-orange multiplied over its art, so hurt always differs from calm.
 * - Under rapid hits the flash does not stay saturated: a hit inside the refractory time
 *   of the last full flash re-arms only to a fraction of the peak (`flashPeak`).
 * - Photosensitivity (WCAG 2.3.1, three flashes a second): on a body at or above `smallShare`
 *   the flash rises at most once per `minRise`, whatever the hit rate. Every rise counts, a
 *   partial re-arm as much as a full flash; a hit inside `minRise` of the last rise holds the
 *   current flash (it keeps fading) instead of re-arming it (`flashStep`).
 */
import { luma as lumaOf, rgb } from "./color";

export const HIT_FLASH = {
  /** Screen shares (sprite box area over view area) at and below which a body is small, at and above which it is large. */
  smallShare: 0.012,
  largeShare: 0.08,
  /** Seconds the flash lasts on a small and on a large body. */
  durSmall: 0.15,
  durLarge: 0.1,
  /** Peak strength on a small and on a large body (0..1: share of the flash colour mixed in). */
  peakSmall: 0.9,
  peakLarge: 0.34,
  /** Outline flash on large bodies (0 on small ones, which flash whole). */
  rimLarge: 0.95,
  /** Mean luminance (0..1) of a sprite's art above which it counts as pale. */
  paleLuma: 0.6,
  /** The colour a pale sprite flashes toward (multiplied over its art). */
  warm: 0xff5a2e,
  /** Seconds after a full flash during which another hit re-arms only to `rearm` of the peak. */
  refrSmall: 0.1,
  refrLarge: 0.32,
  rearm: 0.45,
  /**
   * Seconds between two rises of the flash of a body at or above `smallShare`. Over 1/3 s, so
   * any one-second window holds at most three rises.
   */
  minRise: 0.34,
} as const;

/** Seconds per sim tick (`hurtT` counts ticks). */
export const TICK = 1 / 60;

export interface FlashIn {
  /** The body's sprite box on screen over the view's area, 0..1. */
  share: number;
  /** Seconds since the hit (negative: never hit). */
  since: number;
  /** Mean luminance of the body's own art (with its tint), 0..1. */
  luma: number;
  /** Peak for this hit from `flashPeak` (1 for a full flash). */
  peak?: number;
}

export interface FlashOut {
  /** 0..1: the share of the flash mixed over the body. */
  strength: number;
  /**
   * "add": the art added over itself in white (a dark or mid-tone sprite brightens);
   * "tint": the art multiplied by `color` drawn over the body at `strength` (a pale sprite warms).
   */
  mode: "add" | "tint";
  color: number;
  /** 0..1: an outline flash around the body (large bodies). */
  rim: number;
  /** The flash's length in seconds for this body. */
  dur: number;
}

const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);

/** 0 for a small body, 1 for a large one, linear in between. */
export function sizeK(share: number): number {
  return clamp01((share - HIT_FLASH.smallShare) / (HIT_FLASH.largeShare - HIT_FLASH.smallShare));
}

export function isPale(luma: number): boolean {
  return luma >= HIT_FLASH.paleLuma;
}

/** The hurt flash of a body at one instant. */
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

/** Refractory seconds for a body of this share. */
export function refractory(share: number): number {
  return HIT_FLASH.refrSmall + (HIT_FLASH.refrLarge - HIT_FLASH.refrSmall) * sizeK(share);
}

/**
 * The peak of a new hit at renderer time `now`, given when the last full flash began
 * (`fullAt`, -Infinity for none): a full flash once the refractory time has passed, else
 * `rearm` of it. Returns the new `fullAt` with it.
 */
export function flashPeak(fullAt: number, now: number, share: number): { peak: number; fullAt: number } {
  if (now - fullAt >= refractory(share)) return { peak: 1, fullAt: now };
  return { peak: HIT_FLASH.rearm, fullAt };
}

/**
 * Per-body flash memory for a renderer: feed it `hurtT` each frame; it tells a new hit
 * (hurtT fell back, or was negative and is now not) from the same hit seen again, keeps
 * the peak that hit was given and, for a body under the rise cap, which hit the flash on
 * screen started from.
 */
export interface FlashMemo {
  lastHurt: number;
  fullAt: number;
  peak: number;
  /** Renderer time of the hit the current flash rose at (-Infinity: none yet). */
  roseAt: number;
  /** Seconds from that hit to the latest hit the sim reports (0 unless a hit was held). */
  held: number;
}

export function flashMemo(): FlashMemo {
  return { lastHurt: -1, fullAt: -Infinity, peak: 1, roseAt: -Infinity, held: 0 };
}

/**
 * Update the memo for this frame's `hurtT` (ticks) at renderer time `now` (seconds). Returns
 * the peak to draw and the seconds since the hit the flash rose at (negative: never hit), both
 * for `hitFlash`. Time since a hit is counted from `hurtT`, so a frozen hurt state keeps its flash.
 */
export function flashStep(m: FlashMemo, hurtT: number, now: number, share: number): { peak: number; since: number } {
  const hit = hurtT >= 0 && (m.lastHurt < 0 || hurtT < m.lastHurt);
  if (hit) {
    const at = now - hurtT * TICK;
    if (share >= HIT_FLASH.smallShare && at - m.roseAt < HIT_FLASH.minRise) {
      // Too soon after the last rise: the flash on screen goes on fading from that hit.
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

/** Mean luminance of a colour multiplied by a tint (the renderers' tint is a multiply). */
export function tintedLuma(artLuma: number, tint: number): number {
  return artLuma * lumaOf(tint);
}

/**
 * The colour multipliers of a flash for renderers that can only scale a body's colour
 * (instanced cards in the open world): "add" brightens (above 1), "tint" pulls toward the
 * warm colour, so a pale body never saturates to white.
 */
export function flashMultiplier(f: FlashOut): [number, number, number] {
  if (f.strength <= 0) return [1, 1, 1];
  if (f.mode === "add") {
    const k = 1 + f.strength * 1.3;
    return [k, k, k];
  }
  const [r, g, b] = rgb(f.color);
  return [1 + (r / 255 - 1) * f.strength, 1 + (g / 255 - 1) * f.strength, 1 + (b / 255 - 1) * f.strength];
}

/**
 * The player's see-through copy over a body that covers it (top view): dark on a pale
 * occluder, light on a dark one, stronger than the faint copy shown behind walls.
 */
export function ghostLook(occluderLuma: number | null): { tint: number; alpha: number } {
  if (occluderLuma === null) return { tint: 0xe8f0ff, alpha: 0.3 };
  return occluderLuma >= 0.5 ? { tint: 0x1c2234, alpha: 0.62 } : { tint: 0xf2f6ff, alpha: 0.55 };
}

/**
 * The colour multipliers of a body drawn as an instanced card (open-world passers-by and
 * animals): no per-body memory, so the size cap and the pale rule only. `area` is the
 * card's area in tiles, measured against the overhead view (`viewTiles2`).
 */
export function cardFlash(hurtT: number, area: number, luma: number | null, viewTiles2 = 24 * 13.5): [number, number, number] {
  if (!(hurtT >= 0)) return [1, 1, 1];
  return flashMultiplier(hitFlash({ share: area / viewTiles2, since: hurtT * TICK, luma: luma ?? 0.5 }));
}
