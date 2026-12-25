import { describe, expect, it } from "vitest";
import { unstack, type Standing } from "./stack";

const at = (kind: Standing["kind"], x: number, base: number, w = 3, h = 3): Standing => ({ kind, x, base, w, h });

describe("houses do not stack", () => {
  it("leaves things that stand apart alone", () => {
    expect(unstack([at("built", 0, 10), at("built", 8, 9), at("loose", 0, 14)])).toEqual([{ scale: 1, hide: false }, { scale: 1, hide: false }, { scale: 1, hide: false }]);
  });
  it("drops a tree whose trunk a house would hide", () => {
    expect(unstack([at("built", 0, 10), at("loose", 0.5, 8.5)])[1]!.hide).toBe(true);
  });
  it("draws the front house smaller when that is enough to show the statue behind it", () => {
    const [house, statue] = unstack([at("built", 0, 10), at("landmark", 0, 7.8)]);
    expect(house!.scale).toBeLessThan(1);
    expect(house!.scale).toBeGreaterThanOrEqual(0.68);
    expect(statue).toEqual({ scale: 1, hide: false });
  });
  it("never hides a place or a person: the house in front gives way", () => {
    const [house, door] = unstack([at("built", 0, 10), at("fixed", 0, 9, 1, 1.4)]);
    expect([house!.hide, door!.hide]).toEqual([true, false]);
  });
});
