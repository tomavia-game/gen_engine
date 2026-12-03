import { describe, expect, it } from "vitest";
import { ABILITIES, ITEM_KINDS, LAYOUTS, OBJECTIVES, TREATMENTS, VEHICLE_KINDS, available } from "@gen/spec";
import { DISABLED_ELSEWHERE, describeOpen, isFleshVocab, isOpenVocab, openAvailable, openFamilyFor, regionalAvailable, vocabFor } from "./open";
import { VOCAB_TABLES } from "./vocab_check";

describe("open-world vocabulary", () => {
  it("accounts for every disabled id: open-world vocabulary or disabled for another reason", () => {
    const unknown: string[] = [];
    for (const [name, table] of Object.entries(VOCAB_TABLES)) {
      for (const [id, e] of Object.entries(table)) {
        if (e.enabled === false && !isOpenVocab(table, id) && !isFleshVocab(table, id) && !DISABLED_ELSEWHERE.includes(id)) unknown.push(`${name}.${id}`);
      }
    }
    expect(unknown).toEqual([]);
  });

  it("offers a fleshing-out id to open worlds only once it is enabled, and never to other games", () => {
    for (const [name, table] of Object.entries(VOCAB_TABLES)) {
      for (const [id, e] of Object.entries(table)) {
        if (!isFleshVocab(table, id)) continue;
        expect(openAvailable(table).includes(id), `${name}.${id} open`).toBe(e.enabled !== false);
        expect(regionalAvailable(table).includes(id), `${name}.${id} regional`).toBe(false);
      }
    }
  });

  it("adds open-world ids to what an open world may use, in table order, and nothing for other games", () => {
    expect(openAvailable(LAYOUTS, "top")).toContain("top_open");
    expect(openAvailable(LAYOUTS, "side")).not.toContain("top_open");
    expect(openAvailable(OBJECTIVES, "top").indexOf("reach")).toBeLessThan(openAvailable(OBJECTIVES, "top").indexOf("steal"));
    expect(openAvailable(ABILITIES, "top")).toContain("hotwire");
    expect(openAvailable(TREATMENTS)).not.toContain("neon");
    expect(openAvailable(VEHICLE_KINDS, "top")).toContain("car");
    // Other games see the enabled vocabulary without the open-world ids, old or new.
    expect(vocabFor(OBJECTIVES, "top", false)).toEqual(
      available(OBJECTIVES, "top").filter((id) => !isOpenVocab(OBJECTIVES, id) && !isFleshVocab(OBJECTIVES, id)),
    );
    expect(vocabFor(OBJECTIVES, "top", false)).not.toContain("steal");
    expect(regionalAvailable(ITEM_KINDS)).not.toContain("tool");
    expect(regionalAvailable(ITEM_KINDS)).toContain("key");
    expect(describeOpen(OBJECTIVES, "top")).toContain("- steal:");
  });

  it("maps genres to families", () => {
    expect(openFamilyFor("city_sandbox")).toBe("city");
    expect(openFamilyFor("survival_sandbox")).toBe("survival");
    expect(openFamilyFor("open_adventure")).toBe("core");
    expect(openFamilyFor("city_sandbox", "survival_sandbox")).toBe("both");
    expect(openFamilyFor("top_down_adventure")).toBe("");
  });
});
