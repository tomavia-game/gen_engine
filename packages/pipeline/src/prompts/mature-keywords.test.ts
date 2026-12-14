/** The keyword backup of theme detection (#121): a detective or an inspector is not "police". */
import { describe, expect, it } from "vitest";
import { themesFromKeywords } from "./mature";

/** The prompt of Pearls in the Snow (docs/study/2026-12-14/hotel-heron.md). */
const PEARLS = "A detective mystery with no fighting at all. I am an inspector snowed in at a seaside hotel where the owner's pearl necklace has vanished. Walk the hotel from above, question six guests, search their rooms for clues, catch people in lies by showing them what I found, and at the end accuse one of them in the dining room. The ending depends on whether I accuse the right guest.";

describe("theme keywords", () => {
  it("a cosy detective mystery with an inspector raises no theme", () => {
    expect(themesFromKeywords(PEARLS)).toEqual([]);
  });

  it("police work is still police", () => {
    expect(themesFromKeywords("dodge the cops in a stolen car")).toContain("police");
    expect(themesFromKeywords("a city where the police chase you")).toContain("police");
  });
});
