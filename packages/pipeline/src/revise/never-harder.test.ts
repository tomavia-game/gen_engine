/**
 * An edit that does not ask for a harder game never publishes a fight harder than the published one
 * (never-harder.ts), on the stored open-world western of the 2026-12-16 study: its published record holds the boss
 * at health x0.51 and damage x0.25, and a live edit that added a chase published him at x1 and x1.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { parseSpec, type GameSpec } from "@gen/spec";
import { build, type RepairResult } from "../stages/repair";
import { holdPublished } from "./never-harder";
import { runRevisionDetailed } from "./run";
import { reviseSetup, triageOut, type EditAnswer } from "./testkit";
import type { CheckBossFight } from "./confirm";

const stored = JSON.parse(readFileSync(path.join(__dirname, "../../../../docs/study/2026-12-16/data/dry-gulch/bundle.json"), "utf8")) as { spec: unknown; balance: Record<string, number> };
const spec: GameSpec = parseSpec(stored.spec);
const boss = "cornelius_vane";
const unmeasured: CheckBossFight = (s) => ({ measured: false, pass: false, difficulty: s.meta.difficulty, profile: "average" });

describe("the published numbers hold against a fresh measurement", () => {
  it("the stored record is the one the study found", () => {
    expect(stored.balance).toEqual({ [`${boss}.hp`]: 0.51, [`${boss}.damage`]: 0.25 });
  });

  it("per key the lower of published and fresh: a fresh record with no entry for the boss does not raise him", () => {
    expect(holdPublished({}, stored.balance, spec, [])).toEqual({ balance: stored.balance, kept: [`${boss}.damage`, `${boss}.hp`] });
    // A fresh number that is easier stands; one that is harder is held.
    expect(holdPublished({ [`${boss}.hp`]: 0.56, [`${boss}.damage`]: 0.23 }, stored.balance, spec, []).balance).toEqual({ [`${boss}.hp`]: 0.51, [`${boss}.damage`]: 0.23 });
    // A key the published record does not have is x1: a fresh number above it is held at x1, below it stands.
    const enemy = spec.enemies[0]!.id;
    expect(holdPublished({ [`${enemy}.damage`]: 1.25 }, stored.balance, spec, []).balance[`${enemy}.damage`]).toBe(1);
    expect(holdPublished({ [`${enemy}.damage`]: 0.8 }, stored.balance, spec, []).balance[`${enemy}.damage`]).toBe(0.8);
  });

  it("only a request about difficulty may raise a number: the boss named, or the whole game", () => {
    const fresh = { [`${boss}.hp`]: 0.9, [`${boss}.damage`]: 0.6 };
    expect(holdPublished(fresh, stored.balance, spec, [{ target: "boss", ref: boss, direction: "harder", steps: 1 }]).balance).toEqual(fresh);
    expect(holdPublished(fresh, stored.balance, spec, [{ target: "game", ref: "", direction: "harder", steps: 1 }]).balance).toEqual(fresh);
    // Easier, speed, or another thing made harder do not lift the hold for him.
    expect(holdPublished(fresh, stored.balance, spec, [{ target: "boss", ref: boss, direction: "easier", steps: 1 }]).balance).toEqual(stored.balance);
    expect(holdPublished(fresh, stored.balance, spec, [{ target: "enemy", ref: spec.enemies[0]!.id, direction: "harder", steps: 1 }]).balance).toEqual(stored.balance);
    expect(holdPublished(fresh, stored.balance, spec, [{ target: "game", ref: "", direction: "harder", steps: 1, aspect: "speed" }]).balance).toEqual(stored.balance);
  });

  it("the live edit, through the path that rebuilds the game: the boss ships at his published numbers and no line says he is harder", async () => {
    const wolf: Record<string, EditAnswer> = {
      revise_skeleton_fighters: () => ({ enemies: [{ id: "road_agent", name: "Road Agent", archetype: "charger", lookTags: "masked rider in a long coat", toughness: 2, speed: 3, power: 2, aggression: 3, element: "none", flying: false, minion: "", drops: [] }] }),
    };
    const s = reviseSetup(spec, "Add a stagecoach chase where I catch the rail baron's payroll coach before it reaches the station.", triageOut({ areas: ["enemies"], adds: true }), wolf, { balance: stored.balance });
    // Verification replaced: the rebuilt game passes and its fresh record has no entry for the boss, as on the live run.
    const verify = async (run: Parameters<typeof build>[0], sections: Parameters<typeof build>[1]): Promise<RepairResult> => {
      const out = build(run, sections).spec;
      return {
        spec: out, sections, rounds: 0, degraded: [], compileRepairs: [], changes: [],
        report: { ok: true, issues: [], playtests: [{ seed: 1, outcome: "won", seconds: 60, kills: 0, damageTaken: 0, questsDone: out.quests.map((x) => x.id), regionsVisited: out.regions.map((x) => x.id), bossFights: {} } as never], balance: {}, checklist: [], ms: 0 },
        ladder: { path: "first", fullRuns: 1, seeds: [], fixes: [], codes: new Set(), runs: [], steps: [], cut: [], authoredRegions: out.regions.length },
      } as unknown as RepairResult;
    };
    const r = await runRevisionDetailed(s.input, s.h.host, { models: s.models, meter: s.meter, clock: s.clock, verify: verify as never, check: unmeasured, storedFails: async () => false });
    expect(r.debug.path).toBe("sections");
    expect(r.output.outcome).toBe("published");
    expect(r.output.bundle!.balance).toEqual(stored.balance);
    expect(r.debug.balance.keptAsPublished).toEqual([`${boss}.damage`, `${boss}.hp`]);
    expect(r.output.changes.join(" ")).not.toMatch(/Cornelius Vane/);
  }, 240_000);
});

describe("#167: a one-enemy revision does not re-balance the boss upward (Straw Sentinel)", () => {
  // The stored game before the live revision "Make the crows a little slower.", whose record then raised the Stag to
  // health x2.31 and damage x1.34. The edit asked about one enemy's speed: the published numbers hold.
  const pw = JSON.parse(readFileSync(path.join(__dirname, "../../../../docs/study/2026-12-14/data/pumpkin-watch/bundle.json"), "utf8")) as { spec: unknown; balance: Record<string, number> };
  const pwSpec = parseSpec(pw.spec);
  it("the fresh numbers the revision measured are held at the published ones", () => {
    expect(pw.balance).toEqual({ "harvest_moon_stag.hp": 1.46, "harvest_moon_stag.damage": 1.05 });
    const crowsSlower = [{ target: "enemy" as const, ref: "night_crow", direction: "easier" as const, steps: 1 as const, aspect: "speed" as const }];
    const held = holdPublished({ "harvest_moon_stag.hp": 2.31, "harvest_moon_stag.damage": 1.34 }, pw.balance, pwSpec, crowsSlower);
    expect(held.balance).toEqual(pw.balance);
    expect(held.kept.sort()).toEqual(["harvest_moon_stag.damage", "harvest_moon_stag.hp"]);
  });
});

