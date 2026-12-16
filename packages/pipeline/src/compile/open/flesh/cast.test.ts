import { describe, expect, it } from "vitest";
import { parseSpec, type GameSpec } from "@gen/spec";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import { runStatic } from "@gen/verify";
import { storedRepairLines } from "../../../stored-lines";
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

  it("two gangs that list the same two kinds get one each: neither is left with nobody", () => {
    const s = city();
    const nj = s.factions!.find((f) => f.id === "nightjar")!;
    const [k1, k2] = nj.members;
    nj.members = [k1!, k2!];
    s.factions!.push({ ...nj, id: "tide_crew", name: "Tide Crew", members: [k1!, k2!], turf: ["harbor_row"] });
    settleFactionMembers(s, () => {});
    const tide = s.factions!.find((f) => f.id === "tide_crew")!;
    expect(nj.members).toHaveLength(1);
    expect(tide.members).toHaveLength(1);
    expect(new Set([...nj.members, ...tide.members])).toEqual(new Set([k1, k2]));
  });

  describe("a kind the law names in its ranks", () => {
    /** Shaped like the published courier city: the law's two-star officer is also listed by two gangs. */
    const courier = (gangB: string[]) => {
      const s = city();
      const law = s.factions!.find((f) => f.kind === "law")!;
      const officer = law.ranks.find((r) => r.enemy && law.members.includes(r.enemy))!.enemy;
      const gang = s.factions!.find((f) => f.kind === "gang")!;
      const own = gang.members.find((m) => m !== officer)!;
      gang.members = [own, officer];
      s.factions!.push({ ...gang, id: "tide_crew", name: "Tide Crew", members: gangB.map((m) => (m === "OFFICER" ? officer : m === "OWN" ? own : m)), turf: ["harbor_row"] });
      return { s, law, gang, officer, own };
    };

    it("stays with the law; both gangs lose it, and the change is told in a creator's words", () => {
      const { s, law, gang, officer } = courier(["OWN", "OFFICER"]);
      const before = structuredClone(s);
      settleFactionMembers(s, () => {});
      const tide = s.factions!.find((f) => f.id === "tide_crew")!;
      expect(law.members).toContain(officer);
      expect(gang.members).not.toContain(officer);
      expect(tide.members).not.toContain(officer);
      // Neither gang is left with nobody (the second keeps the kind both list, which stays reported as shared).
      expect(gang.members.length).toBeGreaterThan(0);
      expect(tide.members.length).toBeGreaterThan(0);
      const name = s.enemies.find((e) => e.id === officer)!.name;
      const lines = storedRepairLines(before, s);
      expect(lines.some((l) => l.includes(name) && l.includes(`no longer fight for ${gang.name}`) && l.includes(`they belong to ${law.name} only`))).toBe(true);
      for (const l of lines) expect(l).not.toMatch(/_/);
    });

    it("a gang whose ONLY kind it is keeps it: the kind stays shared and the check still reports it, no gang ships empty", () => {
      const { s, law, officer } = courier(["OFFICER"]);
      const fixes: string[] = [];
      settleFactionMembers(s, (m) => fixes.push(m));
      const tide = s.factions!.find((f) => f.id === "tide_crew")!;
      expect(tide.members).toEqual([officer]);
      expect(law.members).toContain(officer);
      expect(fixes.join(" ")).toMatch(/faction tide_crew: every kind it lists .* it keeps .* so it is not left with nobody/);
      expect(runStatic(s).issues.map((i) => i.code)).toContain("open.faction_shared_member");
    });
  });

  describe("a fighter on the wrong side (round C, #219 and #241)", () => {
    it("a crew that lists a foe the districts spawn loses it: the foe is hostile again", () => {
      const s = city();
      const foe = s.regions.flatMap((r) => r.enemies)[0]!.enemy;
      for (const f of s.factions!) f.members = f.members.filter((m) => m !== foe);
      s.factions!.push({ ...s.factions![0]!, id: "ferry_crew", name: "Ferry Crew", kind: "crew", attitude: "friendly", members: [foe], turf: [], ranks: [], rivals: [] });
      const fixes: string[] = [];
      settleFactionMembers(s, (m) => fixes.push(m));
      expect(s.factions!.find((f) => f.id === "ferry_crew")!.members).toEqual([]);
      expect(fixes.join(" ")).toMatch(new RegExp(`faction ferry_crew: ${foe} is a foe the districts spawn`));
    });

    it("a law member named for a rival group moves to it, and the law's rank answers with the rank below", () => {
      const s = city();
      const law = s.factions!.find((f) => f.kind === "law")!;
      const gang = s.factions!.find((f) => f.kind === "gang")!;
      gang.name = "Iron Road Company";
      const guard = { ...structuredClone(s.enemies[0]!), id: "iron_guard", name: "Iron Guard" };
      s.enemies.push(guard);
      law.members = [...law.members.slice(0, 5), "iron_guard"];
      const top = [...law.ranks].sort((a, b) => b.stars - a.stars)[0]!;
      const below = [...law.ranks].sort((a, b) => a.stars - b.stars).filter((r) => r.stars < top.stars).pop()!.enemy;
      top.enemy = "iron_guard";
      settleFactionMembers(s, () => {});
      expect(law.members).not.toContain("iron_guard");
      expect(gang.members).toContain("iron_guard");
      expect(law.ranks.find((r) => r.stars === top.stars)!.enemy).toBe(below);
    });

    it("a lawman whose name ties it to nobody else stays with the law", () => {
      const s = city();
      const law = s.factions!.find((f) => f.kind === "law")!;
      const before = [...law.members];
      settleFactionMembers(s, () => {});
      expect(law.members).toEqual(before);
    });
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
