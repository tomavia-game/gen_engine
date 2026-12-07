import { describe, expect, it } from "vitest";
import { buildWorld } from "./build";
import { enemyFloor } from "./density";
import { syntheticSpec } from "./synthetic";

describe("enemy floor of open-field stages (#19)", () => {
  for (const layout of ["top_overworld", "side_linear"]) {
    it(`${layout}: an easy, big region with few fights still holds enemies for its size`, () => {
      for (let seed = 1; seed <= 12; seed++) {
        const spec = syntheticSpec({ layout, seed, size: "L", difficulty: 1, beats: ["intro", "landmark", "treasure", "landmark"] });
        const world = buildWorld(spec, seed);
        const a = world.areas.main!;
        const { need } = enemyFloor(spec, a.regionId, a.view, a.w, a.h, a.tiles);
        expect(need, `seed ${seed}`).toBeGreaterThan(0);
        expect(a.spawns.filter((s) => s.kind === "enemy").length, `seed ${seed}`).toBeGreaterThanOrEqual(need);
      }
    });
  }

  it("towns and regions without an enemy mix have no floor", () => {
    const spec = syntheticSpec({ layout: "top_overworld", seed: 1 });
    spec.regions[0]!.enemies = [];
    const a = buildWorld(spec, 1).areas.main!;
    expect(enemyFloor(spec, a.regionId, a.view, a.w, a.h, a.tiles).need).toBe(0);
  });
});
