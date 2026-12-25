import { toD, type Path } from "./path";

export type Pt = readonly [number, number];

export function smooth(pts: readonly Pt[], tension = 0.5, closed = true): string {
  const n = pts.length;
  const at = (i: number): Pt => (closed ? pts[((i % n) + n) % n]! : pts[Math.max(0, Math.min(n - 1, i))]!);
  const p: Path = [0, pts[0]![0], pts[0]![1]];
  const k = tension / 3 * 2;
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2);
    p.push(2, b[0] + ((c[0] - a[0]) * k) / 2, b[1] + ((c[1] - a[1]) * k) / 2, c[0] - ((d[0] - b[0]) * k) / 2, c[1] - ((d[1] - b[1]) * k) / 2, c[0], c[1]);
  }
  if (closed) p.push(3);
  return toD(p);
}

export function poly(pts: readonly Pt[], closed = true): string {
  const p: Path = [];
  pts.forEach((q, i) => p.push(i ? 1 : 0, q[0], q[1]));
  if (closed) p.push(3);
  return toD(p);
}

const K = 0.5523;

export function oval(cx: number, cy: number, rx: number, ry = rx): string {
  return toD([
    0, cx + rx, cy,
    2, cx + rx, cy + ry * K, cx + rx * K, cy + ry, cx, cy + ry,
    2, cx - rx * K, cy + ry, cx - rx, cy + ry * K, cx - rx, cy,
    2, cx - rx, cy - ry * K, cx - rx * K, cy - ry, cx, cy - ry,
    2, cx + rx * K, cy - ry, cx + rx, cy - ry * K, cx + rx, cy, 3,
  ]);
}

export function box(x: number, y: number, w: number, h: number, r = 0): string {
  if (r <= 0) return poly([[x, y], [x + w, y], [x + w, y + h], [x, y + h]]);
  const q = Math.min(r, w / 2, h / 2), k = q * (1 - K);
  return toD([
    0, x + q, y, 1, x + w - q, y, 2, x + w - k, y, x + w, y + k, x + w, y + q,
    1, x + w, y + h - q, 2, x + w, y + h - k, x + w - k, y + h, x + w - q, y + h,
    1, x + q, y + h, 2, x + k, y + h, x, y + h - k, x, y + h - q,
    1, x, y + q, 2, x, y + k, x + k, y, x + q, y, 3,
  ]);
}

export function limb(x0: number, y0: number, r0: number, x1: number, y1: number, r1: number, mid = 1): string {
  const dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy) || 1;
  const ux = dx / l, uy = dy / l, nx = -uy, ny = ux;
  const mx = (x0 + x1) / 2, my = (y0 + y1) / 2, rm = ((r0 + r1) / 2) * mid;
  const at = (x: number, y: number, r: number, side: number, along = 0): Pt => [x + nx * r * side + ux * along, y + ny * r * side + uy * along];
  return smooth([
    at(x0, y0, r0, 1), at(mx, my, rm, 1), at(x1, y1, r1, 1), at(x1, y1, 0, 1, r1 * 0.9),
    at(x1, y1, r1, -1), at(mx, my, rm, -1), at(x0, y0, r0, -1), at(x0, y0, 0, 1, -r0 * 0.9),
  ], 0.55);
}

export function blade(x0: number, y0: number, x1: number, y1: number, w0: number, w1: number): string {
  const dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l;
  return poly([[x0 + (nx * w0) / 2, y0 + (ny * w0) / 2], [x1 + (nx * w1) / 2, y1 + (ny * w1) / 2], [x1 - (nx * w1) / 2, y1 - (ny * w1) / 2], [x0 - (nx * w0) / 2, y0 - (ny * w0) / 2]]);
}

export function burst(cx: number, cy: number, r0: number, r1: number, n: number, turn = 0): string {
  const pts: Pt[] = [];
  for (let i = 0; i < n * 2; i++) {
    const a = turn + (i / (n * 2)) * Math.PI * 2, r = i % 2 ? r0 : r1;
    pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
  }
  return poly(pts);
}

export function rock(cx: number, cy: number, rx: number, ry: number, rand: () => number, n = 7, flat = true): string {
  const pts: Pt[] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + rand() * 0.35, k = 0.78 + rand() * 0.28;
    let y = cy + Math.sin(a) * ry * k;
    if (flat) y = Math.min(y, cy + ry * 0.86);
    pts.push([cx + Math.cos(a) * rx * k, y]);
  }
  return poly(pts);
}
