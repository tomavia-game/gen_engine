/**
 * A route driver (a tail target, a fleeing chase target) gives way to the player instead of shoving them.
 */
import { describe, expect, it } from "vitest";
import { AMBIENT, NO_INPUT } from "@gen/spec";
import { arrived, driveTo, spawnVehicle } from "./index";
import { ROAD_Y, cityVehicleSpec, clearAmbient, rideAt, vehicleGame } from "./testkit";

describe("route drivers give way to the player", () => {
  it("brake for the player standing in the road, then pull round them and drive on", () => {
    const g = vehicleGame(cityVehicleSpec());
    clearAmbient(g);
    const v = spawnVehicle(g, "sedan", 66, ROAD_Y + 1, { dir: 0, crew: ["enemy:syndicate_driver"] })!;
    driveTo(g, v, 140, ROAD_Y + 1);
    for (let i = 0; i < 60; i++) g.step(NO_INPUT);
    // Stand square in its lane a little way ahead and stay there.
    const p = g.player;
    p.x = v.x + 9;
    p.y = v.y;
    const sx = p.x;
    const sy = p.y;
    let closest = Infinity;
    let passed = -1;
    for (let i = 0; i < 60 * (AMBIENT.passAfter + 10) && passed < 0; i++) {
      g.step(NO_INPUT);
      closest = Math.min(closest, Math.max(Math.abs(v.x - p.x), Math.abs(v.y - p.y)));
      if (v.x > p.x + 2) passed = i / 60;
    }
    // Not pushed down the street, never driven into, and round them once they had stood there a while.
    expect(Math.hypot(p.x - sx, p.y - sy)).toBeLessThan(0.3);
    expect(closest).toBeGreaterThan(0.8);
    expect(passed).toBeGreaterThan(AMBIENT.passAfter - 1);
    expect(passed).toBeLessThan(AMBIENT.passAfter + 8);
  });

  it("brake for the player's car in front of it instead of ramming it", () => {
    const g = vehicleGame(cityVehicleSpec());
    clearAmbient(g);
    const v = spawnVehicle(g, "sedan", 66, ROAD_Y + 1, { dir: 0, crew: ["enemy:syndicate_driver"] })!;
    driveTo(g, v, 140, ROAD_Y + 1);
    for (let i = 0; i < 60; i++) g.step(NO_INPUT);
    const mine = rideAt(g, "sedan", v.x + 10, v.y, Math.PI);
    const sx = mine.x;
    let closest = Infinity;
    for (let i = 0; i < 60 * 3; i++) {
      g.step(NO_INPUT);
      closest = Math.min(closest, Math.max(Math.abs(v.x - mine.x), Math.abs(v.y - mine.y)));
    }
    expect(Math.abs(mine.x - sx)).toBeLessThan(0.3);
    expect(closest).toBeGreaterThan(1.5);
    expect(arrived(v)).toBe(false);
  });
});
