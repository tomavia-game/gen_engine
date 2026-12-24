import { describe, expect, it } from "vitest";
import { Button, NO_INPUT, Tile, VEHICLE } from "@gen/spec";
import type { Entity } from "../entity";
import type { Game } from "../game";
import { angDiff } from "../math";
import { forwardSpeed, isDriving, joinTraffic, spawnVehicle, speedOf, statsOf, turnRateAt } from "../open/vehicles/index";
import { HEDGE_LOT, ROAD_Y, cityVehicleSpec, hold, rideAt, vehicleGame } from "../open/vehicles/testkit";

const DEG = Math.PI / 180;

export const DRIVING = {
  t50OfT99: [0.2, 0.35],
  t90OfAccel: [0.6, 1.2],
  coastTime: [4, 6],
  coastOverBrake: [2.5, 4.6],
  coastOverBrakeTime: 3,
  brakeOverAccel: 2.5,
  brakeTravel: 1,
  glanceKept: 0.6,
  glanceAlign: 10,
  shallowKept: 0.8,
  squareLeft: 0.3,
  turnAtTop: [0.45, 0.6],
  peakShare: [0.15, 0.35],
  peakRadius: 2,
  handbrakeT45: 1,
  handbrakeLoss: 0.3,
  tapSpin: [60, 120],
  heavyDelta: 0.25,
  centredSpin: 5,
  twinDamage: 0.05,
} as const;

const inRange = (x: number, [lo, hi]: readonly [number, number]) => {
  expect(x).toBeGreaterThanOrEqual(lo);
  expect(x).toBeLessThanOrEqual(hi);
};

function atSpeed(v: Entity, speed: number): void {
  v.vx = Math.cos(v.dir) * speed;
  v.vy = Math.sin(v.dir) * speed;
  v.ai.spd = speed;
}

function lot(g: Game): { x: number; y: number } {
  for (let y = HEDGE_LOT.y; y < HEDGE_LOT.y + HEDGE_LOT.h; y++) for (let x = HEDGE_LOT.x; x < HEDGE_LOT.x + HEDGE_LOT.w; x++) g.grid.set(x, y, Tile.Empty);
  return { x: HEDGE_LOT.x + 12, y: HEDGE_LOT.y + 12 };
}

function stopFrom(ref: string, mx: number, my: number, buttons = 0): { t: number; d: number; top: number } {
  const g = vehicleGame(cityVehicleSpec());
  const v = rideAt(g, ref, 40, ROAD_Y + 1, 0);
  const top = statsOf(g, v).top;
  atSpeed(v, top);
  const x0 = v.x;
  let i = 0;
  for (; i < 60 * 20 && speedOf(v) > 0.3; i++) g.step({ ...NO_INPUT, moveX: mx, moveY: my, buttons });
  return { t: i / 60, d: v.x - x0, top };
}

