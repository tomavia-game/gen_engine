import { describe, expect, it } from "vitest";
import { Button, Tile, VEHICLE } from "@gen/spec";
import { forwardSpeed, statsOf, turnRateAt } from "./index";
import { HEDGE_LOT, HEDGE_X, LAKE, ROAD_Y, cityVehicleSpec, hold, rideAt, vehicleGame } from "./testkit";
import { boxBlocked } from "./drive";

/** One of every kind: the fixture's five plus the test spec's mount, cart and hover. */
const LAND = ["scooter", "hatchback", "sedan", "street_racer", "courier_van", "test_horse", "test_cart", "test_hover"];

describe("handling per kind on a straight road", () => {
  for (const ref of LAND) {
    it(`${ref}: reaches its top speed in about its acceleration time and never exceeds it`, () => {
      const g = vehicleGame(cityVehicleSpec());
      const v = rideAt(g, ref, 40, ROAD_Y + 1, 0);
      const st = statsOf(g, v);
      const k = (VEHICLE.kind as Record<string, { accel: number }>)[st.kind]!;
      let t90 = -1;
      let top = 0;
      hold(g, k.accel * 1.6 + 0.5, 1, 0, 0, (i) => {
        const s = forwardSpeed(v);
        top = Math.max(top, s);
        if (t90 < 0 && s >= st.top * 0.9) t90 = (i + 1) / 60;
      });
      expect(t90, "time to 90% of top").toBeGreaterThan(k.accel * 0.6);
      expect(t90).toBeLessThan(k.accel * 1.2);
      expect(top).toBeLessThanOrEqual(st.top * 1.001);
      // Still on the road: the lane did not drift.
      expect(Math.abs(v.y - (ROAD_Y + 1))).toBeLessThan(0.2);
    });
  }

  it("speed order follows tiers and kinds: racer fastest, cart slowest", () => {
    const g = vehicleGame(cityVehicleSpec());
    const top = (r: string) => statsOf(g, rideAt(vehicleGame(cityVehicleSpec()), r, 40, ROAD_Y + 1)).top;
    expect(top("street_racer")).toBeGreaterThan(top("sedan"));
    expect(top("sedan")).toBeGreaterThan(top("courier_van"));
    // The player's slowest vehicles share the drive floor (VEHICLE.minOverSprint, #131), so the van and the cart can tie.
    expect(top("courier_van")).toBeGreaterThanOrEqual(top("test_cart"));
    void g;
  });
});

describe("steering", () => {
  it("turns tighter at low speed than at high speed (turn radius grows with speed)", () => {
    const g = vehicleGame(cityVehicleSpec());
    const st = statsOf(g, rideAt(g, "sedan", 40, ROAD_Y + 1));
    const radius = (s: number) => (s * st.top) / turnRateAt(st, s);
    expect(radius(0.3)).toBeLessThan(radius(0.6));
    expect(radius(0.6)).toBeLessThan(radius(1));
    // Some turning even from a standstill, so the player is never stuck pointing at a wall.
    expect(turnRateAt(st, 0)).toBeGreaterThan(0);
  });

  it("a car pushed 90 degrees at full speed slows for the corner and comes round within a second", () => {
    const g = vehicleGame(cityVehicleSpec());
    const v = rideAt(g, "sedan", 40, ROAD_Y + 1);
    const st = statsOf(g, v);
    hold(g, 3, 1, 0);
    expect(forwardSpeed(v)).toBeGreaterThan(st.top * 0.9);
    let low = Infinity;
    hold(g, 1, 0, 1, 0, () => (low = Math.min(low, forwardSpeed(v))));
    expect(low).toBeLessThan(st.top * (1 - VEHICLE.cornerSlow * 0.8));
    expect(Math.abs(v.dir - Math.PI / 2)).toBeLessThan(0.15);
  });

  it("pulling the stick behind brakes first, then reverses at the reverse share of top speed", () => {
    const g = vehicleGame(cityVehicleSpec());
    const v = rideAt(g, "hatchback", 40, ROAD_Y + 1);
    const st = statsOf(g, v);
    hold(g, 2, 1, 0);
    const before = forwardSpeed(v);
    const speeds: number[] = [];
    hold(g, 4, -1, 0, 0, () => speeds.push(forwardSpeed(v)));
    // Monotone braking down to zero first (no instant flip), heading unchanged.
    const zero = speeds.findIndex((s) => s <= 0);
    expect(zero).toBeGreaterThan(5);
    for (let i = 1; i < zero; i++) expect(speeds[i]!).toBeLessThanOrEqual(speeds[i - 1]! + 1e-9);
    const brakeTime = zero / 60;
    expect(brakeTime).toBeLessThan(before / (st.acc * VEHICLE.brake) + 0.2);
    expect(Math.min(...speeds)).toBeGreaterThan(-st.top * VEHICLE.reverse - 0.01);
    expect(speeds[speeds.length - 1]!).toBeLessThan(-st.top * VEHICLE.reverse * 0.9);
    expect(Math.abs(Math.cos(v.dir))).toBeGreaterThan(0.99);
  });

  it("the handbrake lets a fast car slide; a heavy van barely does", () => {
    const slip = (ref: string) => {
      const g = vehicleGame(cityVehicleSpec());
      const v = rideAt(g, ref, 40, ROAD_Y + 1);
      hold(g, 2.5, 1, 0);
      let max = 0;
      hold(g, 0.6, 0.3, 1, Button.Dash, () => (max = Math.max(max, Math.abs(v.ai.slip ?? 0))));
      return max;
    };
    const racer = slip("street_racer");
    const van = slip("courier_van");
    expect(racer).toBeGreaterThan(3);
    expect(racer).toBeGreaterThan(van * 2);
  });

  it("letting go coasts to a stop; mounts stop quickest, boats glide", () => {
    const stopDist = (ref: string, x: number, y: number) => {
      const g = vehicleGame(cityVehicleSpec());
      const v = rideAt(g, ref, x, y);
      hold(g, 1.2, 1, 0);
      const s = forwardSpeed(v);
      const x0 = v.x;
      hold(g, 6, 0, 0);
      expect(forwardSpeed(v)).toBeCloseTo(0, 3);
      return (v.x - x0) / Math.max(1, s);
    };
    const horse = stopDist("test_horse", 40, ROAD_Y + 1);
    const car = stopDist("sedan", 40, ROAD_Y + 1);
    const boat = stopDist("harbor_skiff", LAKE.x + 3, LAKE.y + 12);
    expect(horse).toBeLessThan(car);
    expect(boat).toBeGreaterThan(car);
  });
});

