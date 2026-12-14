/**
 * Driving parity: the reference behaviours of arcade open-world driving, asserted on the sim.
 *
 * Sources: docs/feedback/research/mechanics-reference.md section 1.3 ("Reference behaviours",
 * driving; cited as R1..R12 below) and the stream targets in docs/feedback/streams/c-mechanics.md
 * ("Driving"). Where the two differ the band satisfies both, or the note says which wins. Absolute
 * times are not the note's (R2: 6-10 s to 90%): the engine's maps are small and every kind keeps its
 * `accel` seconds; shapes and ratios are what carry over. The baseline next to each line is the
 * behaviour before this round.
 *
 * Honesty about the numbers: none of the driving behaviours in the note has a measured source (all are
 * tagged [C], convention; see parity/README.md). Every band in this file is therefore CHOSEN HERE as this
 * engine's design target, not a measured value of another game.
 *
 * Every measure is taken on the vehicle test world (vehicles/testkit.ts): a long straight
 * street at ROAD_Y and an open lot for collisions.
 */
import { describe, expect, it } from "vitest";
import { Button, NO_INPUT, Tile, VEHICLE } from "@gen/spec";
import type { Entity } from "../entity";
import type { Game } from "../game";
import { angDiff } from "../math";
import { forwardSpeed, isDriving, joinTraffic, spawnVehicle, speedOf, statsOf, turnRateAt } from "../open/vehicles/index";
import { HEDGE_LOT, ROAD_Y, cityVehicleSpec, hold, rideAt, vehicleGame } from "../open/vehicles/testkit";

const DEG = Math.PI / 180;

/** The reference table. Baseline values are the measured behaviour before this round. */
export const DRIVING = {
  /** R1 front-loaded acceleration: half of top speed within this share of the time to 99% (baseline 0.51: linear). */
  t50OfT99: [0.2, 0.35],
  /** Time to 90% of top speed as a multiple of the kind's `accel` seconds (drive.test.ts keeps the same band). */
  t90OfAccel: [0.6, 1.2],
  /**
   * A car rolls when the stick is let go: seconds from top speed to a stop (baseline 2.4). Stream target;
   * the note's 10-20 s (R3 table) is for maps many times larger than ours.
   */
  coastTime: [4, 6],
  /** ...and the coasting distance as a multiple of the footbrake distance from the same speed (baseline 2.9; stream target 2.5-4, R3 implies more). */
  coastOverBrake: [2.5, 4.6],
  /** R3: coasting takes at least this many times as long as the footbrake (baseline 2.8). */
  coastOverBrakeTime: 3,
  /** R3: the footbrake stops from top speed at least this many times faster than the car reached it (time to 99%). */
  brakeOverAccel: 2.5,
  /** Footbrake (stick pulled back) from top speed stops within this many seconds of travel at top speed. */
  brakeTravel: 1,
  /** 30 degree glance along a wall at top speed, stick held: share of speed kept after 1 s (baseline 0.06)... */
  glanceKept: 0.6,
  /** ...and the heading ends within this many degrees of the wall (baseline: 30, still nose-in). */
  glanceAlign: 10,
  /** R7: a glance under 25 degrees keeps at least this share of the speed (20 degrees tested). */
  shallowKept: 0.8,
  /** R8: a square hit still stops the car, bouncing back at most this share of the impact speed. */
  squareLeft: 0.3,
  /** Yaw rate at top speed as a share of the peak (baseline 0.71). */
  turnAtTop: [0.45, 0.6],
  /** The peak yaw rate sits near a quarter of top speed. */
  peakShare: [0.15, 0.35],
  /** Turning circle radius (tiles) at the peak: a U-turn fits a 4-tile street. */
  peakRadius: 2,
  /** R5 handbrake turn from 60% of top speed: 45 degrees within this many seconds... */
  handbrakeT45: 1,
  /** ...losing no more than this share of the speed by then. */
  handbrakeLoss: 0.3,
  /** R10 and the stream target: a side tap on a car's rear quarter turns it this many degrees (baseline 0). */
  tapSpin: [60, 120],
  /** R9: a light vehicle hitting one at least four times its mass changes that one's speed by under this share. */
  heavyDelta: 0.25,
  /** A centred hit turns nobody more than this (degrees). */
  centredSpin: 5,
  /** Ramming a parked twin at top speed costs the player's car at least this share of its hit points (baseline 0). */
  twinDamage: 0.05,
} as const;

