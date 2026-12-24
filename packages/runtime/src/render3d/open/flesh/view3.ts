import { fadeAlpha } from "../../billboard";
import type { ExtraView } from "../extras";

export function fadeAt(view: Pick<ExtraView, "fade">, x: number, y: number): number {
  const f = view.fade;
  if (!f) return 1;
  return fadeAlpha(Math.hypot(x - f.x, y - f.y), f.inner, f.outer);
}

export function screenSize(dist: number, fovDeg: number, px: number, min: number, max: number): number {
  const perPx = (2 * Math.max(0.1, dist) * Math.tan((fovDeg * Math.PI) / 360)) / 720;
  return Math.max(min, Math.min(max, perPx * px));
}

export function withinFar(cam: readonly [number, number, number], p: readonly [number, number, number], far: number): [number, number, number] {
  const dx = p[0] - cam[0], dy = p[1] - cam[1], dz = p[2] - cam[2];
  const d = Math.hypot(dx, dy, dz);
  const lim = far * 0.92;
  if (d <= lim || d < 1e-6) return [p[0], p[1], p[2]];
  const k = lim / d;
  return [cam[0] + dx * k, cam[1] + dy * k, cam[2] + dz * k];
}

export function hideOwn(view: Pick<ExtraView, "mode">): boolean {
  return view.mode === "first";
}
