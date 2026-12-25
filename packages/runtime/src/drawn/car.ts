import type * as THREE from "three";
import type { ArtFamily } from "@gen/spec";
import { darken, lighten, mix } from "../assets/color";
import { Builder, GLOW, vehicleSize, buildVehicleGeometry } from "../render3d/open/vehicleModel";

type P = readonly [number, number, number];

export const DRAWN_VEHICLE = 1.42;

interface Station {
  x: number;
  y: number;
  w: number;
}

interface Cab {
  base: readonly [number, number];
  roof: readonly [number, number];
  top: number;
  inset: number;
  posts: readonly number[];
}

interface Form {
  hull: readonly Station[];
  sill: number;
  waist: number;
  cab: Cab | null;
  wheels: readonly number[];
  r: number;
}

const FORMS: Partial<Record<string, Form>> = {
  car: {
    hull: [{ x: -1, y: 0.47, w: 0.86 }, { x: -0.93, y: 0.56, w: 0.95 }, { x: -0.5, y: 0.59, w: 1 }, { x: 0.36, y: 0.57, w: 1 }, { x: 0.82, y: 0.5, w: 0.95 }, { x: 0.98, y: 0.41, w: 0.84 }],
    sill: 0.15, waist: 0.4, cab: { base: [-0.68, 0.42], roof: [-0.42, 0.1], top: 0.94, inset: 0.2, posts: [-0.18] }, wheels: [-0.6, 0.62], r: 0.21,
  },
  fast_car: {
    hull: [{ x: -1, y: 0.5, w: 0.9 }, { x: -0.92, y: 0.55, w: 0.98 }, { x: -0.5, y: 0.53, w: 1 }, { x: 0.3, y: 0.46, w: 0.97 }, { x: 0.8, y: 0.36, w: 0.94 }, { x: 1, y: 0.26, w: 0.8 }],
    sill: 0.11, waist: 0.32, cab: { base: [-0.62, 0.3], roof: [-0.34, -0.02], top: 0.76, inset: 0.24, posts: [-0.2] }, wheels: [-0.6, 0.62], r: 0.2,
  },
  heavy: {
    hull: [{ x: -1, y: 0.52, w: 0.96 }, { x: 0.5, y: 0.52, w: 0.96 }, { x: 0.52, y: 0.86, w: 0.98 }, { x: 0.86, y: 0.8, w: 0.96 }, { x: 0.98, y: 0.7, w: 0.9 }],
    sill: 0.24, waist: 0.55, cab: { base: [0.44, 0.78], roof: [0.44, 0.66], top: 1.42, inset: 0.08, posts: [] }, wheels: [-0.72, -0.42, 0.64], r: 0.26,
  },
};

const TYRE = 0x17171a, RIM = 0x8d9095, GLASS = 0x1d2833, TRIM = 0x232327;

