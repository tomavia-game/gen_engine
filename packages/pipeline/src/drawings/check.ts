import { DRAWING_LIMITS, DRAWING_TOKENS, Drawing, type DrawingKind } from "@gen/spec";
import { late } from "../compile/idea/late";
import { clamp } from "../util/text";
import type { DrawingOut } from "./schema";

const NEEDS: Partial<Record<DrawingKind, readonly string[]>> = {
  figure: ["body", "head", "arm_front", "arm_back", "leg_front", "leg_back"],
  beast: ["body", "head", "leg_front", "leg_back"],
  flyer: ["body"], machine: ["body"], blob: ["body"], thing: ["body"], place: ["body"],
};
const HEX = /^#[0-9a-f]{6}$/i;
const n = (x: unknown, lo: number, hi: number, d: number) => (Number.isFinite(Number(x)) ? clamp(Number(x), lo, hi) : d);
const L = DRAWING_LIMITS;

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
  const low = d.kind === "flyer" ? undefined : boundsOf(d)?.y1;
  return low !== undefined && low >= 10 && low < d.h * 0.96 ? { ...d, h: Math.ceil(low) } : d;
}

export function issuesOf(raw: DrawingOut, d: Drawing | null, ground?: string): string[] {
  if (!d) return ["the drawing could not be read: every path needs only the letters M L H V C S Q T A Z and numbers, and every part needs a shape"];
  if (late.drawingIssues) return [...late.drawingIssues(d, ground)];
  const out: string[] = [];
  const has = new Set<string>(d.parts.map((p) => p.id));
  const missing = (NEEDS[d.kind] ?? []).filter((id) => !has.has(id));
  if (missing.length) out.push(`a ${d.kind} also needs ${missing.join(", ")}`);
  const lost = (raw.parts ?? []).reduce((a, p) => a + (p.shapes ?? []).filter((s) => (s.d ?? "").length > L.path).length, 0);
  if (lost) out.push(`${lost} path${lost === 1 ? " is" : "s are"} too long: at most ${L.path} characters each`);
  const box = boundsOf(d);
  if (!box) out.push("no shape has coordinates");
  else {
    if (box.x1 - box.x0 < d.w * 0.15 || box.y1 - box.y0 < d.h * 0.5) out.push("the drawing fills too little of its sheet");
    if (box.x0 < -d.w * 0.3 || box.x1 > d.w * 1.3 || box.y0 < -d.h * 0.2 || box.y1 > d.h * 1.15) out.push("shapes lie outside the sheet; use absolute commands");
  }
  if (!d.parts.some((p) => p.shapes.some((s) => /z/i.test(s.d)))) out.push("close the shapes with Z");
  if (Object.keys(d.colors).length < 3) out.push("name at least three colours");
  return out;
}

function boundsOf(d: Drawing): { x0: number; y0: number; x1: number; y1: number } | null {
  const b = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
  for (const p of d.parts) for (const s of p.shapes) for (const m of s.d.matchAll(/([MLQCST])([^A-Za-z]*)/g)) {
    const nums = (m[2]!.match(/-?\d*\.?\d+(?:e-?\d+)?/gi) ?? []).map(Number);
    for (let i = 0; i + 1 < nums.length; i += 2) {
      b.x0 = Math.min(b.x0, nums[i]!); b.x1 = Math.max(b.x1, nums[i]!);
      b.y0 = Math.min(b.y0, nums[i + 1]!); b.y1 = Math.max(b.y1, nums[i + 1]!);
    }
  }
  return Number.isFinite(b.x0) && Number.isFinite(b.y0) ? b : null;
}
