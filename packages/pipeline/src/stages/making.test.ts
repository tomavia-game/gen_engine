import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { makeRequest, makingNotice, makingRef, withMakePromise } from "./making";

const ROUNDS = fileURLToPath(new URL("../../../../scripts/study/rounds/", import.meta.url));
const stored = readdirSync(ROUNDS, { recursive: true, encoding: "utf8" })
  .filter((f) => /^[a-z]\/\d\d-.*\.json$/.test(f))
  .map((f) => ({ f, prompt: String((JSON.parse(readFileSync(ROUNDS + f, "utf8")) as { prompt?: string }).prompt ?? "") }));
const RAMEN = stored.find((s) => s.f === "f/01-ramen-run.json")!.prompt;

describe("a request to make something (#321)", () => {
  it.each([
    [RAMEN, "cook ramen bowl"],
    ["I bake bread for the village.", "bake bread"],
    ["A baking game in a mountain town.", "bake cake"],
    ["Find herbs in the woods and brew a healing potion for the queen.", "brew healing potion"],
    ["Gather ore and forge a sword for the captain.", "forge sword"],
    ["I want to craft wooden toys from driftwood.", "craft wooden toy"],
    ["Mix potions in a tower.", "mix potion"],
    ["I run a small café: serve coffee and cakes to the neighbours.", "make coffee"],
    ["Learn to cook.", "cook meal"],
    ["A cooking adventure about pizzas.", "cook pizza"],
  ])("%s", (prompt, ref) => expect(makingRef(makeRequest(prompt)!)).toBe(ref));

  it.each([
    "A walk through a kitchen with no cooking.",
    "I never cook a meal, I only eat.",
    "I am a tiny line cook with a ladle fighting giant kitchen monsters.",
    "Rescue the captain, the cook and the sailor.",
    "Trouble is brewing in the old harbour.",
    "Forge alliances with three villages and forge ahead.",
    "Stop the witch who wants to brew a curse.",
    "My craft lands on a dead moon.",
    "Serve the king and make peace.",
    "Mix of puzzles and platforming.",
  ])("asks for nothing to be made: %s", (prompt) => expect(makeRequest(prompt)).toBeNull());

  it("of the stored study prompts only the cooking game and the open-world survival games ask for it", () => {
    const hit = stored.filter((s) => makeRequest(s.prompt)).map((s) => `${s.f.slice(5, -5)}: ${makingRef(makeRequest(s.prompt)!)}`);
    expect([...new Set(hit)].sort()).toEqual(["ice-shelf: craft tool", "last-ferry: craft weapon", "oasis-keepers: craft tool", "palm-castaway: craft axe", "ramen-run: cook ramen bowl"]);
  });
});

describe("what the sheet says before anything is spent (#321)", () => {
  it("names what the prompt asks for and the engine lacks", () => {
    const n = makingNotice(RAMEN);
    expect(n).toContain("get the finished ramen bowl and bring it to someone, once.");
    expect(n).toContain("There are no customers who come and order, days that pass or pay for each one you make.");
    expect(n.length).toBeLessThanOrEqual(400);
    expect(makingNotice(RAMEN, true)).toBe("");
    expect(makingNotice("A platformer about a fox.")).toBe("");
  });

  it("adds one checklist line, once, and nothing without a request", () => {
    const brief = { checklist: [{ text: "A shop.", check: "has_shop" }] };
    const out = withMakePromise(brief, "cook ramen bowl");
    expect(out.checklist[1]).toMatchObject({ check: "makes_item", ref: "cook ramen bowl", text: "You cook a ramen bowl from what you gather and hand it to someone." });
    expect(withMakePromise(out, "cook ramen bowl")).toBe(out);
    expect(withMakePromise(brief, undefined)).toBe(brief);
  });
});
