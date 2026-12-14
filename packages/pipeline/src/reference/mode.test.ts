import { describe, expect, it } from "vitest";
import { buildPack, queryOf } from "./pack";
import { offeredCombinations, referenceBlock } from "./block";
import { packForMode, referenceMode } from "./mode";
import { FIXTURE_REQUESTS, fixtureCard } from "./testkit";

describe("PIPELINE_REFERENCES", () => {
  it("is art only when unset or unknown, off for 0 and off, all for all", () => {
    expect(referenceMode({})).toBe("art");
    expect(referenceMode({ PIPELINE_REFERENCES: "" })).toBe("art");
    expect(referenceMode({ PIPELINE_REFERENCES: "art" })).toBe("art");
    expect(referenceMode({ PIPELINE_REFERENCES: "yes" })).toBe("art");
    expect(referenceMode({ PIPELINE_REFERENCES: "0" })).toBe("off");
    expect(referenceMode({ PIPELINE_REFERENCES: "OFF" })).toBe("off");
    expect(referenceMode({ PIPELINE_REFERENCES: "all" })).toBe("all");
  });

  it("in art mode the stages' pack keeps art, world slots and sprites and has nothing for the prompt block", () => {
    for (const id of ["side_emberwake", "open_sundered_vale"]) {
      const pack = buildPack(queryOf(FIXTURE_REQUESTS[id]!), [fixtureCard(id)])!;
      expect(referenceBlock(pack, "skeleton") + referenceBlock(pack, "open")).not.toBe("");
      const art = packForMode(pack, "art")!;
      expect(art.art).toEqual(pack.art);
      expect(art.world).toEqual(pack.world);
      expect(art.sprites).toEqual(pack.sprites);
      expect(art.sources).toEqual(pack.sources);
      for (const stage of ["skeleton", "encounters", "open"] as const) expect(referenceBlock(art, stage)).toBe("");
      expect(offeredCombinations(art, ["skeleton", "encounters", "open"])).toBe(0);
      expect(packForMode(pack, "all")).toBe(pack);
      expect(packForMode(pack, "off")).toBeNull();
    }
    expect(packForMode(null, "art")).toBeNull();
  });
});
