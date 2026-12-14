import { describe, expect, it } from "vitest";
import type { Raster } from "@gen/assets";
import {
  borderClearShare, clearShare, colorHistogram, colorSetDistance, complexity, complexityScore, distinctColors, edgeDensity,
  histogramDistance, hsvBin, hsvHistogram, luminanceEntropy, meanPairwise, mixHistograms, relativeSpread, scaleTo,
} from "./image";

type Px = [number, number, number, number];

/** A raster from rows of RGBA pixels. */
const raster = (rows: Px[][]): Raster => {
  const h = rows.length, w = rows[0]!.length;
  const data = new Uint8Array(w * h * 4);
  rows.forEach((row, y) => row.forEach((p, x) => data.set(p, (y * w + x) * 4)));
  return { w, h, data };
};
const K: Px = [0, 0, 0, 255], W: Px = [255, 255, 255, 255], T: Px = [0, 0, 0, 0];
const fill = (w: number, h: number, f: (x: number, y: number) => Px) => raster(Array.from({ length: h }, (_, y) => Array.from({ length: w }, (_, x) => f(x, y))));

describe("edge density", () => {
  it("counts the two columns either side of a black-white step and nothing on flat ground", () => {
    expect(edgeDensity(fill(4, 3, (x) => (x < 2 ? K : W)))).toBe(0.5);
    expect(edgeDensity(fill(5, 5, () => W))).toBe(0);
  });

  it("ignores the outline against transparent ground and transparent pixels", () => {
    // A white square on transparency: no drawn detail inside, so no edge.
    expect(edgeDensity(fill(6, 6, (x, y) => (x > 1 && x < 4 && y > 1 && y < 4 ? W : T)))).toBe(0);
    expect(edgeDensity(fill(3, 3, () => T))).toBe(0);
  });

  it("ignores steps below the threshold", () => {
    const g = (v: number): Px => [v, v, v, 255];
    expect(edgeDensity(fill(4, 2, (x) => (x < 2 ? g(100) : g(110))))).toBe(0);
  });
});

describe("colours and entropy", () => {
  it("counts colours after 5-bit quantising and skips transparent pixels", () => {
    expect(distinctColors(raster([[[0, 0, 0, 255], [7, 7, 7, 255]], [[8, 0, 0, 255], [255, 255, 255, 0]]]))).toBe(2);
    expect(distinctColors(raster([[[0, 0, 0, 255], [7, 7, 7, 255], [8, 0, 0, 255], [255, 255, 255, 255]]]))).toBe(3);
  });

  it("gives one bit for half black, half white and none for one colour", () => {
    expect(luminanceEntropy(fill(4, 2, (x) => (x < 2 ? K : W)))).toBeCloseTo(1, 10);
    expect(luminanceEntropy(fill(3, 3, () => W))).toBe(0);
    expect(luminanceEntropy(fill(2, 2, (x) => (x ? W : T)))).toBe(0);
  });

  it("combines the three into a fixed 0..1 score", () => {
    expect(complexityScore(0, 0, 0)).toBe(0);
    expect(complexityScore(1, 32767, 8)).toBe(1);
    expect(complexityScore(0.3, 1, 4)).toBeCloseTo((0.3 + 1 / 15 + 0.5) / 3, 10);
    const c = complexity(fill(4, 3, (x) => (x < 2 ? K : W)));
    expect(c).toEqual({ edgeDensity: 0.5, colors: 2, entropy: 1, complexity: complexityScore(0.5, 2, 1) });
  });
});

describe("histograms", () => {
  it("normalises colour histograms and measures total variation", () => {
    const a = colorHistogram(fill(2, 2, () => K)), b = colorHistogram(fill(2, 2, () => W));
    expect(a.reduce((s, v) => s + v, 0)).toBe(1);
    expect(histogramDistance(a, a)).toBe(0);
    expect(histogramDistance(a, b)).toBe(1);
    expect(histogramDistance(a, colorHistogram(fill(2, 2, (x) => (x ? W : K))))).toBe(0.5);
    expect(colorHistogram(fill(2, 2, () => T)).every((v) => v === 0)).toBe(true);
  });

  it("bins hue, saturation and value, with greys apart", () => {
    expect(hsvBin(255, 0, 0)).toBe(5); // hue 0, saturated, bright
    expect(hsvBin(0, 0, 255)).toBe((8 * 2 + 1) * 3 + 2); // hue 240
    expect(hsvBin(20, 20, 20)).toBe(72);
    expect(hsvBin(255, 255, 255)).toBe(74);
    const h = hsvHistogram(fill(2, 1, (x) => (x ? [255, 0, 0, 255] : W)));
    expect(h[5]).toBe(0.5);
    expect(h[74]).toBe(0.5);
    expect([...mixHistograms([h, hsvHistogram(fill(1, 1, () => W))])][74]).toBe(0.75);
  });

  it("measures how far a colour set strays from another", () => {
    expect(colorSetDistance(["#102030"], ["#ffffff", "#102030"])).toBe(0);
    expect(colorSetDistance(["#000000"], ["#ffffff"])).toBeCloseTo(1, 10);
    expect(colorSetDistance([], [])).toBe(0);
    expect(colorSetDistance(["#000000"], [])).toBe(1);
  });
});

describe("background and spread helpers", () => {
  it("measures clear shares of the border and of a box", () => {
    const img = fill(10, 10, (x, y) => (x === 0 && y === 0 ? K : x > 3 && x < 6 && y > 3 && y < 6 ? W : T));
    // Border ring of one pixel: 36 pixels, one opaque.
    expect(borderClearShare(img, 0.1)).toBeCloseTo(35 / 36, 10);
    expect(clearShare(img, { x: 4, y: 4, w: 2, h: 2 })).toBe(0);
    expect(clearShare(img, { x: 0, y: 0, w: 2, h: 2 })).toBe(0.75);
  });

  it("computes relative spread and pairwise means", () => {
    expect(relativeSpread([10, 8, 5])).toBe(0.5);
    expect(relativeSpread([3])).toBe(0);
    expect(meanPairwise([1, 2, 4], (a, b) => Math.abs(a - b))).toBe(2);
  });

  it("scales to an exact side, up or down", async () => {
    const img = fill(4, 2, () => W);
    expect(await scaleTo(img, 8)).toMatchObject({ w: 8, h: 4 });
    expect(await scaleTo(img, 1, "h")).toMatchObject({ w: 2, h: 1 });
    expect(await scaleTo(img, 4)).toBe(img);
  });
});
