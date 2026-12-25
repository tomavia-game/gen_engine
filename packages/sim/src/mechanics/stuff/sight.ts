import { STUFF } from "@gen/spec";
import type { StuffField } from "./field";

export function smokeHides(f: StuffField, x0: number, y0: number, x1: number, y1: number): boolean {
  if (!f.smoky.list.length) return false;
  const inside = f.smoke[Math.max(0, Math.min(f.n - 1, Math.floor(y1) * f.w + Math.floor(x1)))]!;
  if (inside >= STUFF.smokeHide) return true;
  const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0)));
  let sum = 0;
  for (let k = 0; k <= n; k++) {
    const x = Math.floor(x0 + ((x1 - x0) * k) / n);
    const y = Math.floor(y0 + ((y1 - y0) * k) / n);
    if (x < 0 || y < 0 || x >= f.w || y >= f.h) continue;
    sum += f.smoke[y * f.w + x]!;
    if (sum >= STUFF.smokeRay) return true;
  }
  return false;
}
