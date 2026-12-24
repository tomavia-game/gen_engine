import { Flag } from "@gen/spec";

export const ROOF_LIFT = 0.34;
export const ROOF_SCALE = 0.14;
const ROOF_SHADOW = { dx: 0.3, dy: 0.2 } as const;
const ROOF_Z = 2;
const ROOF_SORT = 3;

export const SNEAK_ALPHA = 0.55;
export const SNEAK_SQUASH = -0.16;
const SNEAK_SCALE = 0.92;

export interface TopLook {
  z: number;
  scale: number;
  alpha: number;
  squash: number;
  shadowDx: number;
  shadowDy: number;
  shadowAlpha: number;
  sort: number;
}

export function topLookInit(): TopLook {
  return { z: 0, scale: 1, alpha: 1, squash: 0, shadowDx: 0, shadowDy: 0, shadowAlpha: 1, sort: 0 };
}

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

export function liftOf(flags: number, z: number): number {
  if (flags & Flag.Raised) return ROOF_LIFT * Math.max(0, Math.min(1, z / ROOF_Z));
  return Math.max(0, z);
}
