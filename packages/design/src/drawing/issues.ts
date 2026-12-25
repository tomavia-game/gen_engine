import { Drawing, type DrawingPartId } from "@gen/spec";
import { boundsOf, parsePath, polygons } from "./path";
import { TOKEN_HEX } from "./inker";
import { contrast, lumaOf } from "./tint";

export const DRAWING_CHECK = { margin: 0.16, feet: 0.05, minFill: 0.05, maxFill: 0.82, minContrast: 0.1, headShare: 0.24, figureShapes: 10, grid: 48 } as const;

const FIGURE_PARTS: readonly DrawingPartId[] = ["body", "head", "arm_back", "arm_front", "leg_back", "leg_front"];
const BEAST_PARTS: readonly DrawingPartId[] = ["body", "head", "leg_back", "leg_front"];
const FLYER_PARTS: readonly DrawingPartId[] = ["body", "wing_back", "wing_front"];

function inside(rings: readonly (readonly (readonly [number, number])[])[], x: number, y: number): boolean {
  let n = 0;
  for (const ring of rings)
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [ax, ay] = ring[i]!, [bx, by] = ring[j]!;
      if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) n += by > ay ? 1 : -1;
    }
  return n !== 0;
}

export function drawingIssues(raw: unknown, ground?: string): string[] {
  const read = Drawing.safeParse(raw);
  if (!read.success) return read.error.issues.slice(0, 6).map((i) => `${i.path.join(".") || "drawing"}: ${i.message}`);
  const d = read.data, C = DRAWING_CHECK, out: string[] = [];
  const need = d.kind === "figure" ? FIGURE_PARTS : d.kind === "beast" ? BEAST_PARTS : d.kind === "flyer" ? FLYER_PARTS : [];
  const ids = d.parts.map((p) => p.id);
  const missing = need.filter((id) => !ids.includes(id));
  if (missing.length) out.push(`a ${d.kind} needs these parts too: ${missing.join(", ")}`);
  const twice = ids.find((id, i) => ids.indexOf(id) !== i);
  if (twice) out.push(`part ${twice} is there twice; put its shapes in one part`);
  const mx = d.w * C.margin, my = d.h * C.margin;
  const shapes = d.parts.flatMap((p) => p.shapes.map((s) => ({ p, s, path: parsePath(s.d) })));
  const drawn = shapes.filter((x) => x.p.id !== "held" && x.p.id !== "glow" && x.path.length > 3);
  if (!drawn.length) return [...out, "nothing is drawn"];
  for (const p of d.parts) {
    const b = boundsOf(...p.shapes.map((s) => parsePath(s.d)));
    if (p.id === "held") continue;
    if (b.x0 < -mx || b.y0 < -my || b.x1 > d.w + mx || b.y1 > d.h + my) out.push(`part ${p.id} leaves the ${d.w} by ${d.h} box: it covers x ${Math.round(b.x0)} to ${Math.round(b.x1)}, y ${Math.round(b.y0)} to ${Math.round(b.y1)}`);
    const reach = Math.max(6, (b.x1 - b.x0 + b.y1 - b.y0) * 0.3);
    if (p.id !== "glow" && (p.px < b.x0 - reach || p.px > b.x1 + reach || p.py < b.y0 - reach || p.py > b.y1 + reach)) out.push(`the pivot of ${p.id} (${p.px}, ${p.py}) is far from its shapes; put it at the joint`);
  }
  const all = boundsOf(...drawn.map((x) => x.path));
  if (d.kind !== "flyer" && Math.abs(all.y1 - d.h) > d.h * C.feet) out.push(`the lowest point is y ${Math.round(all.y1)}; it must stand on y ${d.h}`);
  if (all.y1 - all.y0 < d.h * 0.7 && d.kind !== "thing" && d.kind !== "place") out.push(`it is only ${Math.round(all.y1 - all.y0)} high in a box of ${d.h}; fill the height`);
  if (d.kind === "figure") {
    const h = d.parts.find((p) => p.id === "head");
    if (h) {
      const b = boundsOf(...h.shapes.filter((s) => s.fill === "skin" || s.fill === "metal").concat(h.shapes.slice(0, 1)).map((s) => parsePath(s.d)));
      const share = (b.y1 - b.y0) / Math.max(1, all.y1 - all.y0);
      if (share > C.headShare) out.push(`the head is ${Math.round(share * 100)}% of the height; an adult's is about 14%`);
    }
    if (drawn.length < C.figureShapes) out.push(`only ${drawn.length} shapes; give clothing, hair, face and boots their own shapes`);
  }
  const rings = drawn.map((x) => polygons(x.path));
  let hit = 0;
  const weight = new Map<string, number>();
  for (let y = 0; y < C.grid; y++)
    for (let x = 0; x < C.grid; x++) {
      const px = ((x + 0.5) / C.grid) * d.w, py = ((y + 0.5) / C.grid) * d.h;
      let top: string | null = null;
      for (const [i, r] of rings.entries()) if (inside(r, px, py)) {
        const s = drawn[i]!.s;
        top = d.colors[s.fill] ?? TOKEN_HEX[s.fill];
      }
      if (!top) continue;
      hit++;
      weight.set(top, (weight.get(top) ?? 0) + 1);
    }
  const fill = hit / (C.grid * C.grid);
  if (fill < C.minFill) out.push(`the shapes cover ${Math.round(fill * 100)}% of the box; it will not be seen at game size`);
  if (fill > C.maxFill) out.push(`the shapes cover ${Math.round(fill * 100)}% of the box; it is a block with no outline to recognise`);
  if (hit && ground) {
    let l = 0;
    for (const [c, n] of weight) l += (Math.abs(lumaOf(c) - lumaOf(ground)) * n) / hit;
    const main = [...weight].sort((a, b) => b[1] - a[1])[0]!;
    if (l < C.minContrast && contrast(main[0], ground) < C.minContrast) out.push(`its colours are as light as the ground (${ground}); make the largest shapes lighter or darker`);
  }
  if (weight.size < 2 && d.kind === "figure") out.push("it is all one colour");
  return out.slice(0, 8);
}
