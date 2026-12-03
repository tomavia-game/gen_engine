import { describe, expect, it } from "vitest";
import { parseSpec, type SimState } from "@gen/spec";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import { eatChoice, keptFoods, starvingFood } from "./eat";

const vale = parseSpec(OPEN_FIXTURES.open_sundered_vale);

/** Just the parts of the state eating reads. */
function state(hunger: number | undefined, inventory: Record<string, number>, quest = "", stage = 0): SimState {
  return {
    mode: "playing",
    boss: null,
    player: { inventory },
    quests: quest ? [{ id: quest, state: "active", stage }] : [],
    open: { needs: hunger === undefined ? null : { hunger } },
  } as unknown as SimState;
}

describe("the bot's eating", () => {
  it("eats the most filling food when hungry, nothing when fed or without needs", () => {
    expect(eatChoice(vale, state(0.3, { raw_venison: 2, roast_venison: 1 }), "q1_first_light")).toBe("roast_venison");
    expect(eatChoice(vale, state(0.8, { roast_venison: 1 }), "q1_first_light")).toBeNull();
    expect(eatChoice(vale, state(undefined, { roast_venison: 1 }), "q1_first_light")).toBeNull();
  });

  it("keeps the food the rest of the mission needs until the bar is nearly empty", () => {
    // Fire and Food: the venison is cooked and fed to the fox pup later in the mission.
    const kept = keptFoods(vale, state(0.3, {}, "q2b_hearth", 1), "q2b_hearth");
    expect(kept.has("raw_venison")).toBe(true);
    expect(kept.has("roast_venison")).toBe(true);
    expect(kept.has("milk")).toBe(false);
    expect(eatChoice(vale, state(0.3, { raw_venison: 2 }, "q2b_hearth", 1), "q2b_hearth")).toBeNull();
    expect(eatChoice(vale, state(0.3, { raw_venison: 2, milk: 1 }, "q2b_hearth", 1), "q2b_hearth")).toBe("milk");
    expect(eatChoice(vale, state(0.05, { raw_venison: 2 }, "q2b_hearth", 1), "q2b_hearth")).toBe("raw_venison");
  });

  it("starving with nothing to eat names a food an animal drops, to hunt for", () => {
    expect(starvingFood(vale, state(0.05, {}))).toBe("raw_venison");
    expect(starvingFood(vale, state(0.05, { milk: 1 }))).toBeNull();
    expect(starvingFood(vale, state(0.5, {}))).toBeNull();
  });
});
