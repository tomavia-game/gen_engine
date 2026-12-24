import { describe, expect, it } from "vitest";
import { SIM_DOOR_CLEAR, VEHICLE, parseSpec } from "@gen/spec";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import { Game } from "../../game";
import { openTestWorld } from "../core/testworld";
import { byDoor, kerbSpot } from "./api";
import { vehicleStats } from "./stats";

const city = (sim?: number) => {
  const spec = parseSpec(structuredClone(OPEN_FIXTURES.open_saltmarrow!));
  if (sim !== undefined) spec.meta.sim = sim;
  return spec;
};

describe("a given vehicle and doorways", () => {
  it("a game stored before simulation version 3 takes the nearest free lane spot, by a door or not, as it was verified", () => {
    const at = (sim?: number) => {
      const spec = city(sim);
      const g = new Game({ spec, world: openTestWorld(spec, 1, {}), seed: 1, autostart: true });
      const st = vehicleStats(spec, "sedan")!;
      return g.area.exits.map((ex) => kerbSpot(g, g.area, st, ex.rect.x + ex.rect.w / 2, ex.rect.y + ex.rect.h / 2));
    };
    const old = at();
    expect(at(2)).toEqual(old);
    expect(at(SIM_DOOR_CLEAR)).not.toEqual(old);
  });

  it("is parked at least VEHICLE.doorClear from every door when asked for at a door", () => {
    const spec = city(SIM_DOOR_CLEAR);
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
    expect(clear, `${clear} of ${asked} parked clear of a door by ${VEHICLE.doorClear} tiles`).toBe(asked);
  });
});
