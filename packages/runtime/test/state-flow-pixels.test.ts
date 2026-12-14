import { describe, expect, it } from "vitest";
import { axisDeltaDeg, calibrate, changedPct, changedPctIn, clipMask, meanAbsDiffIn, smokeRegion, diffMask, luminance, maskBox, meanAbsDiff, principalAxis } from "../scripts/pixels.mjs";

const img = (w: number, h: number, f: (x: number, y: number) => [number, number, number]) => {
  const data = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const [r, g, b] = f(x, y);
      data.set([r, g, b, 255], (y * w + x) * 4);
    }
  return { w, h, data };
};
/** A filled bar of length 30 and width 6 through the centre of a 64 by 64 image at `deg`. */
const bar = (deg: number) => {
  const a = (deg * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a);
  return img(64, 64, (x, y) => {
    const dx = x - 32, dy = y - 32;
    const u = dx * c + dy * s, v = -dx * s + dy * c;
    return Math.abs(u) <= 15 && Math.abs(v) <= 3 ? [200, 40, 40] : [20, 20, 20];
  });
};
const black = img(64, 64, () => [20, 20, 20]);

describe("state flow pixel measures", () => {
  it("mean absolute difference is per channel and zero for the same image", () => {
    const a = img(4, 4, () => [10, 20, 30]);
    const b = img(4, 4, () => [13, 26, 39]);
    expect(meanAbsDiff(a, a)).toBe(0);
    expect(meanAbsDiff(a, b)).toBeCloseTo(6);
    expect(meanAbsDiff({ ...a, data: Buffer.from(a.data).toString("base64") }, b)).toBeCloseTo(6);
  });
  it("luminance reads a box", () => {
    const a = img(10, 10, (x) => (x < 5 ? [0, 0, 0] : [255, 255, 255]));
    expect(luminance(a, { x: 0, y: 0, w: 5, h: 10 })).toBe(0);
    expect(luminance(a, { x: 5, y: 0, w: 5, h: 10 })).toBeCloseTo(255);
  });
  it("finds the principal axis of a bar from a difference mask", () => {
    for (const deg of [0, 30, 90, 135]) {
      const m = diffMask(bar(deg), black);
      const p = principalAxis(m, 64);
      expect(axisDeltaDeg(p.angle, (deg * Math.PI) / 180)).toBeLessThan(3);
      expect(p.elong).toBeGreaterThan(3);
    }
    expect(axisDeltaDeg(0, Math.PI - 0.01)).toBeLessThan(1);
    expect(axisDeltaDeg(0, Math.PI / 2)).toBeCloseTo(90);
  });
  it("calibrates a threshold between noise and the smallest real difference", () => {
    const c = calibrate(0.5, 8);
    expect(c.ok).toBe(true);
    expect(c.thr).toBeGreaterThan(0.5);
    expect(c.thr).toBeLessThan(8);
    expect(calibrate(3, 4).ok).toBe(false);
  });
  it("clips a mask to the box of another, so smoke above a body does not turn its axis", () => {
    const body = diffMask(bar(0), black);
    const box = maskBox(body, 64)!;
    expect(box).toEqual({ x: 17, y: 29, w: 31, h: 7 });
    // A tall plume above the bar turns the raw axis upright; clipped to the body's box it stays flat.
    const plume = img(64, 64, (x, y) => (Math.abs(x - 32) <= 3 && y < 29 ? [90, 90, 90] : bar(0).data[(y * 64 + x) * 4] === 200 ? [200, 40, 40] : [20, 20, 20]));
    const raw = principalAxis(diffMask(plume, black), 64);
    const clipped = principalAxis(clipMask(diffMask(plume, black), 64, box), 64);
    expect(axisDeltaDeg(raw.angle, 0)).toBeGreaterThan(45);
    expect(axisDeltaDeg(clipped.angle, 0)).toBeLessThan(10);
    expect(maskBox(new Uint8Array(4), 2)).toBeNull();
  });
  it("counts changed pixels, ignoring a faint shimmer over the whole crop", () => {
    const shimmer = img(64, 64, () => [30, 30, 30]);
    expect(meanAbsDiff(shimmer, black)).toBeCloseTo(10);
    expect(changedPct(shimmer, black)).toBe(0);
    expect(changedPct(bar(0), black)).toBeCloseTo((100 * 31 * 7) / 4096, 1);
  });
  it("measures a body inside its mask and the smoke above it apart", () => {
    const body = diffMask(bar(0), black);
    // The body dulled (red 200 to 140), nothing else changed; then a plume above it, the body unchanged.
    const dulled = img(64, 64, (x, y) => (body[y * 64 + x] ? [140, 40, 40] : [20, 20, 20]));
    expect(meanAbsDiffIn(bar(0), dulled, body)).toBeCloseTo(20);
    const region = smokeRegion(body, 64);
    expect(changedPctIn(bar(0), dulled, region)).toBe(0);
    const smoky = img(64, 64, (x, y) => (body[y * 64 + x] ? [200, 40, 40] : y >= 22 && y < 29 && x >= 20 && x < 44 ? [120, 120, 120] : [20, 20, 20]));
    expect(meanAbsDiffIn(bar(0), smoky, body)).toBe(0);
    expect(changedPctIn(bar(0), smoky, region)).toBeGreaterThan(30);
    expect(region[(32 * 64) + 32]).toBe(0); // the body itself is not in the region
    expect(region[(25 * 64) + 32]).toBe(1);
  });
});
