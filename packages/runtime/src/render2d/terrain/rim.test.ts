import { GpuGraphicsContext, Graphics, buildContextBatches } from "pixi.js";
import { describe, expect, it } from "vitest";
import { T } from "../context";
import { drawWallRim, rimDepth } from "./rim";

const map = (rows: string[]) => ({ w: rows[0]!.length, h: rows.length, mass: Uint8Array.from(rows.join(""), (c) => Number(c === "#")) });

function layers(rows: string[]) {
  const { w, h, mass } = map(rows);
  const g = new Graphics();
  drawWallRim(g, w, h, mass, 0x2a1a3a);
  const gpu = new GpuGraphicsContext();
  buildContextBatches(g.context, gpu);
  const { vertices, indices } = gpu.geometryData;
  const at = (batch: (typeof gpu.batches)[number], i: number) => {
    const k = indices[batch.indexOffset + i]!;
    return { x: vertices[k * 2]! / T, y: vertices[k * 2 + 1]! / T };
  };
  return gpu.batches.map((b) => {
    const points = Array.from({ length: b.indexSize }, (_, i) => at(b, i));
    let area = 0;
    for (let i = 0; i < points.length; i += 3) {
      const [p, q, r] = [points[i]!, points[i + 1]!, points[i + 2]!];
      area += Math.abs((q.x - p.x) * (r.y - p.y) - (r.x - p.x) * (q.y - p.y)) / 2;
    }
    return { points, area, alpha: b.alpha };
  });
}

function strays(rows: string[]): number {
  const { w, h, mass } = map(rows);
  const near = (x: number, y: number) =>
    [-0.2, 0.2].some((dx) => [-0.2, 0.2].some((dy) => {
      const cx = Math.floor(x + dx), cy = Math.floor(y + dy);
      return cx >= 0 && cy >= 0 && cx < w && cy < h && mass[cy * w + cx] === 1;
    }));
  return layers(rows).flatMap((l) => l.points).filter((p) => !near(p.x, p.y)).length;
}

const cells = (rows: string[]) => rows.join("").split("#").length - 1;

const open = (n: number, clump: string[]) => {
  const w = clump[0]!.length + 2 * n;
  const pad = Array.from({ length: n }, () => ".".repeat(w));
  return [...pad, ...clump.map((r) => ".".repeat(n) + r + ".".repeat(n)), ...pad];
};

const CLUMPS: Record<string, string[]> = {
  "one cell": ["#"],
  "a cross": [".#.", "###", ".#."],
  "a one-cell row": ["####"],
  "a two by three clump": ["##", "##", "##"],
  "a tree line with a one-cell spur": ["########", "########", "########", "########", "########", "########", "########", "########", "..#.....", "..#....."],
  "a mass around open ground": ["#######", "#.....#", "#.....#", "#.....#", "#######"],
};

describe("how deep a wall cell lies in its own mass", () => {
  it("counts from the outer edge only, up to four cells, and is 0 beyond", () => {
    const { w, h, mass } = map(open(1, Array.from({ length: 11 }, () => "#".repeat(11))));
    const depth = rimDepth(w, h, mass);
    expect(Array.from(depth.slice(6 * w, 7 * w))).toEqual([0, 1, 2, 3, 4, 0, 0, 0, 4, 3, 2, 1, 0]);
  });

  it("leaves the inner edge of a mass around open ground without a rim, and gives the clump standing there its own", () => {
    const wide = "#".repeat(21);
    const rows = Array.from({ length: 21 }, (_, y) => (y < 7 || y > 13 ? wide : y === 10 ? "#######...#...#######" : "#######.......#######"));
    const { w, h, mass } = map(rows);
    const depth = rimDepth(w, h, mass);
    expect(Array.from(depth.slice(10 * w, 11 * w))).toEqual([1, 2, 3, 4, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 4, 3, 2, 1]);
  });
});

describe("the shaded rim of a wall mass", () => {
  for (const [name, clump] of Object.entries(CLUMPS)) {
    it(`stays on the mass and shades no spot twice in one layer: ${name}`, () => {
      const rows = open(5, clump);
      expect(strays(rows)).toBe(0);
      const drawn = layers(rows);
      expect(drawn).toHaveLength(3);
      for (const l of drawn) expect(l.area).toBeLessThanOrEqual(cells(rows) + 0.5);
    });
  }

  it("keeps a large tree line darkest at its edge and clear in the middle", () => {
    const rows = open(5, Array.from({ length: 14 }, () => "#".repeat(20)));
    const drawn = layers(rows);
    const areas = drawn.map((l) => l.area);
    expect(areas[0]).toBeGreaterThan(areas[1]!);
    expect(areas[1]).toBeGreaterThan(areas[2]!);
    expect(areas[2]).toBeGreaterThan(50);
    expect(areas[0]).toBeLessThan(20 * 14 * 0.8);
  });
});
