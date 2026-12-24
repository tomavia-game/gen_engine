import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { Button, GEN_OWN_STAIRS, NO_INPUT, SIM_STEP_PRESS, parseSpec } from "@gen/spec";
import { createSim } from "@gen/sim";
import { buildWorld } from "@gen/worldgen";
import { runStatic } from "../static";
import { planHints } from "./shared";
import { playthrough } from "./playtest";

const heron = (sim: number) => {
  const raw = JSON.parse(readFileSync(new URL("../fixtures/hotel-heron.spec.json", import.meta.url), "utf8"));
  return runStatic(parseSpec({ ...raw, meta: { ...raw.meta, gen: GEN_OWN_STAIRS, sim } }), {});
};

describe("the step's target takes the Interact press", () => {
  it("a chest with a sign and a person beside it opens at simulation version 4 and not before", () => {
    for (const version of [3, SIM_STEP_PRESS]) {
      const { spec } = heron(version);
      const sim = createSim({ spec, world: buildWorld(spec, 2), seed: 2, autostart: true });
      const step = (buttons = 0) => sim.step({ ...NO_INPUT, buttons });
      step();
      sim.inject({ area: "hotel_lobby", pos: { x: 41.2, y: 16.8 }, flags: { odile_briefed: true }, quests: { find_the_pearls: 2 } });
      for (let i = 0; i < 40; i++) step();
      expect(sim.state.guide?.target).toMatchObject({ x: 40.5, y: 16.5 });
      step(Button.Interact);
      for (let i = 0; i < 60; i++) step();
      expect(sim.state.player.inventory.pass_key ?? 0, `sim ${version}`).toBe(version >= SIM_STEP_PRESS ? 1 : 0);
    }
  });

  it.each([2, 3, 5])("Pearls in the Snow on world seed %i is won", (seed) => {
    const st = heron(SIM_STEP_PRESS);
    const { run } = playthrough(st.spec, buildWorld(st.spec, seed), { seed, skill: "mid", hints: planHints({ static: st }) });
    expect(run.result.outcome, JSON.stringify(run.result.stuck)).toBe("won");
  }, 60_000);
});
