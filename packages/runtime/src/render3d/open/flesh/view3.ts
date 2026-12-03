/**
 * D2: small pure helpers the flesh layers share so their markers read the same in the
 * overhead, chase and first-person cameras (docs/FLESHOUT.md, "D2 3D presentation").
 * No three.js here; tested in Node.
 */
import { fadeAlpha } from "../../billboard";
import type { ExtraView } from "../extras";

/**
 * How much of a thing at (x, y) shows: 1 with the overhead camera, else the fade band's
 * ramp, the same the cards' shader uses. A bubble, ring or marker over an entity multiplies
 * its opacity by this, so it never floats where its owner is not drawn.
 */
export function fadeAt(view: Pick<ExtraView, "fade">, x: number, y: number): number {
  const f = view.fade;
  if (!f) return 1;
  return fadeAlpha(Math.hypot(x - f.x, y - f.y), f.inner, f.outer);
}

/**
 * World height (tiles) of a marker that should stay about `px` of a 720-pixel-tall screen
 * at `dist` tiles from a camera with a vertical field of view of `fovDeg`, never smaller
 * than `min` tiles nor larger than `max`.
 */
export function screenSize(dist: number, fovDeg: number, px: number, min: number, max: number): number {
  const perPx = (2 * Math.max(0.1, dist) * Math.tan((fovDeg * Math.PI) / 360)) / 720;
  return Math.max(min, Math.min(max, perPx * px));
}

/**
 * A point the camera must see from anywhere (the mission beacon, a street event) moved in
 * along the line of sight when it lies beyond `far` (the chase and first-person cameras
 * end at the fog, D2): it keeps its bearing and height above the eye in proportion, so it
 * shows in the same direction, just inside the far plane. Three's axes: x, height, z.
 */
export function withinFar(cam: readonly [number, number, number], p: readonly [number, number, number], far: number): [number, number, number] {
  const dx = p[0] - cam[0], dy = p[1] - cam[1], dz = p[2] - cam[2];
  const d = Math.hypot(dx, dy, dz);
  const lim = far * 0.92;
  if (d <= lim || d < 1e-6) return [p[0], p[1], p[2]];
  const k = lim / d;
  return [cam[0] + dx * k, cam[1] + dy * k, cam[2] + dz * k];
}

/** True when a thing attached to the player must not be drawn: first person, where the player is the camera. */
export function hideOwn(view: Pick<ExtraView, "mode">): boolean {
  return view.mode === "first";
}
