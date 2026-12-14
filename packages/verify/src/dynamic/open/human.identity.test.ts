/**
 * The open-world bot without a person at the controls plays exactly as it did before the human model
 * (stream G): the hashes below were recorded from commit 5efe50b, before OpenBot took `human`, and cover
 * the run's log and the sim's whole saved state at the end. A change here is a change to every open-world
 * playtest, not only the human pass.
 */
import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { HUMAN, parseSpec } from "@gen/spec";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import { buildWorld } from "@gen/worldgen";
import { missionPlan } from "../../open/plan";
import { Human } from "../human/human";
import { playMission } from "./playtest";

const CASES = [
  // A timed stage with driving and an escape, and a survival mission of gathering, crafting and building.
  { fixture: "open_saltmarrow", quest: "m5_relays", seconds: 81.9, hash: "a9ee5676a4097948" },
  { fixture: "open_sundered_vale", quest: "q4_iron", seconds: 78, hash: "9bb1305a42c3869e" },
] as const;

describe("the open-world bot with no human", () => {
  for (const c of CASES) {
    it(`plays ${c.quest} as before (seed 1)`, () => {
      const spec = parseSpec(OPEN_FIXTURES[c.fixture]);
      const world = buildWorld(spec, 1);
      const m = missionPlan(spec).missions.find((x) => x.quest === c.quest)!;
      const { run, sim } = playMission(spec, world, 1, m);
      expect(run.outcome).toBe("done");
      expect(run.seconds).toBe(c.seconds);
      expect(createHash("sha256").update(run.log.join("\n")).update(sim.save()).digest("hex").slice(0, 16)).toBe(c.hash);
      // The pace log only reads: it is there with or without a person.
      expect(run.stages?.length).toBeGreaterThan(0);
    });
  }

  it("with a person the same mission is slower and still passes", () => {
    const spec = parseSpec(OPEN_FIXTURES.open_saltmarrow);
    const world = buildWorld(spec, 1);
    const m = missionPlan(spec).missions.find((x) => x.quest === "m5_relays")!;
    const human = new Human(HUMAN.average, 7);
    const { run } = playMission(spec, world, 1, m, { human });
    expect(run.outcome).toBe("done");
    expect(run.seconds).toBeGreaterThan(CASES[0].seconds);
    expect(human.tally.readSeconds).toBeGreaterThan(5);
  });
});
