import { describe, expect, it } from "vitest";
import { OPEN_SHAPE_FIXTURES } from "@gen/spec/fixtures";
import { buildWorld } from "@gen/worldgen";
import { missionPlan } from "../../open/plan";
import { playMission, runOrder } from "./playtest";

describe("a hold as the finale of an open world", () => {
  const spec = OPEN_SHAPE_FIXTURES.open_highfold!;
  const order = runOrder(missionPlan(spec));

  it.each(order.map((m) => [m.quest, m] as const))("the bot finishes %s", (_, start) => {
    const { run } = playMission(spec, buildWorld(spec, spec.meta.seed), spec.meta.seed, start);
    expect(run.outcome, `${JSON.stringify(run.stuck)}\n${run.log.slice(-12).join("\n")}`).toBe("done");
  }, 240_000);
});

describe("a heist as the finale of an open world", () => {
  const spec = OPEN_SHAPE_FIXTURES.open_stillwater!;
  const order = runOrder(missionPlan(spec)).filter((m) => m.kind !== "finale");

  it.each(order.map((m) => [m.quest, m] as const))("the bot finishes %s, on the way to it", (_, start) => {
    const { run } = playMission(spec, buildWorld(spec, spec.meta.seed), spec.meta.seed, start);
    expect(run.outcome, `${JSON.stringify(run.stuck)}\n${run.log.slice(-12).join("\n")}`).toBe("done");
  }, 240_000);
});
