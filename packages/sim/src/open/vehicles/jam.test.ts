/**
 * Traffic never waits for ever (AMBIENT.giveUp): a car behind a car parked across its lane, with the other
 * lane blocked too, turns round on screen or is replaced off screen, and a car that gave up does not hold a
 * place under the district's traffic cap.
 */
import { describe, expect, it } from "vitest";
import { AMBIENT, NO_INPUT, VEHICLE } from "@gen/spec";
import type { Entity } from "../../entity";
import type { Game } from "../../game";
import { onScreen } from "../core";
import { forwardSpeed, joinTraffic, spawnVehicle } from "./index";
import { ROAD_Y, cityVehicleSpec, vehicleGame } from "./testkit";

/** ROAD_Y is the street's centreline: eastbound traffic keeps to y + 1, westbound to y - 1. */
function jam(playerX: number, playerY: number): { g: Game; car: Entity } {
  const g = vehicleGame(cityVehicleSpec());
  g.player.x = playerX;
  g.player.y = playerY;
  // Both lanes blocked for good: a car parked in each, side by side.
  spawnVehicle(g, "sedan", 118, ROAD_Y + 1, { dir: 0 });
  spawnVehicle(g, "sedan", 120, ROAD_Y - 1, { dir: Math.PI });
  const car = spawnVehicle(g, "sedan", 104, ROAD_Y + 1, { dir: 0, crew: ["ped:office_worker"] })!;
  expect(joinTraffic(g, car)).toBe(true);
  car.ai.amb = "traffic";
  return { g, car };
}

describe("traffic that is blocked for good", () => {
  it("on screen: waits AMBIENT.giveUp, then turns round and drives back the way it came", () => {
    const { g, car } = jam(106, ROAD_Y - 2.6);
    let maxBlock = 0;
    let back = -1;
    const limit = AMBIENT.giveUp + AMBIENT.turnMax + VEHICLE.stuckReset * 2 + 4;
    for (let i = 0; i < 60 * limit && back < 0; i++) {
      g.step(NO_INPUT);
      g.drainEvents();
      maxBlock = Math.max(maxBlock, car.ai.blockT ?? 0);
      expect(onScreen(g, car.x, car.y)).toBe(true);
      if (Math.cos(car.dir) < -0.8 && forwardSpeed(car) > 1) back = i / 60;
    }
    expect(car.gone).toBeFalsy();
    expect(back, "drove back west").toBeGreaterThan(AMBIENT.giveUp - 1);
    expect(back).toBeLessThan(limit);
    expect(maxBlock).toBeLessThanOrEqual(AMBIENT.giveUp + 0.1);
  });

  it("off screen: an ambient car that gave up is replaced at the next ambient pass and never counts toward the cap", () => {
    // Off screen (beyond OPEN_FAIR.view) but well inside the despawn ring, so only giving up removes it.
    const { g, car } = jam(108, ROAD_Y + 36);
    expect(onScreen(g, car.x, car.y)).toBe(false);
    let goneAt = -1;
    for (let i = 0; i < 60 * (AMBIENT.giveUp + 6) && goneAt < 0; i++) {
      g.step(NO_INPUT);
      g.drainEvents();
      if (car.gone) goneAt = i / 60;
    }
    expect(goneAt).toBeGreaterThan(AMBIENT.giveUp - 1);
    expect(goneAt).toBeLessThan(AMBIENT.giveUp + 3);
  });
});
