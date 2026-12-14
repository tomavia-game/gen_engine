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

// Recorded again on the Milestone 1 tree (065061ef), once, after the other streams' open-world changes were merged:
// m5_relays is 5.3 s shorter (the drive to the yard, and hiding on foot instead of by car); q4_iron plays the same
// log in the same 78 s and only its saved state differs.
const CASES = [
  // A timed stage with driving and an escape, and a survival mission of gathering, crafting and building.
  // m5_relays, Milestone 2 tree: 76.6 s -> 100.7 s, still done on the first try. Cause: the vehicle speed floor
  // (sim open/vehicles/top.ts, VEHICLE.minOverSprint 1.5, stream C c3bb1697, #131): the same drive, then one more
  // wanted star during the escape on foot and about 24 s longer hiding.
  { fixture: "open_saltmarrow", quest: "m5_relays", seconds: 100.7, hash: "16cd16cd081243ee" },
  // q4_iron, Milestone 2 tree: same 78 s and the same play; only the hash moves. Cause: one line of text in the saved
  // state, the companion to-do line (sim open/life/todo.ts, stream C 2653037b, review item 7a).
  { fixture: "open_sundered_vale", quest: "q4_iron", seconds: 78, hash: "22244eeb23eaa31f" },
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
