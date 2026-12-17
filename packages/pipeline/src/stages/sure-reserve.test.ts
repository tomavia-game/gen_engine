import { describe, expect, it } from "vitest";
import { sureReserve } from "./repair";

describe("the open ladder keeps time back for the sure path (#169, round D)", () => {
  it("goes to the sure path when fewer than two full runs of this game are left", () => {
    // Round D's sky game: full runs of about 32 s; with 60 s left another single cut would spend the sure path's run.
    expect(sureReserve(60_000, 32_000)).toBe(true);
    expect(sureReserve(70_000, 32_000)).toBe(false);
    expect(sureReserve(10_000, 32_000)).toBe(true);
  });
  it("never before a run of the ladder has been timed", () => {
    expect(sureReserve(1_000, 0)).toBe(false);
  });
});