export function drawnVehicle(kind: string, color: number, siren: boolean, rider: boolean, family: ArtFamily): THREE.BufferGeometry {
  if (kind === "bike") return bike(color, siren, rider, family);
  const f = FORMS[kind];
  if (!f) return buildVehicleGeometry(kind, color, siren, rider).scale(1.18, 1.18, 1.18);
  const b = new Builder();
  const [L, W] = vehicleSize(kind), l = L / 2, w = W / 2;
  const plain = family === "minimal";
  const shade = darken(color, 0.28);
  const quad = (a: P, c: P, d: P, e: P, col: number, glow = 0) => b.quad(a, c, d, e, col, glow);
  const wall = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, x2: number, y2: number, z2: number, x3: number, y3: number, z3: number, col: number, glow = 0) => {
    quad([x0, y0, z0], [x1, y1, z1], [x2, y2, z2], [x3, y3, z3], col, glow);
    quad([x1, y1, -z1], [x0, y0, -z0], [x3, y3, -z3], [x2, y2, -z2], col, glow);
  };
  const S = f.hull;
  for (let i = 0; i + 1 < S.length; i++) {
    const p = S[i]!, q = S[i + 1]!;
    const px = p.x * l, qx = q.x * l, pw = p.w * w, qw = q.w * w, pm = Math.min(f.waist, p.y - 0.03), qm = Math.min(f.waist, q.y - 0.03);
    wall(px, f.sill, pw * 0.93, qx, f.sill, qw * 0.93, qx, qm, qw, px, pm, pw, shade);
    wall(px, pm, pw, qx, qm, qw, qx, q.y, qw * 0.93, px, p.y, pw * 0.93, color);
    quad([px, p.y, pw * 0.93], [qx, q.y, qw * 0.93], [qx, q.y, -qw * 0.93], [px, p.y, -pw * 0.93], color);
  }
  const back = S[0]!, front = S[S.length - 1]!;
  const cap = (s: Station, dir: 1 | -1) => {
    const x = s.x * l, z = s.w * w * dir;
    quad([x, f.sill, z * 0.93], [x, f.sill, -z * 0.93], [x, s.y, -z * 0.93], [x, s.y, z * 0.93], shade);
  };
  cap(front, 1);
  cap(back, -1);
  quad([-l, f.sill, -w * 0.9], [l, f.sill, -w * 0.9], [l, f.sill, w * 0.9], [-l, f.sill, w * 0.9], TRIM);
  if (kind === "heavy") cargo(b, l, w, color, plain);
  const c = f.cab;
  if (c) {
    const yb = (x: number) => heightAt(S, x);
    const [b0, b1] = c.base, [r0, r1] = c.roof, zi = w * 0.9, zt = w * (1 - c.inset);
    const roof = kind === "heavy" ? color : lighten(color, plain ? 0.06 : 0.02);
    quad([b1 * l, yb(b1), zi], [b1 * l, yb(b1), -zi], [r1 * l, c.top, -zt], [r1 * l, c.top, zt], GLASS, GLOW.Glass);
    quad([b0 * l, yb(b0), -zi], [b0 * l, yb(b0), zi], [r0 * l, c.top, zt], [r0 * l, c.top, -zt], GLASS, GLOW.Glass);
    quad([r0 * l, c.top, zt], [r1 * l, c.top, zt], [r1 * l, c.top, -zt], [r0 * l, c.top, -zt], roof);
    const edges = [0, ...c.posts.map((p) => (p - b0) / (b1 - b0)), 1];
    const at = (t: number, top: boolean): P => (top ? [(r0 + (r1 - r0) * t) * l, c.top, zt] : [(b0 + (b1 - b0) * t) * l, yb(b0 + (b1 - b0) * t), zi]);
    const side = (t0: number, t1: number, y0: number, y1: number, out: number, col: number, glow: number) => {
      const lerp = (p: P, q: P, k: number): P => [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k, p[2] + (q[2] - p[2]) * k + out];
      const A = lerp(at(t0, false), at(t0, true), y0), B = lerp(at(t1, false), at(t1, true), y0), C = lerp(at(t1, false), at(t1, true), y1), D = lerp(at(t0, false), at(t0, true), y1);
      wall(A[0], A[1], A[2], B[0], B[1], B[2], C[0], C[1], C[2], D[0], D[1], D[2], col, glow);
    };
    side(0, 1, 0, 1, 0, color, 0);
    for (let i = 0; i + 1 < edges.length; i++) side(edges[i]! + 0.055, edges[i + 1]! - 0.055, 0.08, 0.86, 0.006, GLASS, GLOW.Glass);
    if (siren) {
      const x = ((r0 + r1) / 2) * l, y = c.top;
      b.box(x - 0.09, y, -zt * 0.8, x + 0.09, y + 0.09, -0.02, 0xd02a2a, GLOW.SirenA);
      b.box(x - 0.09, y, 0.02, x + 0.09, y + 0.09, zt * 0.8, 0x2a52e0, GLOW.SirenB);
    }
  }
  for (const wx of f.wheels) for (const s of [1, -1] as const) wheel(b, wx * l, w * 0.955 * s, f.r, s, plain);
  const fx = front.x * l, bx = back.x * l, fw = front.w * w * 0.93, bw = back.w * w * 0.93;
  if (!plain) {
    b.box(fx - 0.05, f.sill - 0.02, -fw, fx + 0.035, f.sill + 0.09, fw, TRIM);
    b.box(bx - 0.035, f.sill - 0.02, -bw, bx + 0.05, f.sill + 0.09, bw, TRIM);
    b.box(fx - 0.02, f.sill + 0.11, -fw * 0.42, fx + 0.012, front.y - 0.05, fw * 0.42, 0x101013);
    if (kind !== "heavy") for (const dx of c?.posts ?? []) for (const s of [1, -1]) b.box(dx * l - 0.006, f.sill + 0.06, s * w * 1.001 - 0.004, dx * l + 0.006, f.waist + 0.04, s * w * 1.001 + 0.004, darken(color, 0.6));
  }
  const ly = Math.max(f.sill + 0.12, front.y - 0.14), ry = Math.max(f.sill + 0.12, back.y - 0.13);
  for (const s of [1, -1]) {
    b.box(fx - 0.03, ly, s * fw * 0.72 - 0.085, fx + 0.02, ly + 0.09, s * fw * 0.72 + 0.085, 0xfff3d2, GLOW.Head);
    b.box(bx - 0.02, ry, s * bw * 0.72 - 0.095, bx + 0.03, ry + 0.08, s * bw * 0.72 + 0.095, 0xb3202a, GLOW.Tail);
  }
  const k = kind === "heavy" ? 1.2 : DRAWN_VEHICLE;
  return b.geometry().scale(k, k, k);
}

