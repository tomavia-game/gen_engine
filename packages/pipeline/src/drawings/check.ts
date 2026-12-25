import { boundsOf, drawingIssues, parsePath } from "@gen/design";
import { DRAWING_LIMITS, DRAWING_TOKENS, Drawing } from "@gen/spec";
import { clamp } from "../util/text";
import type { DrawingOut } from "./schema";

const HEX = /^#[0-9a-f]{6}$/i;
const n = (x: unknown, lo: number, hi: number, d: number) => (Number.isFinite(Number(x)) ? clamp(Number(x), lo, hi) : d);
const L = { ...DRAWING_LIMITS, stands: 10, slack: 0.03 };

export function settleDrawing(raw: DrawingOut): Drawing | null {
  const colors = Object.fromEntries((raw.colors ?? []).filter((c) => (DRAWING_TOKENS as readonly string[]).includes(c.token) && HEX.test(c.hex)).map((c) => [c.token, c.hex.toLowerCase()]));
  let left: number = L.total;
  const parts = (raw.parts ?? []).slice(0, L.parts).map((p) => {
    const shapes = (p.shapes ?? []).filter((s) => s.d && s.d.length <= L.path).slice(0, Math.min(L.shapes, left)).map((s) => ({ d: s.d.replace(/\s+/g, " ").trim(), fill: s.fill, shade: n(s.shade, -1, 1, 0), line: 0 }));
    left -= shapes.length;
    return { id: p.id, px: n(p.px, -L.size, L.size * 2, 0), py: n(p.py, -L.size, L.size * 2, 0), z: Math.round(n(p.z, -20, 20, 0)), shapes };
  }).filter((p) => p.shapes.length);
  const r = Drawing.safeParse({ v: 1, kind: raw.kind, w: n(raw.w, 10, L.size, 100), h: n(raw.h, 10, L.size, 120), tiles: n(raw.tiles, 0.3, 8, 1.6), colors, parts, by: "model" });
  return r.success ? standing(r.data) : null;
}

function standing(d: Drawing): Drawing {
  if (d.kind === "flyer") return d;
  const low = boundsOf(...d.parts.filter((p) => p.id !== "held" && p.id !== "glow").flatMap((p) => p.shapes.map((x) => parsePath(x.d)))).y1;
  return Number.isFinite(low) && low >= L.stands && Math.abs(low - d.h) > d.h * L.slack ? { ...d, h: Math.min(DRAWING_LIMITS.size, Math.ceil(low)) } : d;
}

export function issuesOf(raw: DrawingOut, d: Drawing | null, ground?: string): string[] {
  if (!d) return ["the drawing could not be read: every path needs only the letters M L H V C S Q T A Z and numbers, and every part needs a shape"];
  const lost = (raw.parts ?? []).reduce((a, p) => a + (p.shapes ?? []).filter((x) => (x.d ?? "").length > L.path).length, 0);
  return [...drawingIssues(d, ground), ...(lost ? [`${lost} path${lost === 1 ? " is" : "s are"} too long: at most ${L.path} characters each`] : [])];
}
