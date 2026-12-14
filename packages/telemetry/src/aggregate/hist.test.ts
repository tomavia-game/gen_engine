import { describe, expect, it } from "vitest";
import { bucketOf, histAdd, histCount, histMerge, histQuantile, type Hist } from "./hist";
import { seeded } from "./testing";

describe("log histogram", () => {
  it("keeps a single value's quantile within 10% from half a second to three hours", () => {
    for (let v = 0.5; v <= 10_800; v *= 1.07) {
      const h: Hist = {};
      histAdd(h, v);
      const m = histQuantile(h, 0.5)!;
      expect(Math.abs(m - v) / v).toBeLessThan(0.1);
    }
  });

  it("gives medians and quartiles of a spread sample within 5%", () => {
    const rand = seeded(7);
    const values: number[] = [];
    const h: Hist = {};
    for (let i = 0; i < 4000; i++) {
      const v = 0.5 * Math.pow(21_600, rand());
      values.push(v);
      histAdd(h, v);
    }
    values.sort((a, b) => a - b);
    for (const q of [0.25, 0.5, 0.75, 0.9]) {
      const exact = values[Math.floor(q * values.length)]!;
      expect(Math.abs(histQuantile(h, q)! - exact) / exact).toBeLessThan(0.05);
    }
  });

  it("merges by adding, cancels with negative counts, and ignores what is below zero", () => {
    const a: Hist = {};
    const b: Hist = {};
    histAdd(a, 3);
    histAdd(b, 3);
    histAdd(b, 100);
    histMerge(a, b);
    expect(histCount(a)).toBe(3);
    histAdd(a, 100, -1);
    expect(a[bucketOf(100)]).toBeUndefined();
    histAdd(a, 50, -1);
    expect(histCount(a)).toBe(2);
    expect(histQuantile({}, 0.5)).toBeNull();
    expect(bucketOf(0)).toBe(0);
    expect(histQuantile({ 0: 2 }, 0.5)).toBeLessThan(0.5);
  });
});
