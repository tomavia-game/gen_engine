import { describe, expect, it } from "vitest";
import type { BriefOut } from "../authoring/schemas";
import { storyFaults } from "./fit";

const brief = (over: Partial<BriefOut>): BriefOut => ({ story: "", tagline: "", choice: "", beats: [], cast: [], items: [], bosses: [], ...over }) as unknown as BriefOut;
const boss = (name: string, concept: string) => ({ name, title: "", concept, phases: [], region: "" });

describe("a brief whose story does not hold up", () => {
  it("names a boss who means no harm", () => {
    expect(storyFaults(brief({ bosses: [boss("Button", "a frightened carthorse loose on the hill road")] }), "a delivery game")[0]).toContain("Button");
    expect(storyFaults(brief({ bosses: [boss("Inez Duarte", "the driver who sold you to the police")] }), "a street racer")).toEqual([]);
  });

  it("names a plot about papers, unless the creator asked for one", () => {
    const b = brief({ story: "The forged deed is in the ledger.", beats: ["Find the receipt."] });
    expect(storyFaults(b, "a frontier heist")).toHaveLength(1);
    expect(storyFaults(b, "a clerk hunting a missing ledger")).toEqual([]);
  });
});
