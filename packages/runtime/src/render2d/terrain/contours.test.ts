import { describe, expect, it } from "vitest";
import { mergeRects, roundLoop, signedArea, toShapes, traceLoops } from "./contours";

const grid = (rows: string[]) => ({
  w: rows[0]!.length,
  h: rows.length,
  at: (x: number, y: number) => rows[y]![x] === "#",
});

describe("traceLoops", () => {
  it("traces a block as one clockwise loop with four corners", () => {
    const g = grid(["....", ".##.", ".##.", "...."]);
    const loops = traceLoops(g.w, g.h, g.at);
    expect(loops).toHaveLength(1);
    expect(loops[0]).toHaveLength(4);
    expect(signedArea(loops[0]!)).toBe(4);
  });

  it("finds holes and assigns them to their outer shape", () => {
    const g = grid(["#####", "#...#", "#...#", "#####"]);
    const shapes = toShapes(traceLoops(g.w, g.h, g.at));
    expect(shapes).toHaveLength(1);
    expect(shapes[0]!.holes).toHaveLength(1);
    expect(signedArea(shapes[0]!.holes[0]!)).toBe(-6);
  });

  it("keeps diagonal neighbours as separate loops", () => {
    const g = grid(["#.", ".#"]);
    const loops = traceLoops(g.w, g.h, g.at);
    expect(loops).toHaveLength(2);
    for (const l of loops) expect(signedArea(l)).toBe(1);
  });

  it("rounds corners without crossing edges", () => {
    const g = grid(["###", "###"]);
    const loop = traceLoops(g.w, g.h, g.at)[0]!;
    const r = roundLoop(loop, 0.3, 3);
    expect(r.length).toBe(16);
    expect(signedArea(r)).toBeGreaterThan(5.8);
    expect(signedArea(r)).toBeLessThan(6);
  });
});

describe("mergeRects", () => {
  it("covers every cell exactly once", () => {
    const g = grid(["##..", "##.#", "...#"]);
    const rects = mergeRects(g.w, g.h, g.at);
    const area = rects.reduce((s, r) => s + r.w * r.h, 0);
    expect(area).toBe(6);
    expect(rects).toHaveLength(2);
  });
});
