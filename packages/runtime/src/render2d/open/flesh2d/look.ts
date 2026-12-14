/**
 * How the 2D fallback draws an entity that is up on a roof or sneaking (docs/FLESHOUT.md X1, M1).
 * Pure: the entity layer (render2d/entities.ts) applies the result in top view.
 *
 * Roofs are painted flat at their footprint (open/paint.ts), so a raised entity must not be
 * drawn `z` tiles up the screen the way a jump is (a three-storey roof is about six tiles): it
 * keeps its place on the roof, sits a little higher and larger, and its shadow falls a short
 * way to the south-east, as the buildings' shadows do. A sneaking body is dimmer and crouched.
 */
import { Flag } from "@gen/spec";

/** Screen lift (tiles), extra scale and shadow offset at full roof height. */
export const ROOF_LIFT = 0.34;
export const ROOF_SCALE = 0.14;
const ROOF_SHADOW = { dx: 0.3, dy: 0.2 } as const;
/** Height in tiles from which the full lift applies (a one-storey roof is about two tiles up). */
const ROOF_Z = 2;
/** Raised entities sort over the street props just south of a building's front (tiles). */
const ROOF_SORT = 3;

export const SNEAK_ALPHA = 0.55;
export const SNEAK_SQUASH = -0.16;
const SNEAK_SCALE = 0.92;

export interface TopLook {
  /** Height in tiles to draw the body at. */
  z: number;
  /** Multiplies the body's size. */
  scale: number;
  /** Multiplies the body's alpha. */
  alpha: number;
  /** Added to the squash-and-stretch term (negative is lower and wider). */
  squash: number;
  /** Shadow offset (tiles) and alpha multiplier. */
  shadowDx: number;
  shadowDy: number;
  shadowAlpha: number;
  /** Added to the y-sort key, in tiles. */
  sort: number;
}

export function topLookInit(): TopLook {
  return { z: 0, scale: 1, alpha: 1, squash: 0, shadowDx: 0, shadowDy: 0, shadowAlpha: 1, sort: 0 };
}

/** Fill `out` for an entity with these flags at height `z`. Without Raised or Sneaking it is the identity. */
export function topLook(flags: number, z: number, out: TopLook): TopLook {
  out.z = z;
  out.scale = 1;
  out.alpha = 1;
  out.squash = 0;
  out.shadowDx = out.shadowDy = 0;
  out.shadowAlpha = 1;
  out.sort = 0;
  if (flags & Flag.Raised) {
    const k = Math.max(0, Math.min(1, z / ROOF_Z));
    out.z = ROOF_LIFT * k;
    out.scale = 1 + ROOF_SCALE * k;
    out.shadowDx = ROOF_SHADOW.dx * k;
    out.shadowDy = ROOF_SHADOW.dy * k;
    out.shadowAlpha = 1 - 0.25 * k;
    out.sort = ROOF_SORT * k;
  }
  if (flags & Flag.Sneaking) {
    out.alpha *= SNEAK_ALPHA;
    out.squash += SNEAK_SQUASH;
    out.scale *= SNEAK_SCALE;
  }
  return out;
}

/** The screen lift (tiles) of an entity's feet, for marks drawn over it (bubbles, badges). */
export function liftOf(flags: number, z: number): number {
  if (flags & Flag.Raised) return ROOF_LIFT * Math.max(0, Math.min(1, z / ROOF_Z));
  return Math.max(0, z);
}
