/**
 * Issue #281 (study round D, `last-ferry`): two story stages passed the tick they began. Compile settles one shape, a
 * delivery to the person the stage before talked with; the escape is left as written (docs/study/ROOT-CAUSES.md).
 */
import { readFileSync } from "node:fs";
import { parseSpec, type GameSpec } from "@gen/spec";
import { describe, expect, it } from "vitest";
import { settleMetStages } from "./met";

const BUNDLE = new URL("../../../../../docs/study/2026-12-17/bundles/last-ferry.json", import.meta.url);
const lastFerry = (): GameSpec => parseSpec((JSON.parse(readFileSync(BUNDLE, "utf8")) as { spec: unknown }).spec);

describe("stages that pass the tick they begin (#281)", () => {
  it("a delivery right after a talk with the same person, of items collected before, loses the talk", () => {
    const s = lastFerry();
    settleMetStages(s, () => {});
    const fuel = s.quests.find((q) => q.id === "whose_fuel")!;
    expect(fuel.stages.map((st) => `${st.objective.type} ${st.objective.ref}`)).toEqual(["talk teague", "deliver fuel_can", "reach pier_twelve_terminal"]);
    // The delivery keeps its clock, which now counts the walk to Captain Odile, and its reward.
    expect(fuel.stages[1]!.timer).toBe(3);
    expect(fuel.stages[1]!.then.some((a) => a.do === "give_item" && a.ref === "ferry_ticket")).toBe(true);
  });

  it("keeps a talk before a delivery of items still to be found, and the escape as written", () => {
    const s = lastFerry();
    const fuel = s.quests.find((q) => q.id === "whose_fuel")!;
    fuel.stages[2]!.objective = { type: "deliver", ref: "steel_ingot", to: "captain_odile", n: 2 };
    settleMetStages(s, () => {});
    expect(fuel.stages.map((st) => st.objective.type)).toEqual(["talk", "talk", "deliver", "reach"]);
    expect(s.quests.find((q) => q.id === "crane_nine")!.stages[2]!.objective.type).toBe("escape");
  });
});
