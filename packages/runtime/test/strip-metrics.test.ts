import { describe, expect, it } from "vitest";
import { contrastIn, lumaQuantileDiff, ringAround } from "../scripts/strip-metrics.mjs";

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
