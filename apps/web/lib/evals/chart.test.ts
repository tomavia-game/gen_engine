import { describe, expect, it } from "vitest";
import { autoScale, linearScale, niceTicks, placeLabels } from "./chart";

describe("scales", () => {
  it("picks round ticks", () => {
    expect(niceTicks(0, 1, 5)).toEqual([0, 0.2, 0.4, 0.6, 0.8, 1]);
    expect(niceTicks(0, 47, 5)).toEqual([0, 10, 20, 30, 40, 50]);
  });

  it("maps a linear domain onto the range, widened to the last tick", () => {
    const s = linearScale(0, 47, 0, 100);
    expect(s(0)).toBe(0);
    expect(s(50)).toBe(100);
    expect(s.log).toBe(false);
  });

  it("goes logarithmic only when values span twenty times or more", () => {
    const wide = autoScale([0.001, 0.05], 0, 100);
    expect(wide.log).toBe(true);
    expect(wide(0.001)).toBeCloseTo(0);
    expect(wide(0.1)).toBeCloseTo(100);
    expect(autoScale([0.01, 0.05], 0, 100).log).toBe(false);
    expect(autoScale([0, 0.05], 0, 100).log).toBe(false);
  });
});

describe("placeLabels", () => {
  const opts = { right: 300, charWidth: 6, lineHeight: 12, top: 0, bottom: 200 };
  it("keeps labels of nearby points apart", () => {
    const boxes = placeLabels([{ x: 50, y: 100, text: "alpha" }, { x: 52, y: 101, text: "beta" }], opts);
    expect(Math.abs(boxes[0]!.y - boxes[1]!.y)).toBeGreaterThanOrEqual(12);
  });
  it("flips a label to the left at the right edge", () => {
    expect(placeLabels([{ x: 295, y: 50, text: "a long name" }], opts)[0]!.anchor).toBe("end");
  });
});
