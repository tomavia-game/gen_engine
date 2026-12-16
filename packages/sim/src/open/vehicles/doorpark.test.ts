/**
 * A vehicle given at a place is not parked at a doorway (round B, a harbour city: the truck a mission
 * gave stood by the tavern's door, and walking up to it took the player into the tavern twice).
 * On the generated city reference world, for every doorway of the open area: a vehicle asked for
 * at that door is parked clear of every door whenever the lanes near offer such a spot.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { VEHICLE, parseSpec } from "@gen/spec";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import { Game } from "../../game";
import { openTestWorld } from "../core/testworld";
import { byDoor, kerbSpot } from "./api";
import { vehicleStats } from "./stats";

// The rule ships off (VEHICLE.doorClear 0: a stored open world lost a stealth escort with it on, see the comment
// at the constant); this file states the rule at its built value.
const V = VEHICLE as { doorClear: number };
const SHIPPED = VEHICLE.doorClear;
beforeAll(() => {
  V.doorClear = 2;
});
afterAll(() => {
  V.doorClear = SHIPPED;
});

describe("a given vehicle and doorways", () => {
  it("off (0) no spot counts as by a door: the nearest free lane spot is taken, as before the rule", () => {
    V.doorClear = 0;
    try {
      const spec = parseSpec(structuredClone(OPEN_FIXTURES.open_saltmarrow!));
      const g = new Game({ spec, world: openTestWorld(spec, 1, {}), seed: 1, autostart: true });
      const st = vehicleStats(spec, "sedan")!;
      for (const ex of g.area.exits) expect(byDoor(g.area, st, ex.rect.x + ex.rect.w / 2, ex.rect.y + ex.rect.h / 2)).toBe(false);
    } finally {
      V.doorClear = 2;
    }
  });

  it("is parked at least VEHICLE.doorClear from every door when asked for at a door", () => {
    const spec = parseSpec(structuredClone(OPEN_FIXTURES.open_saltmarrow!));
    const g = new Game({ spec, world: openTestWorld(spec, 1, {}), seed: 1, autostart: true });
    const a = g.area;
    expect(a.exits.length).toBeGreaterThan(2);
    let clear = 0;
    let asked = 0;
    for (const ref of ["sedan", "courier_van"]) {
      const st = vehicleStats(spec, ref)!;
      for (const ex of a.exits) {
        const x = ex.rect.x + ex.rect.w / 2;
        const y = ex.rect.y + ex.rect.h / 2;
        const spot = kerbSpot(g, a, st, x, y);
        if (!spot) continue;
        asked++;
        if (!byDoor(a, st, spot.x, spot.y)) clear++;
      }
    }
    expect(asked).toBeGreaterThan(4);
    // Every one of them on this world: streets run past every door with room to park further along.
    expect(clear, `${clear} of ${asked} parked clear of a door by ${VEHICLE.doorClear} tiles`).toBe(asked);
  });
});
