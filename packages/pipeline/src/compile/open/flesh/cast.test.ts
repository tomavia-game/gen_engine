import { describe, expect, it } from "vitest";
import { parseSpec, type GameSpec } from "@gen/spec";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import { runStatic } from "@gen/verify";
import { settleCompanionTiming, settleFactionMembers } from "./cast";

const city = (): GameSpec => parseSpec(structuredClone(OPEN_FIXTURES.open_saltmarrow!));

describe("companions and crews against the story (issue #80)", () => {
  it("a companion set to join before the story meets them joins after the first mission that does", () => {
    const s = city();
    const ines = s.open!.life!.companions.find((c) => c.npc === "ines_larkspur")!;
    ines.after = "m1_wheels";
    expect(runStatic(s).issues.map((i) => i.code)).toContain("open.companion_early");
    const fixes: string[] = [];
    settleCompanionTiming(s, (m) => fixes.push(m));
    expect(ines.after).toBe("m4_witness");
    expect(fixes.join(" ")).toMatch(/companion ines_larkspur: joined after m1_wheels, before the story meets them in m4_witness/);
    expect(runStatic(s).issues.map((i) => i.code)).not.toContain("open.companion_early");
  });

  it("a crew listing its rival gang's men keeps only its own", () => {
    const s = city();
    s.factions!.push({ ...s.factions!.find((f) => f.id === "brass_gulls")!, id: "moreno_crew", name: "Moreno Crew", kind: "crew", members: ["nightjar_thug", "nightjar_shooter"], turf: [] });
    s.factions!.find((f) => f.id === "brass_gulls")!.rivals = ["nightjar"];
    settleFactionMembers(s, () => {});
    expect(s.factions!.find((f) => f.id === "moreno_crew")!.members).toEqual([]);
    expect(s.factions!.find((f) => f.id === "nightjar")!.members).toContain("nightjar_shooter");
  });

  it("the reference games are left as they are", () => {
    for (const f of Object.values(OPEN_FIXTURES)) {
      const s = parseSpec(structuredClone(f));
      const fixes: string[] = [];
      settleCompanionTiming(s, (m) => fixes.push(m));
      settleFactionMembers(s, (m) => fixes.push(m));
      expect(fixes).toEqual([]);
    }
  });
});
