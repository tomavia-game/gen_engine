/**
 * The escape rule (#211, SIM_ESCAPE_ALIVE): in a game played under it, a knockout or an arrest fails an escape stage
 * instead of passing it, and its Retry puts the stars back. The bot must still win the escape by escaping, also when
 * the stage is failed on purpose and retried (the drill), and a game without the field is drilled as before.
 */
import { describe, expect, it } from "vitest";
import { parseSpec, SIM_ESCAPE_ALIVE, type GameSpec } from "@gen/spec";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import { buildWorld } from "@gen/worldgen";
import { missionPlan } from "../../open/plan";
import { failable } from "./bot";
import { playMission } from "./playtest";

const city = (sim?: number): GameSpec => {
  const raw = structuredClone(OPEN_FIXTURES.open_saltmarrow!);
  if (sim) raw.meta = { ...raw.meta, sim };
  return parseSpec(raw);
};

describe("the bot under the escape rule", () => {
  it("an escape is failable (for the drill) only under the rule", () => {
    const st = { objective: { type: "escape" } };
    expect(failable(st)).toBe(false);
    expect(failable(st, SIM_ESCAPE_ALIVE - 1)).toBe(false);
    expect(failable(st, SIM_ESCAPE_ALIVE)).toBe(true);
  });

  it("wins Hot Cargo's escape by escaping, also with the escape failed on purpose and retried", () => {
    const spec = city(SIM_ESCAPE_ALIVE);
    const seed = 1;
    const start = missionPlan(spec).missions.find((m) => m.quest === "m2_hot_cargo")!;
    const { run, sim } = playMission(spec, buildWorld(spec, seed), seed, start, { drill: true, maxRetries: 2 });
    expect(run.outcome, run.stuck?.note).toBe("done");
    expect(run.deaths).toBe(0);
    // The escape is the mission's only failable stage under the rule: it was failed once and retried.
    expect(run.drills).toBe(1);
    expect(sim.state.open?.wanted?.level ?? 0).toBe(0);
  });
});
