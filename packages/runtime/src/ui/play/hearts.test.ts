/** Round C, #232: full health reads as a full row of hearts, whatever the difficulty's health scale. */
import { describe, expect, it } from "vitest";
import { heartFills } from "./Status";

describe("the heart row", () => {
  it("is full at full health for the standard, tough and relaxed maximums", () => {
    for (const max of [100, 90, 110, 80, 120, 60, 95, 20, 7]) {
      const row = heartFills(max, max);
      expect(row.every((f) => f === 1), `max ${max}: ${row.join(",")}`).toBe(true);
    }
    expect(heartFills(100, 100)).toHaveLength(5);
    // Tough gives 0.9 of the standard health: five whole hearts, not four and a half.
    expect(heartFills(90, 90)).toEqual([1, 1, 1, 1, 1]);
  });

  it("empties from the right in quarter steps and shows any health left as at least a quarter", () => {
    expect(heartFills(0, 90)).toEqual([0, 0, 0, 0, 0]);
    expect(heartFills(1, 90)).toEqual([0.25, 0, 0, 0, 0]);
    expect(heartFills(45, 90)).toEqual([1, 1, 0.5, 0, 0]);
    expect(heartFills(89, 90)).toEqual([1, 1, 1, 1, 1]);
    expect(heartFills(80, 90)[4]).toBeLessThan(1);
    // A maximum that is a whole number of hearts reads exactly as before.
    expect(heartFills(50, 100)).toEqual([1, 1, 0.5, 0, 0]);
    expect(heartFills(70, 100)).toEqual([1, 1, 1, 0.5, 0]);
  });
});
