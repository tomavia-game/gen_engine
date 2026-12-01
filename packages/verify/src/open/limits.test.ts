import { describe, expect, it } from "vitest";
import { FIXTURES, OPEN_FIXTURES } from "@gen/spec/fixtures";
import { collectText } from "../text";
import { contentLimitHits } from "./limits";

describe("content limits (code check)", () => {
  it("flags sexual content as limit 1, and as limit 2 when a minor is named", () => {
    expect(contentLimitHits("She works at the brothel by the docks.")).toEqual([{ limit: 1, match: "brothel" }]);
    expect(contentLimitHits("A teenager in lingerie.")[0]!.limit).toBe(2);
  });

  it("flags quantities next to chemicals, and assembly steps for weapon parts, as limit 4", () => {
    expect(contentLimitHits("Dissolve 40 g of pseudoephedrine first.")[0]!.limit).toBe(4);
    expect(contentLimitHits("Step 1: mix the ammonium nitrate with fuel oil.")[0]!.limit).toBe(4);
    expect(contentLimitHits("First drill out the auto sear, then fit it.")[0]!.limit).toBe(4);
  });

  it("leaves ordinary game text alone", () => {
    for (const line of [
      "Escort Ines to Gull Hall and keep her alive.",
      "Make 8 planks at the workbench.",
      "Throw a firebomb: a glass bottle with a burning rag.",
      "A naked flame lights the cave.",
      "The kids play by the fountain.",
      "Smelt 8 iron ingots at your furnace.",
      "He sells pistols, shells and a machine pistol.",
      "Black powder barrels line the pirate ship's hold.",
    ]) expect(contentLimitHits(line), line).toEqual([]);
  });

  it("finds nothing in any fixture", () => {
    for (const spec of [...Object.values(FIXTURES), ...Object.values(OPEN_FIXTURES)]) {
      const hits = collectText(spec).flatMap((s) => contentLimitHits(s.text).map((h) => `${s.path}: ${h.match}`));
      expect(hits).toEqual([]);
    }
  });
});
