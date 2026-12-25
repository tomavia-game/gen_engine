import { describe, expect, it } from "vitest";
import { FINALE_FORM_IDS, OPEN_PLAN, dealOpenPlan, settleOpenPlan, storyMissionsOf, worldShapeText, type OpenPlanContext } from "./open-plan";

const ctx = (over: Partial<OpenPlanContext> = {}): OpenPlanContext => ({ seed: 1, family: "city", length: "standard", fights: true, ...over });
const many = (over: Partial<OpenPlanContext> = {}) => Array.from({ length: 200 }, (_, seed) => dealOpenPlan(ctx({ seed, ...over })));

describe("the plan of an open world", () => {
  it("deals worlds of different sizes, acts and endings", () => {
    const plans = many();
    expect(new Set(plans.map((p) => p.districts)).size).toBeGreaterThanOrEqual(4);
    expect(new Set(plans.map((p) => p.acts.length)).size).toBeGreaterThanOrEqual(3);
    expect(new Set(plans.map(storyMissionsOf)).size).toBeGreaterThanOrEqual(5);
    expect(new Set(plans.map((p) => p.finale))).toEqual(new Set(FINALE_FORM_IDS));
    const same = plans.filter((p) => p.districts === 5 && storyMissionsOf(p) === 9).length;
    expect(same / plans.length).toBeLessThan(0.15);
  });

  it("has a boss only when the story ends in a fight", () => {
    for (const p of many()) expect(p.boss).toBe(p.finale === "fight");
  });

  it("deals no fighting to a peaceful game", () => {
    for (const p of [...many({ fights: false }), settleOpenPlan({ finale: "fight", boss: true, lead: ["defeat", "gather"] }, ctx({ fights: false }))]) {
      expect(p.boss).toBe(false);
      expect(["fight", "defence"]).not.toContain(p.finale);
      expect(p.lead.some((t) => ["defeat", "clear", "destroy", "chase"].includes(t))).toBe(false);
    }
  });

  it("deals the same plan for the same seed", () => {
    expect(dealOpenPlan(ctx({ seed: 77 }))).toEqual(dealOpenPlan(ctx({ seed: 77 })));
  });

  it("keeps what the concept asked for, inside the limits", () => {
    expect(settleOpenPlan({ districts: 3, acts: [4, 1], finale: "escape", lead: ["escort", "escort", "tail"] }, ctx())).toEqual({ districts: 3, acts: [4, 1], finale: "escape", lead: ["escort", "tail"], boss: false });
    const big = settleOpenPlan({ districts: 40, acts: [9, 9, 9, 9, 9] }, ctx());
    expect(big.districts).toBe(OPEN_PLAN.districts.max);
    expect(storyMissionsOf(big)).toBe(OPEN_PLAN.missions.max);
    expect(storyMissionsOf(settleOpenPlan({ acts: [1] }, ctx()))).toBe(OPEN_PLAN.missions.min);
  });

  it("says the numbers in words and forbids a boss when there is none", () => {
    const text = worldShapeText({ districts: 3, acts: [4, 1], finale: "theft", lead: ["steal"], boss: false });
    expect(text).toContain("three regions");
    expect(text).toContain("five story missions");
    expect(text).toContain("four, one");
    expect(text).toContain("No boss");
  });
});
