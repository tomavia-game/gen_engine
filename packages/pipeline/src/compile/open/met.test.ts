/**
 * Issue #281 (study round D, `last-ferry`): two story stages passed the tick they began. Compile settles both shapes:
 * an escape from a crew its own begin sends out of sight, and a delivery to the person the stage before talked with.
 */
import { readFileSync } from "node:fs";
import { parseSpec, type GameSpec } from "@gen/spec";
import { describe, expect, it } from "vitest";
import { settleMetStages } from "./met";

const BUNDLE = new URL("../../../../../docs/study/2026-12-17/bundles/last-ferry.json", import.meta.url);
const lastFerry = (): GameSpec => parseSpec((JSON.parse(readFileSync(BUNDLE, "utf8")) as { spec: unknown }).spec);

describe("stages that pass the tick they begin (#281)", () => {
  it("an escape from the crew the stage sends becomes a run home with the crew after you", () => {
    const s = lastFerry();
    const fixes: string[] = [];
    settleMetStages(s, (m) => fixes.push(m));
    const crane = s.quests.find((q) => q.id === "crane_nine")!;
    const last = crane.stages[2]!;
    expect(last.objective).toMatchObject({ type: "reach", ref: s.open!.home });
    expect(last.text).toBe("Escape to Varga Workshop");
    // The crew is still sent: it gives chase.
    expect(last.begin?.some((a) => a.do === "spawn_enemy" && a.ref === "looter_gunman" && a.n === 3)).toBe(true);
    expect(fixes.some((f) => f.startsWith("mission crane_nine stage 3: escape teagues_crew"))).toBe(true);
  });

  it("a delivery right after a talk with the same person, of items collected before, loses the talk", () => {
    const s = lastFerry();
    settleMetStages(s, () => {});
    const fuel = s.quests.find((q) => q.id === "whose_fuel")!;
    expect(fuel.stages.map((st) => `${st.objective.type} ${st.objective.ref}`)).toEqual(["talk teague", "deliver fuel_can", "reach pier_twelve_terminal"]);
    // The delivery keeps its clock, which now counts the walk to Captain Odile, and its reward.
    expect(fuel.stages[1]!.timer).toBe(3);
    expect(fuel.stages[1]!.then.some((a) => a.do === "give_item" && a.ref === "ferry_ticket")).toBe(true);
  });

  it("keeps a talk before a delivery of items still to be found, and an escape from the law", () => {
    const s = lastFerry();
    const fuel = s.quests.find((q) => q.id === "whose_fuel")!;
    fuel.stages[2]!.objective = { type: "deliver", ref: "steel_ingot", to: "captain_odile", n: 2 };
    s.open!.wanted!.faction = "teagues_crew";
    settleMetStages(s, () => {});
    expect(fuel.stages.map((st) => st.objective.type)).toEqual(["talk", "talk", "deliver", "reach"]);
    expect(s.quests.find((q) => q.id === "crane_nine")!.stages[2]!.objective.type).toBe("escape");
  });
});
