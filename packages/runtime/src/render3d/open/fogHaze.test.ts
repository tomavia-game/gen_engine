import { describe, expect, it } from "vitest";
import { rgb } from "../../assets/color";
import { FOG_CLEAR, FOG_DAY, FOG_NIGHT, FOG_SPAN, easeFog, fogTarget, hazeColor, hazeRange } from "./fogHaze";

const sat = (c: number) => {
  const [r, g, b] = rgb(c);
  return Math.max(r, g, b) - Math.min(r, g, b);
};
const lum = (c: number) => {
  const [r, g, b] = rgb(c);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

describe("fog as distance haze (#143)", () => {
  it("is thick only for fog weather, thicker in a dark mood (the fog horn)", () => {
    expect(fogTarget("none", "day")).toBe(0);
    expect(fogTarget("rain", "eerie")).toBe(0);
    expect(fogTarget(undefined, undefined)).toBe(0);
    expect(fogTarget("fog", "dusk")).toBeGreaterThan(0);
    expect(fogTarget("fog", "eerie")).toBe(1);
    expect(fogTarget("fog", "eerie")).toBeGreaterThan(fogTarget("fog", "day"));
  });

  it("rolls in over seconds, not at once, and settles", () => {
    let v = 0;
    v = easeFog(v, 1, 1 / 60);
    expect(v).toBeGreaterThan(0);
    expect(v).toBeLessThan(0.01);
    for (let i = 0; i < 60 * 60; i++) v = easeFog(v, 1, 1 / 60);
    expect(v).toBe(1);
  });

  it("leaves clear weather exactly as it was", () => {
    expect(hazeRange(30, 80, 20, 0)).toEqual({ near: 30, far: 80 });
    expect(hazeColor(0x8a6a50, 0.3, 0)).toBe(0x8a6a50);
  });

  it("closes in with strength but never fogs the ground round the player, in every camera", () => {
    // focus: overhead dist, chase boom, first person (0).
    for (const focus of [24, 6, 0]) {
      const base = { near: focus + 20, far: focus + 58 };
      let lastFar = Infinity;
      for (const amt of [0.3, 0.6, 1]) {
        const h = hazeRange(base.near, base.far, focus, amt);
        expect(h.near).toBeGreaterThanOrEqual(focus + FOG_CLEAR);
        expect(h.far).toBeGreaterThan(h.near);
        expect(h.far).toBeLessThanOrEqual(base.far);
        expect(h.far).toBeLessThan(lastFar);
        lastFar = h.far;
      }
      // Full fog: the street a span past the clear ring is fog.
      expect(hazeRange(base.near, base.far, focus, 1).far).toBeLessThanOrEqual(focus + FOG_CLEAR + FOG_SPAN);
    }
    // A clear-weather near already inside the clear ring is pushed out, not left on the player.
    expect(hazeRange(2, 30, 6, 1).near).toBe(6 + FOG_CLEAR);
  });

  it("is grey, not the palette's brown: grey-white by day, dark blue-grey at night", () => {
    const brown = 0x8a6440;
    const day = hazeColor(brown, 0, 1);
    const night = hazeColor(brown, 1, 1);
    expect(sat(day)).toBeLessThan(sat(brown) / 2);
    expect(lum(day)).toBeGreaterThan(lum(night) + 60);
    const [nr, , nb] = rgb(night);
    expect(nb).toBeGreaterThan(nr);
    // Strength 1 lands most of the way to the fog's own colour.
    expect(Math.abs(lum(day) - lum(FOG_DAY))).toBeLessThan(Math.abs(lum(brown) - lum(FOG_DAY)));
    expect(Math.abs(lum(night) - lum(FOG_NIGHT))).toBeLessThan(40);
  });
});
