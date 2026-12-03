/** D2: the flesh layers' shared view helpers, the secret glints' range and the animals' size. */
import { describe, expect, it } from "vitest";
import { fadeAt, hideOwn, screenSize, withinFar } from "./view3";
import { GLINT_FAR, GLINT_NEAR, glintNear } from "./explore";
import { animalHeight } from "./wild";
import { POP_LIFE, popShape } from "./items";

describe("view3", () => {
  it("fades by the band in chase and first person and never with the overhead camera", () => {
    const fade = { x: 0, y: 0, inner: 22, outer: 28 };
    expect(fadeAt({ fade: null }, 100, 0)).toBe(1);
    expect(fadeAt({ fade }, 10, 0)).toBe(1);
    expect(fadeAt({ fade }, 25, 0)).toBeGreaterThan(0);
    expect(fadeAt({ fade }, 25, 0)).toBeLessThan(1);
    expect(fadeAt({ fade }, 30, 0)).toBe(0);
  });

  it("keeps a marker about the same size on screen, within its limits", () => {
    const a = screenSize(10, 60, 40, 0.5, 5);
    const b = screenSize(20, 60, 40, 0.5, 5);
    expect(b).toBeCloseTo(a * 2, 6);
    expect(screenSize(0.5, 60, 40, 0.5, 5)).toBe(0.5);
    expect(screenSize(1000, 60, 40, 0.5, 5)).toBe(5);
  });

  it("brings a point beyond the far plane in along the line of sight", () => {
    const cam: [number, number, number] = [0, 2, 0];
    expect(withinFar(cam, [10, 0, 0], 100)).toEqual([10, 0, 0]);
    const p = withinFar(cam, [300, 2, 400], 100);
    expect(Math.hypot(p[0] - cam[0], p[1] - cam[1], p[2] - cam[2])).toBeCloseTo(92, 6);
    // Same bearing.
    expect(p[2] / p[0]).toBeCloseTo(400 / 300, 6);
  });

  it("hides what is attached to the player only in first person", () => {
    expect(hideOwn({ mode: "first" })).toBe(true);
    expect(hideOwn({ mode: "chase" })).toBe(false);
    expect(hideOwn({ mode: "overhead" })).toBe(false);
  });
});

describe("flesh layer sizes", () => {
  it("secret glints show nearby and are gone far off", () => {
    expect(glintNear(5)).toBe(1);
    expect(glintNear((GLINT_NEAR + GLINT_FAR) / 2)).toBeCloseTo(0.5, 6);
    expect(glintNear(GLINT_FAR + 1)).toBe(0);
  });

  it("animals stand about one to two and a half tiles tall: a steed taller than prey, a pet smaller", () => {
    const prey = animalHeight("prey", 0.8, 0.8);
    expect(animalHeight("steed", 0.8, 0.8)).toBeGreaterThan(prey);
    expect(animalHeight("pet", 0.8, 0.8)).toBeLessThan(prey);
    expect(prey).toBeGreaterThan(0.5);
    expect(animalHeight("steed", 1.2, 1.2)).toBeLessThan(2.6);
  });
});

describe("item pops", () => {
  it("grow in, rise and slow, then shrink away within their life", () => {
    expect(popShape(-0.1).size).toBe(0);
    expect(popShape(0.05).size).toBeLessThan(1);
    expect(popShape(0.4).size).toBe(1);
    expect(popShape(0.5).rise).toBeGreaterThan(popShape(0.2).rise);
    expect(popShape(POP_LIFE * 0.95).size).toBeLessThan(0.5);
    expect(popShape(POP_LIFE).size).toBe(0);
  });
});
