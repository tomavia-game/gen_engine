import { describe, expect, it } from "vitest";
import type { Axes } from "../authoring/axes";
import { NO_FIGHTING, axesText } from "./stages";

const axes = (combat: string): Axes => ({
  view: "top", genre: "adventure", combat, structure: "linear", progression: "none", narrative: "light", mood: "cozy", length: "short",
  difficulty: "relaxed", references: [],
} as unknown as Axes);

describe("the axes of a game with no fighting (study #49)", () => {
  it("tell every stage what the promise rules out", () => {
    const text = axesText(axes("none"));
    expect(text).toContain(NO_FIGHTING);
    expect(text).toMatch(/no bosses/);
    expect(text).toMatch(/Creatures that hurt the player are fighting too: name none in the plan/);
    expect(text).toMatch(/won by finishing its main quest or its finale/);
  });

  it("leave every other game's prompt as it was", () => {
    for (const combat of ["close", "ranged", "mixed"]) expect(axesText(axes(combat))).not.toContain("No fighting, and that is a promise");
  });
});
