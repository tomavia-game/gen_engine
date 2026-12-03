import { describe, expect, it } from "vitest";
import { CODES } from "@gen/verify";
import type { Issue } from "@gen/spec";
import { CODE_TARGETS, openTargetsFor } from "./open-repair";

const issue = (code: string, path = ""): Issue => ({ code, severity: "error", path, message: "" });

describe("open-world repair mapping", () => {
  it("maps every open-world issue code V1 defines that a section can fix", () => {
    const codes = Object.keys(CODES).filter((c) => c.startsWith("open."));
    // Warnings that need no section change, and seal issues (connections live in the skeleton's regions part).
    // open.dialogue_promise sits on dialogue paths, which the regular mapping sends to the narrative.
    const elsewhere = new Set(["open.district_not_open", "open.special_unanchored", "open.seal_kind", "open.seal_leak", "open.seal_multiple", "open.dialogue_promise"]);
    for (const c of codes) {
      if (elsewhere.has(c)) continue;
      expect(CODE_TARGETS.some(([re]) => re.test(c)), c).toBe(true);
    }
  });

  it("sends missions, crafting and settings issues to their sections", () => {
    expect(openTargetsFor(issue("open.finale", "quests"))).toContainEqual({ stage: "missions", key: "missions" });
    expect(openTargetsFor(issue("open.recipe_input", "recipes[2].inputs[0].item"))).toContainEqual({ stage: "crafting", key: "recipes" });
    expect(openTargetsFor(issue("open.wanted_ranks", "factions[0].ranks"))).toContainEqual({ stage: "sandbox", key: "factions" });
    expect(openTargetsFor(issue("open.district_missing", "regions[2].district"))).toContainEqual({ stage: "briefOpen", key: "districts" });
    expect(openTargetsFor(issue("open.seal_leak", "regions[0].connections[2]"))).toEqual([]);
  });
});