function bike(color: number, siren: boolean, rider: boolean, family: ArtFamily): THREE.BufferGeometry {
  const b = new Builder();
  const [L] = vehicleSize("bike"), l = L / 2, plain = family === "minimal";
  const r = 0.23, wx = l * 0.72;
  for (const x of [wx, -wx]) for (const s of [1, -1] as const) wheel(b, x, 0.02 * s, r, s, plain, 0.03);
  const bar = (x0: number, y0: number, x1: number, y1: number, z: number, t: number, col: number) => {
    const d = Math.hypot(x1 - x0, y1 - y0) || 1, nx = (-(y1 - y0) / d) * t, ny = ((x1 - x0) / d) * t;
    const side = (o: number, flip: boolean) => {
      const q: [P, P, P, P] = [[x0 - nx, y0 - ny, o], [x1 - nx, y1 - ny, o], [x1 + nx, y1 + ny, o], [x0 + nx, y0 + ny, o]];
      if (flip) b.quad(q[0], q[3], q[2], q[1], col);
      else b.quad(...q, col);
    };
    side(z + t, false);
    side(z - t, true);
    b.quad([x0 + nx, y0 + ny, z + t], [x1 + nx, y1 + ny, z + t], [x1 + nx, y1 + ny, z - t], [x0 + nx, y0 + ny, z - t], col);
    b.quad([x0 - nx, y0 - ny, z - t], [x1 - nx, y1 - ny, z - t], [x1 - nx, y1 - ny, z + t], [x0 - nx, y0 - ny, z + t], col);
  };
  const steel = plain ? 0x5a5d63 : 0x7f8388;
  for (const z of [0.07, -0.07]) {
    bar(wx, r, wx - 0.16, 0.68, z, 0.018, steel);
    bar(-wx, r, -0.06, 0.3, z, 0.02, TRIM);
    if (!plain) bar(-wx - 0.06, 0.2, 0.06, 0.2, z * 1.7, 0.022, steel);
  }
  b.box(-0.16, 0.18, -0.08, 0.16, 0.42, 0.08, plain ? 0x34363b : 0x44474c, 0, 0.01);
  b.box(-0.02, 0.42, -0.1, 0.34, 0.62, 0.1, color, 0, 0.035, 0.1, 0.04);
  b.box(-0.42, 0.46, -0.085, 0.0, 0.55, 0.085, 0x1b1b1e, 0, 0.02, 0.02, 0.03);
  b.box(-0.58, 0.48, -0.07, -0.36, 0.56, 0.07, color, 0, 0.02, 0, 0.08);
  b.box(wx - 0.19, 0.66, -0.24, wx - 0.15, 0.7, 0.24, TRIM);
  b.box(wx - 0.12, 0.56, -0.065, wx - 0.04, 0.68, 0.065, 0xfff3d2, GLOW.Head);
  b.box(-0.6, 0.5, -0.05, -0.57, 0.55, 0.05, 0xb3202a, GLOW.Tail);
  if (siren) b.box(-0.6, 0.58, -0.05, -0.5, 0.66, 0.05, 0x2a52e0, GLOW.SirenB);
  if (rider) {
    const coat = 0x2f3238, jeans = 0x2a3140;
    bar(-0.2, 0.6, 0.02, 0.98, 0, 0.12, coat);
    for (const z of [0.12, -0.12]) {
      bar(-0.16, 0.6, 0.16, 0.5, z, 0.055, jeans);
      bar(0.16, 0.5, 0.02, 0.24, z, 0.045, jeans);
      bar(0.0, 0.94, 0.16, 0.74, z * 1.15, 0.04, coat);
      bar(0.16, 0.74, wx - 0.17, 0.72, z * 1.4, 0.035, coat);
    }
    b.box(-0.06, 1.08, -0.085, 0.13, 1.28, 0.085, darken(color, 0.1), 0, 0.03, 0.03, 0.03);
    b.box(0.09, 1.12, -0.07, 0.135, 1.2, 0.07, 0x14161a);
  }
  return b.geometry().scale(1.34, 1.34, 1.34);
}

