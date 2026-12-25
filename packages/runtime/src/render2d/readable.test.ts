import { describe, expect, it } from "vitest";
import { drawnPreset, GROUND_FLOOR, readableLevel, type LightPreset } from "./lighting";

const night: LightPreset = { level: 0.46, cast: 0x4a5a8a, castAmt: 0.25, player: 8.5, glow: 1 };

describe("night in a drawn game can be read", () => {
  it.each(["grit", "ink", "minimal"])("lights %s ground to its floor however dark the ground is", (family) => {
    for (const ground of [0.28, 0.35, 0.5, 0.7]) expect(drawnPreset(night, family, ground).level * ground).toBeGreaterThanOrEqual(Math.min(GROUND_FLOOR[family]!, 0.9 * ground) - 1e-9);
  });
  it("stays night: it never opens past nine tenths and leaves day alone", () => {
    expect(readableLevel("ink", 0.05, 0.5)).toBe(0.9);
    expect(drawnPreset({ ...night, level: 1 }, "ink", 0.2).level).toBe(1);
  });
  it("does not touch the painted family", () => {
    expect(readableLevel("storybook", 0.1, 0.46)).toBe(0.46);
  });
});
