/**
 * The committed behaviour elements still pass the proof they were kept on
 * (structure, static text checks, and the sim proof on every view and
 * archetype each claims), with no model call.
 */
import { describe, expect, it } from "vitest";
import { BEHAVIOR_ELEMENTS } from "@gen/design";
import { proveElement } from "./proof";

describe("committed behaviour elements pass the engine's proof", () => {
  it("has between twelve and sixteen elements", () => {
    expect(BEHAVIOR_ELEMENTS.length).toBeGreaterThanOrEqual(12);
    expect(BEHAVIOR_ELEMENTS.length).toBeLessThanOrEqual(16);
  });

  for (const el of BEHAVIOR_ELEMENTS) {
    it(`${el.id} on ${el.views.join("+")} x ${el.archetypes.join(", ")}`, () => {
      const p = proveElement(el);
      expect(p.structural).toEqual([]);
      const failed = Object.entries(p.runs).filter(([, r]) => !r.pass).map(([k, r]) => `${k}: ${r.reasons.join("; ")}`);
      expect(failed).toEqual([]);
      expect(p.views).toEqual(el.views);
      expect(p.archetypes).toEqual(el.archetypes);
    });
  }
});
