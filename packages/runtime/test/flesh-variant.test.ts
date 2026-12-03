import { describe, expect, it } from "vitest";
import { NO_INPUT, type OpenView } from "@gen/spec";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import { createSim } from "@gen/sim";
import { buildWorld } from "@gen/worldgen";
import { fleshVariant } from "../dev/flesh";

/** The dev variants (`?flesh=1`) must build and play: browser checks of the new systems stand on them. */
describe("flesh dev variants", () => {
  for (const [name, fixture] of Object.entries(OPEN_FIXTURES)) {
    it(`${name} builds and runs with every system on`, () => {
      const spec = fleshVariant(fixture);
      if (spec === fixture) return; // the fixture already carries the systems
      expect(spec.open!.explore && spec.open!.life && spec.open!.story).toBeTruthy();
      const world = buildWorld(spec, spec.meta.seed ?? 1);
      const area = world.areas[world.startArea]!;
      expect((area.open?.secrets ?? []).length).toBeGreaterThan(0);
      const sim = createSim({ spec, world, seed: 1, autostart: true });
      for (let i = 0; i < 600; i++) sim.step(NO_INPUT);
      const open = (sim.state as { open?: OpenView }).open!;
      expect(open.explore).toBeTruthy();
      expect(open.act).toBeTruthy();
      if (spec.open!.family === "survival") expect(open.needs).toBeTruthy();
      else expect(spec.jobs!.length).toBeGreaterThan(0);
      expect(sim.state.mode).not.toBe("lost");
    });
  }
});
