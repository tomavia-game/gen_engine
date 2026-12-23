import { describe, expect, it } from "vitest";
import { RECORD } from "./constants";
import { classify, StuckWatch } from "./stuck";

function path(n: number, f: (i: number) => [number, number]): { xs: number[]; ys: number[] } {
  const xs: number[] = [];
  const ys: number[] = [];
  for (let i = 0; i < n; i++) {
    const [x, y] = f(i);
    xs.push(x);
    ys.push(y);
  }
  return { xs, ys };
}

describe("stuck classification", () => {
  it("idle: barely moved", () => {
    const p = path(45, (i) => [10 + (i % 2) * 0.1, 10]);
    expect(classify(p.xs, p.ys, 45, 45, null)).toBe("idle");
  });
  it("pushing: barely moved while a movement input was held half the time or more", () => {
    const p = path(45, () => [10, 10]);
    expect(classify(p.xs, p.ys, 45, 45, null, RECORD.pushShare)).toBe("pushing");
    expect(classify(p.xs, p.ys, 45, 45, null, RECORD.pushShare - 0.01)).toBe("idle");
    const roaming = path(45, (i) => [10 + 4 * Math.cos(i), 10 + 4 * Math.sin(i)]);
    expect(classify(roaming.xs, roaming.ys, 45, 45, null, 1)).toBe("circling");
  });
  it("pushing: held a direction, hopped now and then, and still got nowhere", () => {
    const xs = Array.from({ length: 45 }, () => 1);
    const ys = Array.from({ length: 45 }, (_, i) => (i % 10 === 0 ? 25 : 28));
    expect(classify(xs, ys, 45, 45, null, 0.98)).toBe("pushing");
    expect(classify(xs, ys, 45, 45, null, 0.1)).toBe("circling");
  });
  it("circling: moved a lot inside a small circle", () => {
    const p = path(45, (i) => [10 + 4 * Math.cos(i), 10 + 4 * Math.sin(i)]);
    expect(classify(p.xs, p.ys, 45, 45, { x: 12, y: 12 })).toBe("circling");
  });
  it("far: the guide's target is far and the player never closed in", () => {
    const p = path(45, (i) => [10 + (i % 15), 10 + (i % 7)]);
    expect(classify(p.xs, p.ys, 45, 45, { x: 90, y: 50 })).toBe("far");
  });
  it("wander: moved about without a target, or far but closing in", () => {
    const p = path(45, (i) => [10 + (i % 15), 10 + (i % 7)]);
    expect(classify(p.xs, p.ys, 45, 45, null)).toBe("wander");
    const closing = path(45, (i) => [10 + i, 10]);
    expect(classify(closing.xs, closing.ys, 45, 45, { x: 120, y: 10 })).toBe("wander");
  });
});

describe("stuck windows", () => {
  it("closes an open window early when the player leaves, and never counts a second twice", () => {
    const w = new StuckWatch();
    w.progress(0);
    for (let s = 1; s <= RECORD.stuckFirst + 30; s++) w.sample(s * 60, 5, 5);
    expect(w.tail((RECORD.stuckFirst - 1) * 60, null)).toBeNull();
    expect(w.check(RECORD.stuckFirst * 60, null)?.ticks).toBe(RECORD.stuckFirst * 60);
    expect(w.tail((RECORD.stuckFirst + 5) * 60, null)).toBeNull();
    expect(w.tail((RECORD.stuckFirst + 30) * 60, null)).toMatchObject({ ticks: 30 * 60, repeat: 1, how: "idle" });
    expect(w.tail((RECORD.stuckFirst + 31) * 60, null)).toBeNull();
  });

  it("tells the share of the spell a movement input was held", () => {
    const w = new StuckWatch();
    w.progress(0);
    for (let s = 1; s <= RECORD.stuckFirst; s++) w.sample(s * 60, 5, 5, s % 3 === 0);
    expect(w.check(RECORD.stuckFirst * 60, null)).toMatchObject({ how: "idle", moving: 33 });
  });
  it("first after stuckFirst seconds, then doubling windows up to the cap; progress starts over", () => {
    const w = new StuckWatch();
    w.progress(0);
    const found: number[] = [];
    for (let s = 1; s <= 1500; s++) {
      w.sample(s * 60, 5, 5);
      const f = w.check(s * 60, null);
      if (f) found.push(f.ticks / 60);
    }
    expect(found.slice(0, 4)).toEqual([RECORD.stuckFirst, RECORD.stuckFirst * 2, RECORD.stuckFirst * 4, RECORD.stuckFirst * 8]);
    expect(Math.max(...found)).toBe(RECORD.stuckCap);
    expect(found.reduce((a, b) => a + b, 0)).toBeLessThanOrEqual(1500);
    w.progress(1500 * 60);
    w.sample(1530 * 60, 5, 5);
    expect(w.check(1530 * 60, null)).toBeNull();
    w.sample(1545 * 60, 5, 5);
    expect(w.check(1545 * 60, null)?.repeat).toBe(0);
  });
});