describe("terrain by kind", () => {
  it("boats stay on water whatever the stick does", () => {
    const g = vehicleGame(cityVehicleSpec());
    const v = rideAt(g, "harbor_skiff", LAKE.x + 12, LAKE.y + 12);
    const st = statsOf(g, v);
    expect(boxBlocked(g, st, v.x, v.y)).toBe(false);
    const dirs = [[1, 0], [0, 1], [-1, 0], [0, -1], [0.7, 0.7], [-0.7, 0.6]] as const;
    for (const [mx, my] of dirs) {
      hold(g, 2.5, mx, my, 0, () => {
        const r = st.size / 2 - 1e-3;
        for (const [dx, dy] of [[-r, -r], [r, -r], [-r, r], [r, r]]) expect(g.grid.atf(v.x + dx!, v.y + dy!)).toBe(Tile.Water);
      });
    }
    // It did move about.
    expect(Math.abs(v.x - (LAKE.x + 12)) + Math.abs(v.y - (LAKE.y + 12))).toBeGreaterThan(1);
  });

  it("mounts hop the hedge that stops a car", () => {
    const y = HEDGE_LOT.y + 12;
    const horse = vehicleGame(cityVehicleSpec());
    const h = rideAt(horse, "test_horse", HEDGE_LOT.x + 3, y);
    hold(horse, 4, 1, 0);
    expect(h.x).toBeGreaterThan(HEDGE_X + 1);
    const car = vehicleGame(cityVehicleSpec());
    const c = rideAt(car, "sedan", HEDGE_LOT.x + 3, y);
    hold(car, 4, 1, 0);
    expect(c.x).toBeLessThan(HEDGE_X);
  });

  it("hover vehicles cross from the road onto the lake and back to land", () => {
    const g = vehicleGame(cityVehicleSpec());
    // The street west of the lake runs north to south at x = 162.
    const v = rideAt(g, "test_hover", 162, LAKE.y + 12, 0);
    // On the water at some point on the way (not at a fixed time: how fast it gets there is the handling's business).
    let wet = false;
    hold(g, 2.5, 1, 0, 0, () => (wet ||= g.grid.atf(v.x, v.y) === Tile.Water));
    expect(wet).toBe(true);
    hold(g, 3, 1, 0);
    expect(v.x).toBeGreaterThan(LAKE.x + LAKE.w);
  });

  it("a van shoved half into the water drives back out instead of freezing", () => {
    const g = vehicleGame(cityVehicleSpec());
    // Facing west on the lake's west shore with its rear over the water (as a collision push leaves it).
    const v = rideAt(g, "courier_van", LAKE.x - 4, LAKE.y + 12, Math.PI);
    v.x = LAKE.x - 0.4;
    g.player.x = v.x;
    const st = statsOf(g, v);
    expect(boxBlocked(g, st, v.x, v.y)).toBe(true);
    hold(g, 1.5, -1, 0);
    expect(boxBlocked(g, st, v.x, v.y)).toBe(false);
    expect(v.x).toBeLessThan(LAKE.x - st.size / 2);
  });

  it("a car stops at the water's edge", () => {
    const g = vehicleGame(cityVehicleSpec());
    const v = rideAt(g, "sedan", 162, LAKE.y + 12, 0);
    hold(g, 3, 1, 0);
    expect(v.x + statsOf(g, v).size / 2).toBeLessThanOrEqual(LAKE.x + 1e-3);
  });
});
