/**
 * The survival planner on a loop (issue #217, Last Ferry Out): the first recipe that makes Rivets needs a Rivet
 * Press, which costs Rivets; the Rusted Hulk that drops them needs a pick made at that press. The Stone Beetles of
 * the start district drop Rivets. A person hunts them; the bot used to report "no way to make rivet without
 * needing it first" and stop. The reduced fixture is open/loop.fixture.ts.
 */
import { describe, expect, it } from "vitest";
import { buildWorld } from "@gen/worldgen";
import { missionPlan } from "../../open/plan";
import { rivetLoop } from "../../open/loop.fixture";
import { playMission } from "./playtest";

/** The first mission from a fresh start: what the player holds at the start of the game and nothing else. */
const fresh = (spec: ReturnType<typeof rivetLoop>) => {
  const first = missionPlan(spec).missions.find((m) => m.quest === "q1_first_light")!;
  return { ...first, injection: { ...first.injection, items: Object.fromEntries(spec.player.items.map((i) => [i.item, i.n])) } };
};

describe("the bot tries an item's other sources when a recipe loops back on itself", () => {
  it("hunts the enemies of the start district that drop the item the first mission asks for", () => {
    const spec = rivetLoop({ dropper: true });
    const run = playMission(spec, buildWorld(spec, 1), 1, fresh(spec), { cap: 300 }).run;
    expect(run.outcome, `${JSON.stringify(run.stuck)}\n${run.log.slice(-30).join("\n")}`).toBe("done");
    expect(run.log.some((l) => /hunt stone_beetle for rivet/.test(l)), run.log.join("\n")).toBe(true);
  }, 300_000);

  it("with no other source, calls the stage stuck and names every source it found closed", () => {
    const spec = rivetLoop();
    const run = playMission(spec, buildWorld(spec, 1), 1, fresh(spec), { cap: 120 }).run;
    expect(run.outcome).not.toBe("done");
    expect(run.stuck?.note ?? "", JSON.stringify(run.stuck)).toMatch(/every source of rivet is closed \(r_rivet: .*; no block, enemy, pickup or shop gives it now\)/);
  }, 200_000);
});