describe("parity: driving", () => {
  it("acceleration is front-loaded: half of top speed comes early, the last tenth takes a while", () => {
    for (const ref of ["sedan", "street_racer", "courier_van"]) {
      const g = vehicleGame(cityVehicleSpec());
      const v = rideAt(g, ref, 40, ROAD_Y + 1, 0);
      const st = statsOf(g, v);
      const accel = (VEHICLE.kind as Record<string, { accel: number }>)[st.kind]!.accel;
      let t50 = -1;
      let t90 = -1;
      let t99 = -1;
      let top = 0;
      hold(g, accel * 3, 1, 0, 0, (i) => {
        const s = forwardSpeed(v);
        top = Math.max(top, s);
        if (t50 < 0 && s >= st.top * 0.5) t50 = (i + 1) / 60;
        if (t90 < 0 && s >= st.top * 0.9) t90 = (i + 1) / 60;
        if (t99 < 0 && s >= st.top * 0.99) t99 = (i + 1) / 60;
      });
      expect(t99, ref).toBeGreaterThan(0);
      inRange(t50 / t99, DRIVING.t50OfT99);
      inRange(t90 / accel, DRIVING.t90OfAccel);
      expect(top, ref).toBeLessThanOrEqual(st.top * 1.001);
    }
  });

  it("letting go of the stick rolls: seconds to a stop, and further than the footbrake", () => {
    const coast = stopFrom("sedan", 0, 0);
    const brake = stopFrom("sedan", -1, 0);
    inRange(coast.t, DRIVING.coastTime);
    inRange(coast.d / brake.d, DRIVING.coastOverBrake);
    expect(brake.d).toBeLessThan(brake.top * DRIVING.brakeTravel);
    expect(coast.t).toBeGreaterThanOrEqual(brake.t * DRIVING.coastOverBrakeTime);
    const g = vehicleGame(cityVehicleSpec());
    const v = rideAt(g, "sedan", 40, ROAD_Y + 1, 0);
    let t99 = -1;
    hold(g, 6, 1, 0, 0, (i) => {
      if (t99 < 0 && forwardSpeed(v) >= statsOf(g, v).top * 0.99) t99 = (i + 1) / 60;
    });
    expect(brake.t * DRIVING.brakeOverAccel).toBeLessThanOrEqual(t99);
    const horse = stopFrom("test_horse", 0, 0);
    expect(horse.d / horse.top).toBeLessThan(coast.d / coast.top);
  });

  it("reverse tops out at VEHICLE.reverse of top speed", () => {
    const g = vehicleGame(cityVehicleSpec());
    const v = rideAt(g, "sedan", 120, ROAD_Y + 1, 0);
    const st = statsOf(g, v);
    let low = 0;
    hold(g, 6, -1, 0, 0, () => (low = Math.min(low, forwardSpeed(v))));
    expect(low).toBeGreaterThanOrEqual(-st.top * VEHICLE.reverse - 0.01);
    expect(low).toBeLessThan(-st.top * VEHICLE.reverse * 0.95);
  });

  describe("walls", () => {
    function wallRun(deg: number, seconds = 1) {
      const g = vehicleGame(cityVehicleSpec());
      for (let x = 36; x < 220; x++) g.grid.set(x, ROAD_Y + 2, Tile.Solid);
      const a = deg * DEG;
      const v = rideAt(g, "sedan", 60, ROAD_Y + 2 - 0.75 - 0.3, a);
      const st = statsOf(g, v);
      atSpeed(v, st.top);
      const hp0 = v.hp;
      let after = -1;
      hold(g, seconds, Math.cos(a), Math.sin(a), 0, () => {
        if (after < 0 && v.hits) after = speedOf(v);
      });
      return { kept: speedOf(v) / st.top, after: after / st.top, dmg: hp0 - v.hp, off: Math.abs(angDiff(v.dir, 0)) / DEG, v };
    }

    it("a 30 degree glance at top speed deflects along the wall and keeps most of the speed", () => {
      const r = wallRun(30);
      expect(r.kept).toBeGreaterThanOrEqual(DRIVING.glanceKept);
      expect(r.off).toBeLessThanOrEqual(DRIVING.glanceAlign);
    });

    it("a shallow glance under the crash speed does no damage", () => {
      const r = wallRun(20);
      expect(r.dmg).toBe(0);
      expect(r.kept).toBeGreaterThanOrEqual(DRIVING.shallowKept);
      expect(r.v.vx).toBeGreaterThan(0);
    });

    it("a square hit still stops the car and damages it", () => {
      const r = wallRun(90, 0.5);
      expect(r.after).toBeLessThan(DRIVING.squareLeft);
      expect(r.dmg).toBeGreaterThan(0);
    });
  });

  describe("steering", () => {
    it("yaw rate falls with speed: clearly lower at the top than at its peak near a quarter of top speed", () => {
      const g = vehicleGame(cityVehicleSpec());
      for (const ref of ["sedan", "street_racer", "courier_van", "scooter"]) {
        const st = statsOf(g, rideAt(vehicleGame(cityVehicleSpec()), ref, 40, ROAD_Y + 1));
        let peak = 0;
        let at = 0;
        for (let s = 0; s <= 1.0001; s += 0.01) {
          const r = turnRateAt(st, s);
          if (r > peak) (peak = r), (at = s);
        }
        inRange(turnRateAt(st, 1) / peak, DRIVING.turnAtTop);
        inRange(at, DRIVING.peakShare);
        if (st.kind !== "fast_car") expect((at * st.top) / peak, `${ref} radius at the peak`).toBeLessThan(DRIVING.peakRadius);
      }
      void g;
    });

    it("the handbrake turns faster than a normal turn at speed and loses grip", () => {
      const run = (buttons: number) => {
        const g = vehicleGame(cityVehicleSpec());
        const v = rideAt(g, "sedan", 60, ROAD_Y + 1, 0);
        atSpeed(v, statsOf(g, v).top);
        let slip = 0;
        hold(g, 0.35, 0, 1, buttons, () => (slip = Math.max(slip, Math.abs(v.ai.slip ?? 0))));
        return { turn: Math.abs(angDiff(v.dir, 0)), slip };
      };
      const plain = run(0);
      const hand = run(Button.Dash);
      expect(hand.turn).toBeGreaterThan(plain.turn * 1.2);
      expect(hand.slip).toBeGreaterThan(plain.slip * 1.5);
    });

    it("a handbrake turn from 60% of top speed swings 45 degrees quickly without scrubbing off most of the speed", () => {
      const g = vehicleGame(cityVehicleSpec());
      const v = rideAt(g, "sedan", 60, ROAD_Y + 1, 0);
      const s0 = statsOf(g, v).top * 0.6;
      atSpeed(v, s0);
      let t45 = -1;
      let kept = 0;
      hold(g, 1.2, 0, 1, Button.Dash, (i) => {
        if (t45 < 0 && Math.abs(angDiff(v.dir, 0)) >= 45 * DEG) (t45 = (i + 1) / 60), (kept = speedOf(v) / s0);
      });
      expect(t45).toBeGreaterThan(0);
      expect(t45).toBeLessThanOrEqual(DRIVING.handbrakeT45);
      expect(1 - kept).toBeLessThanOrEqual(DRIVING.handbrakeLoss);
    });
  });

  describe("vehicle against vehicle", () => {
    function sideHit(ref: string, target: string, offset: number, speed = 10) {
      const g = vehicleGame(cityVehicleSpec());
      const c = lot(g);
      const t = spawnVehicle(g, target, c.x, c.y, { dir: 0 })!;
      const v = rideAt(g, ref, c.x - offset, c.y - 4, Math.PI / 2);
      atSpeed(v, speed);
      let hit = false;
      for (let i = 0; i < 90; i++) {
        g.step(hit ? NO_INPUT : { ...NO_INPUT, moveY: 1 });
        if (!hit && Math.abs(t.vx) + Math.abs(t.vy) > 0) hit = true;
      }
      expect(hit).toBe(true);
      return { target: Math.abs(angDiff(t.dir, 0)) / DEG, mine: Math.abs(angDiff(v.dir, Math.PI / 2)) / DEG, t, v, g };
    }

    it("a tap on the rear quarter spins the car round; a centred hit turns no one", () => {
      const tap = sideHit("sedan", "sedan", 0.6);
      inRange(tap.target, DRIVING.tapSpin);
      const centred = sideHit("sedan", "sedan", 0);
      expect(centred.target).toBeLessThan(DRIVING.centredSpin);
      expect(centred.mine).toBeLessThan(DRIVING.centredSpin);
    });

    it("a heavier vehicle turns less from the same tap", () => {
      const car = sideHit("sedan", "sedan", 0.6);
      const van = sideHit("sedan", "courier_van", 0.6);
      expect(van.target).toBeLessThan(car.target * 0.6);
    });

    it("traffic driving into the player's still car never spins or damages it", () => {
      const g = vehicleGame(cityVehicleSpec());
      const mine = rideAt(g, "sedan", 100, ROAD_Y + 1.4, 0);
      const t = spawnVehicle(g, "sedan", 80, ROAD_Y + 1, { dir: 0, crew: ["ped:office_worker"] })!;
      joinTraffic(g, t);
      const hp0 = mine.hp;
      for (let i = 0; i < 120; i++) {
        t.vx = 12;
        t.vy = 0;
        t.dir = 0;
        g.step(NO_INPUT);
      }
      expect(Math.abs(angDiff(mine.dir, 0)) / DEG).toBeLessThan(1);
      expect(mine.hp).toBe(hp0);
    });

    it("ramming a parked twin at top speed damages the player's own car", () => {
      const g = vehicleGame(cityVehicleSpec());
      const v = rideAt(g, "sedan", 60, ROAD_Y + 1, 0);
      spawnVehicle(g, "sedan", 72, ROAD_Y + 1, { dir: 0 });
      atSpeed(v, statsOf(g, v).top);
      const hp0 = v.hp;
      hold(g, 1.5, 1, 0);
      expect((hp0 - v.hp) / v.maxHp).toBeGreaterThanOrEqual(DRIVING.twinDamage);
    });

    it("a heavier vehicle shoves a lighter one further than the other way round", () => {
      const push = (ref: string, target: string) => {
        const g = vehicleGame(cityVehicleSpec());
        const v = rideAt(g, ref, 60, ROAD_Y + 1, 0);
        const t = spawnVehicle(g, target, 70, ROAD_Y + 1, { dir: 0 })!;
        atSpeed(v, 9);
        hold(g, 0.25, 1, 0);
        hold(g, 2, 0, 0);
        return t.x - 70;
      };
      expect(push("courier_van", "sedan")).toBeGreaterThan(push("sedan", "courier_van") * 1.5);
    });

    it("a light vehicle barely moves one four or more times its mass", () => {
      const g = vehicleGame(cityVehicleSpec());
      const v = rideAt(g, "scooter", 60, ROAD_Y + 1, 0);
      const t = spawnVehicle(g, "courier_van", 66, ROAD_Y + 1, { dir: 0 })!;
      expect(statsOf(g, t).mass / statsOf(g, v).mass).toBeGreaterThanOrEqual(4);
      atSpeed(v, 10);
      let before = 0;
      let moved = 0;
      hold(g, 1, 0, 0, 0, () => {
        if (moved === 0 && speedOf(t) === 0) before = speedOf(v);
        moved = Math.max(moved, speedOf(t));
      });
      expect(moved).toBeGreaterThan(0);
      expect(moved / before).toBeLessThan(DRIVING.heavyDelta);
    });

    it("a bike still throws its rider in a hard crash", () => {
      const g = vehicleGame(cityVehicleSpec(), { god: false });
      for (let x = 64; x < 68; x++) g.grid.set(x, 84, Tile.Solid);
      const v = rideAt(g, "scooter", 66, ROAD_Y - 1, -Math.PI / 2);
      hold(g, 0.1, 0, 0);
      v.vy = -(VEHICLE.throwSpeed + 3);
      v.vx = 0;
      v.dir = -Math.PI / 2;
      hold(g, 1.5, 0, -1);
      expect(isDriving(g)).toBe(false);
      expect(g.player.hp).toBeLessThan(g.player.maxHp);
    });
  });
});
