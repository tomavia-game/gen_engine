import { describe, expect, it } from "vitest";
import { parseSpec } from "@gen/spec";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import { buildWorld } from "@gen/worldgen";
import { missionPlan } from "../../open/plan";
import { playMission } from "./playtest";

describe("reference games beyond the acceptance seeds", () => {
  it("city seed 10: the first mission's van is parked where it can drive off, and the mission passes", () => {
    const spec = parseSpec(OPEN_FIXTURES.open_saltmarrow!);
    const m = missionPlan(spec).missions.find((x) => x.quest === "m1_wheels")!;
    const { run } = playMission(spec, buildWorld(spec, 10), 10, m);
    expect(run.outcome, JSON.stringify(run.stuck)).toBe("done");
  }, 120_000);

  it("vale seed 10: the finale's walk reaches the Ember Spire and its boss", () => {
    const spec = parseSpec(OPEN_FIXTURES.open_sundered_vale!);
    const m = missionPlan(spec).missions.find((x) => x.kind === "finale")!;
    const { run } = playMission(spec, buildWorld(spec, 10), 10, m);
    expect(run.outcome === "done" || (run.bossStarts ?? []).some((b) => b.ref === "hollow_king"), JSON.stringify(run.stuck)).toBe(true);
    expect(run.outcome).not.toBe("softlock");
  }, 120_000);
});
