import type { Drawing, DrawingPart, DrawingPartId, DrawingShape, DrawingToken } from "@gen/spec";

export const S = (fill: DrawingToken, d: string, shade = 0, line = 0): DrawingShape => ({ fill, d, shade: Math.max(-1, Math.min(1, Math.round(shade * 100) / 100)), line });

export const part = (id: DrawingPartId, px: number, py: number, z: number, shapes: (DrawingShape | null | false | undefined)[]): DrawingPart => ({
  id, px: Math.round(px * 10) / 10, py: Math.round(py * 10) / 10, z, shapes: shapes.filter((s): s is DrawingShape => !!s).slice(0, 24),
});

export function drawing(kind: Drawing["kind"], w: number, h: number, tiles: number, colors: Drawing["colors"], parts: (DrawingPart | null | false)[], hold?: Drawing["hold"]): Drawing {
  const kept = parts.filter((p): p is DrawingPart => !!p && p.shapes.length > 0).slice(0, 14);
  return { v: 1, kind, w, h, tiles: Math.round(tiles * 100) / 100, colors, parts: kept, by: "code", ...(hold ? { hold } : {}) };
}
