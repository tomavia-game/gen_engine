import type { Drawing, DrawingToken } from "@gen/spec";
import type { Op, Pic } from "./pic";
import type { PoseName, Take } from "./pose";
import { boundsOf, type Path } from "./path";
import { posed, rigOf, type Posed, type Rig } from "./rig";
import { blend, lift, lumaOf, sink } from "./tint";
import { gradeOf, type Tones } from "./tones";

export const TOKEN_HEX: Record<DrawingToken, string> = {
  dark: "#24201e", light: "#ddd3c0", skin: "#b98a68", hair: "#33261f", cloth: "#5a5348", cloth2: "#3a3833", metal: "#8b8f92", wood: "#6d4c33", accent: "#c4492b", glow: "#ffd98a",
};

export const LIGHT = { x: 0.56, y: -0.83 } as const;

const SHINE: Partial<Record<DrawingToken, number>> = { metal: 1.5, skin: 0.9, hair: 0.7, cloth: 0.7, cloth2: 0.7, light: 0.5, dark: 0.6, wood: 0.7, accent: 0.7 };

export interface InkOptions {
  scale?: number;
  quiet?: boolean;
  outline?: number;
}

const rigs = new WeakMap<Drawing, Rig>();
export function rigFor(d: Drawing): Rig {
  let r = rigs.get(d);
  if (!r) rigs.set(d, (r = rigOf(d)));
  return r;
}

const hexFor = (d: Drawing, tok: DrawingToken): string => d.colors[tok] ?? TOKEN_HEX[tok];

export function inkDrawing(d: Drawing, t: Tones, pose: PoseName = "idle", u = 0, take: Partial<Take> = {}, o: InkOptions = {}): Pic & { posed: Posed } {
  const p = posed(rigFor(d), pose, u, take);
  const unit = Math.max(d.h, d.w * 0.7) / 120;
  const ops: Op[] = [];
  const outline = (o.outline ?? (t.family === "ink" ? 1.5 + t.line * 1.6 : t.family === "grit" ? 0.5 + t.line * 1.6 : 0)) * unit;
  if (outline > 0) for (const s of p.shapes) if (s.part !== "glow" && s.shape.fill !== "glow") ops.push({ p: s.path, fill: t.dark, stroke: t.dark, w: outline * 2 });
  for (const s of p.shapes) {
    const tok = s.shape.fill;
    let c = gradeOf(t, hexFor(d, tok), tok, s.shape.shade);
    if (tok === "glow") {
      const b = boundsOf(s.path);
      const r = Math.min(26 * unit, Math.min(b.x1 - b.x0, b.y1 - b.y0));
      ops.push({ p: s.path, fill: c, stroke: c, w: r * 0.55, a: 0.22 });
      ops.push({ p: s.path, fill: c });
      ops.push({ p: s.path, dx: 0, dy: 0, fill: "#ffffff", a: 0.35 });
      continue;
    }
    if (s.part === "glow") {
      ops.push({ p: s.path, fill: c });
      continue;
    }
    if (s.far) c = blend(c, t.dark, t.family === "ink" ? 0.6 : t.family === "grit" ? 0.42 : 0.3);
    shadeShape(ops, t, s.path, c, tok, s.far, unit);
    if (s.shape.line > 0) ops.push({ p: s.path, stroke: t.dark, w: s.shape.line * unit, a: t.family === "minimal" ? 0.35 : 0.8 });
  }
  return { w: d.w, h: d.h, ops, posed: p };
}

export function shadeShape(ops: Op[], t: Tones, path: Path, c: string, tok: DrawingToken | null, far: boolean, unit: number): void {
  const b = boundsOf(path);
  const m = Math.min(b.x1 - b.x0, b.y1 - b.y0);
  ops.push({ p: path, fill: c });
  if (m < 2.2 * unit) return;
  const shine = tok ? SHINE[tok] ?? 0.7 : 0.7;
  if (t.family === "ink") {
    const k = Math.min(9 * unit, m * (far ? 0.7 : 0.46));
    const dark = lumaOf(c) < 0.12;
    if (!dark) ops.push({ p: path, dx: LIGHT.x * k, dy: LIGHT.y * k * 0.55, fill: t.dark, clip: path, cut: true });
    const rim = Math.min(1.5 * unit, m * 0.13);
    if (!far && m > 5 * unit) ops.push({ p: path, dx: -LIGHT.x * rim, dy: -LIGHT.y * rim, fill: dark ? blend(t.dark, t.light, 0.5) : lift(c, 0.5), clip: path, cut: true, a: dark ? 0.8 : 0.9 });
    return;
  }
  if (t.family === "minimal") {
    if (!far) ops.push({ p: path, dx: LIGHT.x * m * 0.5, dy: LIGHT.y * m * 0.16, fill: sink(blend(c, t.dark, 0.16), 0.03), clip: path, cut: true });
    return;
  }
  const k = Math.min(7.5 * unit, m * 0.4);
  ops.push({ p: path, dx: LIGHT.x * k, dy: LIGHT.y * k * 0.6, fill: blend(sink(c, 0.42), t.shade, 0.35), clip: path, cut: true, a: 0.92 });
  if (far) return;
  const hi = Math.min(2 * unit, m * 0.15);
  ops.push({ p: path, dx: -LIGHT.x * hi, dy: -LIGHT.y * hi, fill: blend(c, t.key, 0.32 * shine), clip: path, cut: true, a: 0.95 });
}
