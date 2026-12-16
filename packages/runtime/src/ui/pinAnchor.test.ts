import { describe, expect, it } from "vitest";
import { PIN_CLEAR, pinAnchorY } from "./waypoint";

describe("objective pin anchor (#209)", () => {
  it("stands clear above the drawn top of the target, whatever the sprite's height", () => {
    // A top-view person: feet at y 34.5, collider 0.6 tall; the old anchor (half the collider) is at 34.2, on the face.
    for (const spriteH of [1, 1.5, 2.4]) {
      const top = 34.5 - spriteH;
      const a = pinAnchorY(34.5, 0.6, "top", top);
      expect(a).toBeLessThanOrEqual(top - PIN_CLEAR);
    }
  });

  it("never moves below the old anchor (a sprite shorter than the collider keeps the collider's)", () => {
    expect(pinAnchorY(10, 1, "top", 9.9)).toBe(9.5);
    expect(pinAnchorY(10, 1.2, "side", 9.5)).toBeCloseTo(8.8, 9);
  });

  it("falls back to the collider without a drawn top (3D renderers, a target that is not drawn)", () => {
    expect(pinAnchorY(34.5, 0.6, "top", null)).toBeCloseTo(34.2, 9);
    expect(pinAnchorY(34.5, 0.6, "top", undefined)).toBeCloseTo(34.2, 9);
    expect(pinAnchorY(20, 1.4, "side", Number.NaN)).toBeCloseTo(18.6, 9);
  });
});
