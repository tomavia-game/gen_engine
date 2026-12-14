import { describe, expect, it } from "vitest";
import { VEHICLE } from "@gen/spec";
import { FIRE_ART, INSIDE_FX, SMOKE_DARK, SMOKE_LIGHT, farFlames, insideFlames, flameCount, flamePlan, flameWobble, loopFrame, seqFrame, smokeArtTint, smokeTint } from "./wreckPlan";

/** Painted fire and smoke (`fx:fire`, `fx:smoke`): the pure parts both open-world renderers draw from. */
describe("painted fire and smoke", () => {
  it("loops the flame through every frame in order, each flame on its own phase", () => {
    const seen = Array.from({ length: 12 }, (_, i) => loopFrame(6, i / FIRE_ART.fps, 0));
    expect(seen).toEqual([0, 1, 2, 3, 4, 5, 0, 1, 2, 3, 4, 5]);
    expect(loopFrame(6, 0, 0.5)).toBe(3);
    expect(loopFrame(6, 1000.37, 0.9)).toBeGreaterThanOrEqual(0);
    expect(loopFrame(6, 1000.37, 0.9)).toBeLessThan(6);
  });

  it("plays a smoke puff's frames once over its life and holds the last", () => {
    expect([0, 0.5, 1, 1.5, 2, 2.5, 2.99].map((t) => seqFrame(6, t, 3))).toEqual([0, 1, 2, 3, 4, 5, 5]);
    expect(seqFrame(6, 9, 3)).toBe(5);
    expect(seqFrame(6, -1, 3)).toBe(0);
  });

  it("stands 3 to 6 flames on a burning body by its length, fewer at low quality", () => {
    const len = (k: keyof typeof VEHICLE.kind) => VEHICLE.kind[k].w;
    expect(flameCount(len("bike"), "high")).toBe(3);
    expect(flameCount(len("car"), "high")).toBe(4);
    expect(flameCount(len("heavy"), "high")).toBe(5);
    expect(flameCount(10, "high")).toBe(6);
    expect(flameCount(0.5, "high")).toBe(3);
    for (const k of ["bike", "car", "heavy"] as const) expect(flameCount(len(k), "low")).toBe(Math.max(2, flameCount(len(k), "high") - 1));
  });

  it("keeps large flames for burning: smoking has one small flicker, a fresh wreck embers that die out", () => {
    const burning = flamePlan("burning", 0, 0, 1.9, "high", 7);
    expect(burning).toHaveLength(4);
    for (const f of burning) {
      expect(Math.abs(f.along)).toBeLessThan(0.5);
      expect(f.h).toBeGreaterThan(0.8);
    }
    // Spread along the body, not stacked.
    expect(burning[0]!.along).toBeLessThan(burning[3]!.along);
    const smoking = flamePlan("smoking", 1, 0, 1.9, "high", 7);
    expect(smoking).toHaveLength(1);
    expect(smoking[0]!.h).toBeLessThan(burning[0]!.h * 0.6);
    const fresh = flamePlan("wreck", 0, 0, 1.9, "high", 7), later = flamePlan("wreck", 0, 3, 1.9, "high", 7);
    expect(fresh.length).toBeGreaterThan(0);
    expect(later.length).toBeLessThanOrEqual(fresh.length);
    expect(Math.max(...later.map((f) => f.h))).toBeLessThan(Math.max(...fresh.map((f) => f.h)));
    expect(flamePlan("wreck", 0, 4, 1.9, "high", 7)).toEqual([]);
    expect(flamePlan("dented", 1, 0, 1.9, "high", 7)).toEqual([]);
    expect(flamePlan("intact", 0, 0, 1.9, "high", 7)).toEqual([]);
  });

  it("keeps a vehicle's flames in place from frame to frame and gives each its own phase", () => {
    expect(flamePlan("burning", 0, 0, 1.9, "high", 3)).toEqual(flamePlan("burning", 0, 0, 1.9, "high", 3));
    const phases = flamePlan("burning", 0, 0, 2.8, "high", 3).map((f) => f.phase);
    expect(new Set(phases.map((p) => loopFrame(6, 0, p))).size).toBeGreaterThan(1);
  });

  it("gives a vehicle beyond the nearest few fewer painted flames, each at its full size (never see-through)", () => {
    for (const stage of ["burning", "smoking", "wreck"] as const)
      for (const len of [1.2, 1.9, 2.8, 4])
        for (const q of ["low", "high"] as const)
          for (const id of [1, 7, 31, 987654]) {
            const full = flamePlan(stage, 1, 0.5, len, q, id), far = farFlames(full);
            if (!full.length) {
              expect(far).toEqual([]);
              continue;
            }
            expect(far.length).toBeGreaterThanOrEqual(1);
            expect(far.length).toBe(Math.ceil(full.length / 2));
            // The same slots (place, size, phase), not scaled or faded copies; the tallest kept.
            for (const f of far) expect(full).toContainEqual(f);
            expect(Math.max(...far.map((f) => f.h))).toBe(Math.max(...full.map((f) => f.h)));
            // In their order along the body.
            for (let i = 1; i < far.length; i++) expect(far[i]!.along).toBeGreaterThan(far[i - 1]!.along);
          }
  });

  it("inside the own burning vehicle (first person) keeps only the flames ahead of the seat, never none", () => {
    for (const stage of ["burning", "smoking", "wreck"] as const)
      for (const len of [1.2, 1.9, 2.8])
        for (const id of [1, 7, 987654]) {
          const full = flamePlan(stage, 1, 0.5, len, "high", id), inside = insideFlames(full);
          if (!full.length) continue;
          expect(inside.length).toBeGreaterThanOrEqual(1);
          expect(inside.length).toBeLessThanOrEqual(full.length);
          for (const f of inside) expect(full.some((g) => Math.abs(g.h * INSIDE_FX.height - f.h) < 1e-9 && g.phase === f.phase && g.side === f.side && f.along >= g.along)).toBe(true);
          for (const f of inside) expect(f.along).toBeGreaterThanOrEqual(INSIDE_FX.bonnet);
          if (full.length >= 3) {
            expect(inside.length).toBeLessThan(full.length);
            for (const f of inside) expect(f.along).toBeGreaterThan(0);
          }
        }
    expect(INSIDE_FX.flames).toBeGreaterThan(0);
    expect(INSIDE_FX.glow).toBeGreaterThan(0);
  });

  it("wobbles a flame's size only slightly", () => {
    for (let t = 0; t < 5; t += 0.07) {
      const w = flameWobble(t, 0.3);
      expect(w).toBeGreaterThanOrEqual(1 - FIRE_ART.wobble);
      expect(w).toBeLessThanOrEqual(1 + FIRE_ART.wobble);
    }
  });

  it("tints the light grey smoke sheet to the stage's colour: light when dented, dark oil smoke never black", () => {
    const at = (tint: number, s: number) => Math.round((((tint >> s) & 255) * FIRE_ART.smokeValue));
    for (const c of [SMOKE_LIGHT, SMOKE_DARK, smokeTint(0.5)]) {
      const t = smokeArtTint(c);
      // The sheet's grey times the tint gives back the stage's colour (within rounding, clamped at white).
      for (const s of [16, 8, 0]) expect(Math.abs(at(t, s) - Math.min((c >> s) & 255, Math.round(255 * FIRE_ART.smokeValue)))).toBeLessThanOrEqual(1);
    }
    const dark = smokeArtTint(SMOKE_DARK);
    expect(dark).not.toBe(0);
    expect(((dark >> 16) & 255) * FIRE_ART.smokeValue).toBeGreaterThan(30);
    expect(smokeArtTint(0xffffff)).toBe(0xffffff);
  });
});
