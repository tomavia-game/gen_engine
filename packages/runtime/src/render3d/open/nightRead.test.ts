import { describe, expect, it } from "vitest";
import { VEHICLE } from "@gen/spec";
import { NIGHT_READ, SMOKE_DARK, SMOKE_LIGHT, SMOULDER, flamePlan, huskTint, nightSmoke, smoulder, stageFx } from "./wreckPlan";

const lum = (c: number) => 0.299 * ((c >> 16) & 255) + 0.587 * ((c >> 8) & 255) + 0.114 * (c & 255);

describe("night readability of smoke and husks", () => {
  it("leaves smoke as it was by day", () => {
    for (const c of [SMOKE_DARK, SMOKE_LIGHT, 0x4a4644]) {
      expect(nightSmoke(c, 0, false)).toBe(c);
      expect(nightSmoke(c, 0, true)).toBe(c);
    }
  });
  it("lifts dark smoke by night, never darkens it, and warms it over a fire", () => {
    const n = nightSmoke(SMOKE_DARK, 1, false);
    expect(lum(n)).toBeGreaterThan(lum(SMOKE_DARK) + 30);
    expect(lum(nightSmoke(SMOKE_DARK, 0.5, false))).toBeLessThan(lum(n));
    // Light smoke is already light: no channel goes down.
    const l = nightSmoke(SMOKE_LIGHT, 1, false);
    for (const s of [16, 8, 0]) expect((l >> s) & 255).toBeGreaterThanOrEqual((SMOKE_LIGHT >> s) & 255);
    const f = nightSmoke(SMOKE_DARK, 1, true);
    expect((f >> 16) & 255).toBeGreaterThan(f & 255); // warmer: more red than blue
  });
  it("raises a husk's tint only by night", () => {
    expect(huskTint(0)).toBe(1);
    expect(huskTint(1)).toBe(NIGHT_READ.huskLift);
    expect(huskTint(2)).toBe(NIGHT_READ.huskLift);
    expect(huskTint(0.5)).toBeCloseTo((1 + NIGHT_READ.huskLift) / 2, 6);
    // A fresh husk is lit by its own embers: the lift rises over their 4 s.
    expect(huskTint(1, 0)).toBe(1);
    expect(huskTint(1, 2)).toBeCloseTo((1 + NIGHT_READ.huskLift) / 2, 6);
    expect(huskTint(1, 30)).toBe(NIGHT_READ.huskLift);
  });
});

describe("the husk's smoulder", () => {
  it("starts as the fresh embers die and outlasts the sim's husk", () => {
    expect(smoulder(2).wisp).toBe(0);
    expect(SMOULDER.s).toBeGreaterThan(VEHICLE.wreckLingerMax);
    for (const t of [6, 20, VEHICLE.wreckLingerMax]) {
      const s = smoulder(t);
      expect(s.wisp).toBeGreaterThan(0);
      expect(s.embers).toBeGreaterThan(0);
      expect(s.glow).toBeGreaterThan(0);
      expect(s.flames).toBeGreaterThanOrEqual(1);
    }
    expect(smoulder(SMOULDER.s)).toEqual({ wisp: 0, embers: 0, flames: 0, glow: 0 });
    expect(smoulder(30).glow).toBeLessThan(smoulder(10).glow);
  });
  it("keeps the wreck stage smoking and glowing after its fresh smoke is gone", () => {
    const fx = stageFx("wreck", 0, 30, "low");
    expect(fx.smoke).toBeGreaterThan(0);
    expect(fx.smokeColor).toBe(SMOULDER.wispColor);
    expect(fx.flames).toBeGreaterThan(0);
    // Early on the fresh wreck's own smoke and embers lead, as before.
    const early = stageFx("wreck", 0, 1, "high");
    expect(early.smokeColor).toBe(0x4a4644);
    expect(early.flameSize).toBe(0.45);
  });
  it("puts one or two small painted embers on the husk, fixed per vehicle", () => {
    const a = flamePlan("wreck", 0, 20, 2, "low", 7);
    expect(a.length).toBeGreaterThanOrEqual(1);
    expect(a.length).toBeLessThanOrEqual(2);
    for (const f of a) expect(f.h).toBeLessThan(0.4);
    expect(flamePlan("wreck", 0, 20, 2, "low", 7)).toEqual(a);
    expect(flamePlan("wreck", 0, SMOULDER.s + 1, 2, "low", 7)).toEqual([]);
  });
});
