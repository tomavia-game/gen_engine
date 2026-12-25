import type { Rand } from "./rand";
import { limb, poly, smooth, type Pt } from "./shapes";

export function ragged(cx: number, cy: number, rx: number, ry: number, r: Rand, n = 22, jag = 0.16): string {
  const pts: Pt[] = [];
  const ph = r() * 6.28, lobes = r.int(3, 5);
  for (let i = 0; i < n * 2; i++) {
    const a = (i / (n * 2)) * Math.PI * 2 - Math.PI / 2;
    const lobe = 1 + Math.sin(a * lobes + ph) * 0.13 + Math.sin(a * (lobes + 3) + ph * 2) * 0.06;
    const under = Math.sin(a) > 0.3 ? 0.86 : 1;
    const k = lobe * under * (i % 2 ? 1 - jag * r.between(0.4, 1.2) : 1 + jag * r.between(0, 0.5));
    pts.push([Math.round(cx + Math.cos(a) * rx * k), Math.round(cy + Math.sin(a) * ry * k)]);
  }
  return poly(pts);
}

export const puff = (cx: number, cy: number, rx: number, ry: number, r: Rand, plain: boolean, n = 20): string => {
  if (!plain) return ragged(cx, cy, rx, ry, r, n);
  const pts: Pt[] = [];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    pts.push([cx + Math.cos(a) * rx * r.between(0.95, 1.04), cy + Math.sin(a) * ry * r.between(0.95, 1.04)]);
  }
  return smooth(pts, 0.55);
};

export interface TreeShape {
  wood: string;
  masses: { d: string; tier: number }[];
}

export function broadleaf(x: number, base: number, h: number, r: Rand, plain: boolean, spread = 1): TreeShape {
  const w = h * 0.036, lean = r.between(-0.07, 0.07) * h;
  const fy = base - h * r.between(0.36, 0.46), fx = x + lean * 0.5;
  let wood = smooth([[x - w * 2.1, base + 2], [x - w * 1.05, base - h * 0.08], [fx - w * 0.8, fy], [fx + w * 0.75, fy], [x + w * 1.05, base - h * 0.07], [x + w * 2.3, base + 2]], 0.4);
  const arms: Pt[] = [];
  const n = plain ? 2 : 4;
  for (let i = 0; i < n; i++) {
    const s = n === 2 ? (i ? 1 : -1) * 0.5 : (i / (n - 1)) * 2 - 1;
    const ex = x + lean + s * h * 0.24 * spread + r.between(-0.02, 0.02) * h, ey = fy - h * (0.3 - Math.abs(s) * 0.12) * r.between(0.85, 1.15);
    wood += limb(fx, fy + w * (1 + Math.abs(s) * 2), w * 0.7, ex, ey, w * 0.22);
    arms.push([ex, ey]);
  }
  const masses: TreeShape["masses"] = [];
  const top = base - h;
  if (plain) {
    const rx = h * r.between(0.15, 0.24) * spread, cy = top + h * 0.38;
    masses.push({ d: smooth([[x + lean, top], [x + lean + rx * 0.72, cy - h * 0.16], [x + lean + rx, cy + h * 0.1], [x + lean + rx * 0.62, cy + h * 0.27], [x + lean, cy + h * 0.31], [x + lean - rx * 0.62, cy + h * 0.27], [x + lean - rx, cy + h * 0.1], [x + lean - rx * 0.72, cy - h * 0.16]], 0.46), tier: 1 });
    return { wood, masses };
  }
  const put = (cx: number, cy: number, q: number, tier: number, n2: number) => masses.push({ d: puff(cx, cy, h * q * spread, h * q * 0.68, r, false, n2), tier });
  for (const [i, [ex, ey]] of arms.entries()) put(ex, ey + h * 0.02, 0.16 + (i % 2) * 0.03, 0, 15);
  put(x + lean - h * 0.12 * spread, top + h * 0.26, 0.19, 1, 16);
  put(x + lean + h * 0.14 * spread, top + h * 0.22, 0.18, 1, 16);
  put(x + lean + h * 0.02, top + h * 0.14, 0.17, 2, 16);
  put(x + lean + h * 0.17 * spread, top + h * 0.17, 0.085, 3, 9);
  put(x + lean - h * 0.03, top + h * 0.1, 0.09, 3, 9);
  return { wood, masses };
}
