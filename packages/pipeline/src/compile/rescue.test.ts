/**
 * "Rescue" that is only a conversation (#106), on the shipped Drowned Archive: "Free Pell in the
 * Upper Stacks" is a talk and Pell stays; the text must not promise more.
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { parseSpec, type GameSpec } from "@gen/spec";
import { FIXTURES } from "@gen/spec/fixtures";
import { honestRescues } from "./rescue";

const bundle = JSON.parse(readFileSync(fileURLToPath(new URL("../../../../docs/study/2026-12-14/bundles/drowned-archive.json", import.meta.url)), "utf8"));
const archive = (): GameSpec => parseSpec(JSON.parse(JSON.stringify(bundle.spec ?? bundle)));

describe("a rescue that is a conversation (#106)", () => {
  it("the stage says to find the person where they stay", () => {
    const s = archive();
    honestRescues(s, () => {});
    const stages = s.quests.find((q) => q.id === "rescue_scribes")!.stages.map((x) => x.text);
    expect(stages).toContain("Find Pell in Upper Stacks");
    expect(stages.some((t) => /^(Free|Rescue|Save)\b/.test(t))).toBe(false);
  });

  it("drops a win sentence and a line that claim a return that did not happen", () => {
    const s = archive();
    s.win.text = "You defeated the Ink Warden. Pell is back home in Quillby Town. The archive glows again.";
    const pell = s.dialogues.find((d) => d.id === s.npcs.find((n) => n.id === "pell")!.dialogue)!;
    pell.nodes[0]!.text = "Thank you! I will go back to Quillby Town now. Talk to Ivo at Ivo's Raft.";
    honestRescues(s, () => {});
    expect(s.win.text).toBe("You defeated the Ink Warden. The archive glows again.");
    expect(pell.nodes[0]!.text).toBe("Thank you! Talk to Ivo at Ivo's Raft.");
  });

  it("leaves games without a rescue alone", () => {
    for (const fx of [FIXTURES.side_emberwake!, FIXTURES.top_lanternfox!]) {
      const s = structuredClone(fx);
      const log: string[] = [];
      honestRescues(s, (m) => log.push(m));
      expect(log).toEqual([]);
      expect(s).toEqual(fx);
    }
  });
});
