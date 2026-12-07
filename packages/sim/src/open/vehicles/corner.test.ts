/**
 * Route driving brakes for a sharp corner instead of coasting into it, and reaches the corner's point before
 * turning: a fast car running wide into the buildings (or a quay's water) on the far side of a turn got
 * wedged there until the stuck watch put it back on the road, beside whoever was following it; and once
 * off its leg it steers back onto the leg rather than straight at the point, across a building's corner.
 */
import { describe, expect, it } from "vitest";
import { NO_INPUT } from "@gen/spec";
import type { Entity } from "../../entity";
import { arrived, driveTo, forwardSpeed, spawnVehicle } from "./index";
import { rejoin } from "./ai";
import { ROAD_Y, cityVehicleSpec, vehicleGame } from "./testkit";

describe("route driving at a sharp corner", () => {
  it("slows for a right-angle turn at top speed and takes it without hitting a wall", () => {
    const g = vehicleGame(cityVehicleSpec());
    const v = spawnVehicle(g, "sedan", 40, ROAD_Y + 1, { dir: 0, crew: ["enemy:syndicate_driver"] })!;
    // East along the street, then right down the side street at x = 130 (centrelines every 32 tiles at 32k + 2).
    driveTo(g, v, 131, ROAD_Y + 40);
    let hits = 0;
    let fastest = 0;
    let atCorner = Infinity;
    for (let i = 0; i < 60 * 30 && !arrived(v); i++) {
      g.player.x = v.x + 4;
      g.player.y = v.y - 4;
      g.step(NO_INPUT);
      g.drainEvents();
      if (v.hits) hits++;
      fastest = Math.max(fastest, forwardSpeed(v));
      if (Math.abs(v.x - 130) < 3 && Math.abs(v.y - ROAD_Y) < 3) atCorner = Math.min(atCorner, forwardSpeed(v));
    }
    expect(fastest, "got up to speed on the straight").toBeGreaterThan(12);
    expect(atCorner, "slowed for the corner").toBeLessThan(fastest * 0.6);
    expect(hits, "never ran into a wall").toBe(0);
    expect(arrived(v)).toBe(true);
  });

  it("off its leg, aims back onto the leg a little ahead instead of straight at the point", () => {
    const pts = [{ x: 0, y: 0 }, { x: 0, y: 20 }];
    const at = (x: number, y: number) => ({ x, y }) as Entity;
    // On the leg (within a lane of it): no correction.
    expect(rejoin(at(1, 5), pts, 1, 0)).toBeNull();
    // Three tiles off: the aim is on the leg, ahead of the car, not at the far point.
    const aim = rejoin(at(3, 5), pts, 1, 10)!;
    expect(aim.x).toBeCloseTo(0);
    expect(aim.y).toBeGreaterThan(5);
    expect(aim.y).toBeLessThan(20);
    // The first point has no leg before it.
    expect(rejoin(at(3, 5), pts, 0, 10)).toBeNull();
  });
});
