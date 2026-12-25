import { describe, expect, it } from "vitest";
import { parseSpec } from "@gen/spec";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import { buildWorld } from "@gen/worldgen";
import { missionPlan } from "../../open/plan";
import { openPlaytests } from "./playtest";

describe("a station put down away from home", () => {
  it("stands where the player can walk to and does not shut the way out of a hollow", () => {
    const raw = OPEN_FIXTURES.open_sundered_vale!;
    const spec = parseSpec({ ...raw, meta: { ...raw.meta, gen: 3 } });
    const full = missionPlan(spec);
    const plan = { ...full, missions: full.missions.filter((m) => m.quest === "q4_iron") };
    const rep = openPlaytests(spec, (s) => buildWorld(spec, s), { seeds: [4], plan, bot: { drill: true, maxRetries: 2 }, extras: false, chain: false });
    const run = rep.runs.find((r) => r.quest === "q4_iron")!;
    expect(run.stuck?.note ?? "").toBe("");
    expect(run.outcome).toBe("done");
  }, 120_000);
});
