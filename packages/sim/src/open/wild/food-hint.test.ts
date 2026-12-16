/** #164 (sky-shepherd): the first-food hint fits the game: no hunger named without hunger, taming food is for taming. */
import { describe, expect, it } from "vitest";
import { parseSpec } from "@gen/spec";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import { foodHint } from "./logic";

describe("the first food's hint", () => {
  const vale = parseSpec(OPEN_FIXTURES.open_sundered_vale!);
  const apple = { id: "some_apple", name: "Apple" };

  it("names hunger only in a game that has it", () => {
    const hungry = structuredClone(vale);
    hungry.open!.needs = { hunger: 3, warmth: 0 };
    expect(foodHint(hungry, apple)).toBe("Eat Apple with {item}, or from your inventory. Food fills your hunger and heals a little.");
    const none = structuredClone(vale);
    delete none.open!.needs;
    expect(foodHint(none, apple)).toBe("Eat Apple with {item}, or from your inventory, to heal a little.");
    none.open!.needs = { hunger: 0, warmth: 2 };
    expect(foodHint(none, apple)).not.toMatch(/hunger/);
  });

  it("says a taming food is for taming, with the key the tame step uses, and does not offer it as a snack", () => {
    const c = vale.creatures!.find((x) => x.food)!;
    const food = vale.items.find((i) => i.id === c.food)!;
    const hint = foodHint(vale, food);
    expect(hint).toContain(`${food.name} tames`);
    expect(hint).toContain(c.name);
    expect(hint).toContain("{interact}");
    expect(hint).not.toMatch(/^Eat /);
  });
});
