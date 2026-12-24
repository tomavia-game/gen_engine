import { describe, expect, it } from "vitest";
import { teachRequest, withFactPromise } from "./teach";

const PHARAOH = "A puzzle game for children about ancient Egypt, with no fighting. I am a young scribe exploring a pyramid with my cat. Push stone blocks onto plates, light torches in the right order, match hieroglyphs to their meaning, and collect seven golden scarabs. Each room teaches me one true fact about Egypt. The last room opens the hall of the sun.";

describe("a request to teach facts is read from its words (#297)", () => {
  it.each([
    [PHARAOH, "Egypt"],
    ["An educational platformer about volcanoes for my class.", "volcanoes"],
    ["Explore the solar system. Each planet shows one real fact.", ""],
    ["A game about the solar system. Each planet shows one real fact.", "the solar system"],
    ["Teach kids about bees while they gather honey.", "bees"],
    ["Fly between islands and learn fun facts about whales!", "whales"],
  ])("%s", (prompt, subject) => expect(teachRequest(prompt)).toBe(subject));

  it.each([
    "Each boss has clear attacks I can learn to dodge, and I pick one new power after each win.",
    "I learn a new move on each street, and the last delivery is the clock tower.",
    "In fact, the hero is a ghost. Teach the bandits a lesson.",
    "A detective game where I learn about the murder and find the true facts about the case.",
    "An old monk teaches me about the forest spirits.",
    "A game about Egypt, not an educational one, with no facts about history.",
    "A wizard school where I learn spells.",
  ])("asks for no lesson: %s", (prompt) => expect(teachRequest(prompt)).toBe(""));

  it("the brief's own unchecked line gives way to the machine check, and the truth stays told as unchecked", () => {
    const brief = { checklist: [
      { text: "Each solved room shows one true fact about ancient Egypt.", check: "manual", ref: "", n: 0 },
      { text: "Push-block puzzles.", check: "manual", ref: "", n: 0 },
    ] };
    const out = withFactPromise(brief, "Egypt").checklist as { text: string; check: string; ref: string }[];
    expect(out.map((c) => [c.check, c.text])).toEqual([
      ["manual", "Push-block puzzles."],
      ["fact_per_region", "A fact about Egypt is shown in each place."],
      ["manual", "Every fact about Egypt is true."],
    ]);
    expect(withFactPromise(brief, undefined)).toBe(brief);
    expect(withFactPromise({ checklist: out }, "Egypt").checklist).toBe(out);
  });
});
