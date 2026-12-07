import { describe, expect, it } from "vitest";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import { parseSpec } from "@gen/spec";
import { dropUnkeptPromises, refreshText } from "./stale";

describe("text that promises a district opens (#22)", () => {
  it("drops the promise when the shipped game seals nothing there, and keeps it when it does", () => {
    const s = structuredClone(parseSpec(OPEN_FIXTURES.open_saltmarrow!));
    const qi = s.quests.findIndex((q) => q.id === "m4_witness");
    s.quests[qi]!.desc = "Walk Ines to Gull Hall in Harbor Row. She is safe, and the gate to the Cinder Yards opens.";
    // Sealed: kept.
    expect(dropUnkeptPromises(s)).toEqual([]);
    // A repair rung opened the way (or the model never gated it): the sentence goes.
    s.regions.find((r) => r.id === "harbor_row")!.connections.find((c) => c.to === "cinder_yards")!.gate = undefined;
    const authored = structuredClone(s);
    const res = refreshText(s, authored);
    expect(s.quests[qi]!.desc).toBe("Walk Ines to Gull Hall in Harbor Row.");
    expect(res.rewrites.some((r) => r.startsWith(`quests[${qi}].desc: dropped the promise`))).toBe(true);
  });

  it("a description that was only the promise becomes the mission's first step", () => {
    const s = structuredClone(parseSpec(OPEN_FIXTURES.open_saltmarrow!));
    const qi = s.quests.findIndex((q) => q.id === "m4_witness");
    s.quests[qi]!.desc = "The gate to the Cinder Yards opens.";
    s.regions.find((r) => r.id === "harbor_row")!.connections.find((c) => c.to === "cinder_yards")!.gate = undefined;
    dropUnkeptPromises(s);
    expect(s.quests[qi]!.desc).toMatch(/Ines/);
    expect(s.quests[qi]!.desc).not.toMatch(/Cinder Yards opens/);
  });
});
