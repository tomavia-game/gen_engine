import { describe, expect, it, vi } from "vitest";
import { scarredArea, type SimEvent } from "@gen/spec";
import { createSim } from "@gen/sim";
import { buildWorld, checkScars } from "@gen/worldgen";
import { livingSide, livingTop } from "../fixtures/living";
import { runStatic } from "../static";
import { describeIssues, errors } from "../testkit";
import { Bot } from "./bot";
import { planHints } from "./shared";

vi.setConfig({ testTimeout: 240_000 });

describe("a game where people remember and places change", () => {
  for (const [name, make, seeds] of [["top", livingTop, [1, 2]], ["side", livingSide, [1, 3]]] as const) {
    it(`${name}: the spec is sound and a bot finishes it while the road burns and Orla comes to trust the player`, () => {
      const ctx = runStatic(make());
      expect(describeIssues(errors(ctx.issues))).toBe("");
      const spec = ctx.spec;
      for (const seed of seeds) {
        const world = buildWorld(spec, seed);
        expect(checkScars(spec, world)).toEqual([]);
        const events: SimEvent[] = [];
        const sim = createSim({ spec, world, seed });
        const run = new Bot(sim, spec, { seed, skill: "mid", hints: planHints({ static: ctx }), onEvents: (ev) => void events.push(...ev) }).run();
        expect(run.result.outcome, `${name} ${seed}: ${JSON.stringify(run).slice(0, 600)}`).toBe("won");
        const feelings = events.flatMap((e) => (e.t === "remember" && e.npc === "orla" ? [e.n] : []));
        expect(feelings).toEqual([1, 2]);
        expect(sim.state.regard!.find((r) => r.npc === "orla")!.regard).toBe("loyal");
        expect(sim.state.player.inventory.charm).toBe(1);
        expect(sim.state.scars!.map((s) => s.id)).toEqual(["road_fire", "mill_mended"]);
        expect(Array.from(sim.world.areas.mill_road!.tiles)).toEqual(Array.from(scarredArea(world.areas.mill_road!, ["road_fire"]).tiles));
        expect(sim.state.flags).toMatchObject({ orla_trusts: true, road_burned: true });
      }
    });
  }
});
