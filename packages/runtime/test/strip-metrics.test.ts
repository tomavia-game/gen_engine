import { describe, expect, it } from "vitest";
import { contrastIn, diffInside, edgeBands, edgeContrast, lumaQuantileDiff, ringAround, solidShape } from "../scripts/strip-metrics.mjs";

const img = (w: number, h: number, f: (x: number, y: number) => number) => {
  const data = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) data.set([f(x, y), f(x, y), f(x, y), 255], (y * w + x) * 4);
  return { w, h, data };
};
const square = (w: number, x0: number, x1: number) => {
  const m = new Uint8Array(w * w);
  for (let y = x0; y < x1; y++) for (let x = x0; x < x1; x++) m[y * w + x] = 1;
  return m;
};

describe("strip metrics", () => {
  it("rings a mask outside its box and stays in the image", () => {
    const m = square(40, 15, 25);
    const r = ringAround(m, 40, 40, 0.5);
    for (let p = 0; p < m.length; p++) if (m[p]) expect(r[p]).toBe(0);
    expect(r[10 * 40 + 10]).toBe(1);
    expect(r[0]).toBe(0);
    expect(ringAround(new Uint8Array(16), 4, 4).some((v) => v)).toBe(false);
  });
  it("measures a dark shape against brighter ground", () => {
    const m = square(40, 15, 25);
    const im = img(40, 40, (x, y) => (m[y * 40 + x] ? 30 : 90));
    const c = contrastIn(im, m, ringAround(m, 40, 40));
    expect(c.body).toBeCloseTo(30, 0);
    expect(c.ground).toBeCloseTo(90, 0);
    expect(c.contrast).toBeCloseTo(60, 0);
  });
  it("reads a smoke column's mean and dense part", () => {
    const region = new Uint8Array(100).fill(1);
    const bg = img(10, 10, () => 20);
    const sm = img(10, 10, (x) => (x < 2 ? 80 : 20));
    const d = lumaQuantileDiff(sm, bg, region);
    expect(d.mean).toBeCloseTo(12, 0);
    expect(d.p90).toBeCloseTo(60, 0);
    expect(lumaQuantileDiff(bg, bg, new Uint8Array(100))).toEqual({ mean: 0, p90: 0 });
  });
});

describe("outline metrics (husk at rest)", () => {
  it("keeps the largest part of a mask and fills its holes", () => {
    const w = 20;
    const m = square(w, 4, 14);
    m[8 * w + 8] = 0; // a hole
    m[1 * w + 18] = 1; // a speck
    const s = solidShape(m, w, w);
    expect(s[8 * w + 8]).toBe(1);
    expect(s[1 * w + 18]).toBe(0);
    expect(s.reduce((t, v) => t + v, 0)).toBe(100);
  });
  it("measures contrast across the outline in 2 px bands", () => {
    const w = 30;
    const m = square(w, 10, 20);
    const im = img(w, w, (x, y) => (m[y * w + x] ? (x < 12 || x >= 18 || y < 12 || y >= 18 ? 200 : 40) : 50));
    const e = edgeContrast(im, m, w, w, 2);
    expect(e.inside).toBeCloseTo(200, 0);
    expect(e.outside).toBeCloseTo(50, 0);
    expect(e.contrast).toBeCloseTo(150, 0);
    const { inside, outside } = edgeBands(m, w, w, 2);
    expect(inside.reduce((t, v) => t + v, 0)).toBe(100 - 36);
    expect(outside.reduce((t, v) => t + v, 0)).toBe(14 * 14 - 100);
  });
  it("differs two images inside a mask only", () => {
    const w = 10;
    const m = square(w, 2, 4);
    const a = img(w, w, () => 100), b = img(w, w, (x, y) => (m[y * w + x] ? 130 : 0));
    expect(diffInside(a, b, m)).toEqual({ luma: 30, rgb: 90, px: 4 });
  });
});

describe("solidShape with a seed point", () => {
  it("keeps the part nearest the seed, not the largest (a van parked beside the husk)", () => {
    const w = 30;
    const m = new Uint8Array(w * w);
    for (let y = 2; y < 6; y++) for (let x = 2; x < 6; x++) m[y * w + x] = 1; // the husk, small
    for (let y = 10; y < 28; y++) for (let x = 10; x < 28; x++) m[y * w + x] = 1; // the van, large
    const big = solidShape(m, w, w);
    expect(big[20 * w + 20]).toBe(1);
    expect(big[3 * w + 3]).toBe(0);
    const near = solidShape(m, w, w, { x: 4, y: 4 });
    expect(near[3 * w + 3]).toBe(1);
    expect(near[20 * w + 20]).toBe(0);
    expect(near.reduce((t, v) => t + v, 0)).toBe(16);
    // A seed outside both parts: the nearer one.
    expect(solidShape(m, w, w, { x: 7, y: 7 })[3 * w + 3]).toBe(1);
    // A speck of the husk's edge nearer the point than its body: the larger part within reach wins.
    m[7 * w + 4] = 1;
    expect(solidShape(m, w, w, { x: 4, y: 8 }).reduce((t, v) => t + v, 0)).toBe(1);
    const reach = solidShape(m, w, w, { x: 4, y: 8, r: 4 });
    expect(reach[3 * w + 3]).toBe(1);
    expect(reach[20 * w + 20]).toBe(0);
    // Reach wide enough to take the van in: the van is larger.
    expect(solidShape(m, w, w, { x: 4, y: 8, r: 7 })[20 * w + 20]).toBe(1);
  });
});