function heightAt(S: readonly Station[], x: number): number {
  for (let i = 0; i + 1 < S.length; i++) {
    const p = S[i]!, q = S[i + 1]!;
    if (x >= p.x && x <= q.x) return p.y + ((q.y - p.y) * (x - p.x)) / Math.max(1e-6, q.x - p.x);
  }
  return S[S.length - 1]!.y;
}

function wheel(b: Builder, x: number, z: number, r: number, side: 1 | -1, plain: boolean, thick = 0.05): void {
  const n = plain ? 14 : 12;
  const disc = (rad: number, off: number, col: number) => {
    for (let i = 0; i < n; i += 2) {
      const a = (k: number): P => [x + Math.cos((k / n) * Math.PI * 2) * rad, r + Math.sin((k / n) * Math.PI * 2) * rad, z + off * side];
      const q: [P, P, P, P] = [[x, r, z + off * side], a(i), a(i + 1), a(i + 2)];
      if (side > 0) b.quad(...q, col);
      else b.quad(q[0], q[3], q[2], q[1], col);
    }
  };
  if (thick > 0.04) disc(r * 1.2, 0.012, 0x0d0d0f);
  disc(r, thick, TYRE);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2, c = ((i + 1) / n) * Math.PI * 2;
    const p = (t: number, o: number): P => [x + Math.cos(t) * r, r + Math.sin(t) * r, z + o * side];
    if (side > 0) b.quad(p(a, -thick * 2), p(c, -thick * 2), p(c, thick), p(a, thick), TYRE);
    else b.quad(p(a, thick), p(c, thick), p(c, -thick * 2), p(a, -thick * 2), TYRE);
  }
  disc(r * (thick > 0.04 ? 0.6 : 0.74), thick + 0.006, plain ? 0x55585e : RIM);
  if (!plain) disc(r * 0.24, thick + 0.012, 0x3a3c40);
}

function cargo(b: Builder, l: number, w: number, color: number, plain: boolean): void {
  const c = mix(color, 0xc9c4b8, 0.55);
  b.box(-l * 0.98, 0.52, -w * 0.98, l * 0.38, 1.62, w * 0.98, c);
  if (plain) return;
  for (let i = 0; i < 6; i++) {
    const x = -l * 0.9 + (i * l * 1.2) / 5;
    for (const s of [1, -1]) b.box(x - 0.012, 0.58, s * w * 0.985 - 0.008, x + 0.012, 1.56, s * w * 0.985 + 0.008, darken(c, 0.35));
  }
  b.box(-l * 0.99, 0.5, -w, l * 0.39, 0.58, w, TRIM);
  b.box(-l * 0.985, 0.62, -0.01, -l * 0.975, 1.54, 0.01, darken(c, 0.6));
}
