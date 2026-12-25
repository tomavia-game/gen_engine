import { describe, expect, it } from "vitest";
import { BUILD_COST, HOLD, SHAPE_FLAG, applyShape, clockLostFlag, clockOf, holdOf, shapeFlags, type GameSpec } from "./index";
import { shapeFixtures } from "./fixtures/shapes";

const all = Object.entries(shapeFixtures);

describe("applyShape", () => {
  it.each(all)("%s: applying it again changes nothing", (_, make) => {
    const spec = make();
    expect(applyShape(spec)).toEqual(spec);
  });

  it.each(all)("%s: one main quest that starts by itself, whose steps wait for the shape", (_, make) => {
    const spec = make();
    const main = spec.quests.filter((q) => q.main);
    expect(main).toHaveLength(1);
    expect(main[0]!.auto).toBe(true);
    const flags = shapeFlags(spec);
    expect(main[0]!.stages.some((s) => s.objective.type === "choice" && flags.includes(s.objective.ref))).toBe(true);
    expect(spec.win).toMatchObject({ kind: "quest", ref: main[0]!.id });
  });

  it("keeps the stages a writer put after the shape, once", () => {
    const spec = shapeFixtures.hold_top();
    const last = { text: "Walk to the bench", objective: { type: "reach" as const, ref: "pilot_bench", to: "", n: 1 }, then: [] };
    const longer = applyShape(applyShape(spec, [last]));
    expect(longer.quests.find((q) => q.main)!.stages.map((s) => s.objective.ref)).toEqual([SHAPE_FLAG.holdDone, "pilot_bench"]);
  });

  it("a choice that would stop a moment goes away once the moment has happened", () => {
    const spec = shapeFixtures.clock_top();
    for (const m of clockOf(spec)!.moments) {
      const choices = spec.dialogues.flatMap((d) => d.nodes).flatMap((n) => n.choices).filter((c) => c.do.some((a) => a.do === "set_flag" && a.ref === m.saved));
      for (const c of choices) expect(c.if.filter((x) => x.ref === clockLostFlag(m.id))).toEqual([{ test: "flag", ref: clockLostFlag(m.id), op: "not", n: 0 }]);
    }
  });

  it("a hold turns its region into an arena without fights of its own", () => {
    for (const make of [shapeFixtures.hold_top, shapeFixtures.hold_side]) {
      const spec = make();
      const r = spec.regions.find((x) => x.id === holdOf(spec)!.region)!;
      expect(r.layout).toBe(spec.meta.view === "side" ? "side_arena" : "top_arena");
      expect(r.waves).toBeUndefined();
      expect(r.boss).toBe("");
    }
  });

  it("a game without a shape, or with a journey, comes back as it was", () => {
    const spec = shapeFixtures.case_top();
    const plain: GameSpec = { ...spec, shape: undefined };
    const journey: GameSpec = { ...spec, shape: { kind: "journey" } };
    expect(applyShape(plain)).toBe(plain);
    expect(applyShape(journey)).toBe(journey);
  });
});

it("a hold pays for more than it starts with, and less than everything", () => {
  for (const d of ["relaxed", "standard", "tough"] as const) {
    const rounds = 5;
    let earned = HOLD.start[d];
    for (let r = 1; r < rounds; r++) earned += HOLD.perRound[d] + HOLD.perRoundGrowth * (r - 1) + Math.round(HOLD.size[d] + HOLD.growth[d] * (r - 1)) * HOLD.perKill;
    expect(HOLD.start[d]).toBeGreaterThanOrEqual(2 * BUILD_COST[2]);
    expect(earned).toBeGreaterThanOrEqual(HOLD.pads.min * BUILD_COST[2]);
    expect(earned).toBeLessThan(HOLD.pads.max * BUILD_COST[5]);
  }
});