const inRange = (x: number, [lo, hi]: readonly [number, number]) => {
  expect(x).toBeGreaterThanOrEqual(lo);
  expect(x).toBeLessThanOrEqual(hi);
};

/** Put a vehicle at speed along its heading at once (the street is long, but this keeps measures clean). */
function atSpeed(v: Entity, speed: number): void {
  v.vx = Math.cos(v.dir) * speed;
  v.vy = Math.sin(v.dir) * speed;
  v.ai.spd = speed;
}

/** An open floor over HEDGE_LOT (the hedge removed) for collisions away from kerbs. */
function lot(g: Game): { x: number; y: number } {
  for (let y = HEDGE_LOT.y; y < HEDGE_LOT.y + HEDGE_LOT.h; y++) for (let x = HEDGE_LOT.x; x < HEDGE_LOT.x + HEDGE_LOT.w; x++) g.grid.set(x, y, Tile.Empty);
  return { x: HEDGE_LOT.x + 12, y: HEDGE_LOT.y + 12 };
}

/** Stop from top speed with a fixed input: seconds and tiles until under 0.3 tiles/s. */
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
      // Top speed is never exceeded.
      expect(top, ref).toBeLessThanOrEqual(st.top * 1.001);
    }
  });

  it("letting go of the stick rolls: seconds to a stop, and further than the footbrake", () => {
    const coast = stopFrom("sedan", 0, 0);
    const brake = stopFrom("sedan", -1, 0);
    inRange(coast.t, DRIVING.coastTime);
    inRange(coast.d / brake.d, DRIVING.coastOverBrake);
    // Footbrake: under a second of travel at top speed, much quicker than getting up to speed; coasting much longer.
    expect(brake.d).toBeLessThan(brake.top * DRIVING.brakeTravel);
    expect(coast.t).toBeGreaterThanOrEqual(brake.t * DRIVING.coastOverBrakeTime);
    const g = vehicleGame(cityVehicleSpec());
    const v = rideAt(g, "sedan", 40, ROAD_Y + 1, 0);
    let t99 = -1;
    hold(g, 6, 1, 0, 0, (i) => {
      if (t99 < 0 && forwardSpeed(v) >= statsOf(g, v).top * 0.99) t99 = (i + 1) / 60;
    });
    expect(brake.t * DRIVING.brakeOverAccel).toBeLessThanOrEqual(t99);
    // Boats still glide further than cars, mounts still stop quickest (the kinds keep their character).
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
    /** A wall along row ROAD_Y + 2 and the sedan aimed into it at `deg` degrees at top speed, stick held that way. */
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
      // 20 degrees at the sedan's top speed: the speed into the wall is under VEHICLE.crashSpeed.
      const r = wallRun(20);
      expect(r.dmg).toBe(0);
      expect(r.kept).toBeGreaterThanOrEqual(DRIVING.shallowKept);
      // Not reversed: still going the way it was.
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
        // Everyday vehicles U-turn on a street at their nimblest speed (a fast car needs to slow further or use the handbrake).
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
    /**
     * The player's `ref` comes from the north at `speed` and hits a parked `target` (heading east) side-on,
     * `offset` tiles behind the target's centre. Returns how far each turned (degrees) a second and a half later.
     */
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
      // Make the traffic car fast and blind: straight into the player's rear quarter.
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
      // Rolling into it, stick let go (pushing on would carry the van along, which is not the impact).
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
