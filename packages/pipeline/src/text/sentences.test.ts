import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { endsCutOff, parseSpec, type GameSpec } from "@gen/spec";
import { dropStale } from "./stale";
import { goalTemplate, questTitleTemplate, trimToSentences } from "./templates";
import { clip } from "../util/text";

/** Pearls in the Snow (study 2026-12-14, hotel-heron): the game whose lines were cut at "Mr." (#65). */
const hotel = (): GameSpec => {
  const url = new URL("../../../../docs/study/2026-12-14/bundles/hotel-heron.json", import.meta.url);
  return parseSpec(JSON.parse(readFileSync(fileURLToPath(url), "utf8")).spec);
};

describe("sentences with titles (#65)", () => {
  it("dropStale removes a whole sentence, not the part after Mr.", () => {
    const win = "You accused Mr. Finch. He hid the Pearl Necklace in the ice. Mrs. Hale can finally sleep, and the hotel is safe.";
    expect(dropStale(win, ["Pearl Necklace"])).toBe("You accused Mr. Finch. Mrs. Hale can finally sleep, and the hotel is safe.");
    expect(dropStale("You named Mr. Finch. Case closed.", ["Storm Lantern"])).toBe("You named Mr. Finch. Case closed.");
  });

  it("trimToSentences keeps a title with its name", () => {
    expect(trimToSentences("You named Mr. Finch. Case closed. The pearls are home and the guests can go.", 40)).toBe("You named Mr. Finch. Case closed.");
  });

  it("clip never leaves a quest title ending in a title", () => {
    const t = clip("Find the Ledger Page at the Room of Mr. Finch", 44);
    expect(t).not.toMatch(/\b(Mr|Mrs|Dr|of|the)\.?$/);
    expect(endsCutOff(t)).toBe(false);
  });

  it("the hotel's goal and quest title from templates have an object and no cut", () => {
    const s = hotel();
    const goal = goalTemplate(s);
    expect(goal).not.toBe("Decide what to do.");
    expect(endsCutOff(goal)).toBe(false);
    const title = questTitleTemplate(s, 0);
    expect(title).toBe("Find the Ledger Page");
    expect(endsCutOff(title)).toBe(false);
  });
});
