/**
 * #131: every vehicle a player drives on land is clearly faster than sprinting (VEHICLE.minOverSprint), and
 * gets there in a few seconds, without heavy vehicles turning into sports cars. In "Fog and Rye" a speed
 * tier 2 heavy (the Beer Truck) topped out at 9.75 tiles/s against an 8.7 tiles/s sprint.
 */
import { describe, expect, it } from "vitest";
import { Button, SIM_DRIVE_FLOOR, TOP, VEHICLE, VEHICLE_KINDS, type GameSpec, type Vehicle } from "@gen/spec";
import { forwardSpeed, statsOf, vehicleStats } from "./index";
import { ROAD_Y, cityVehicleSpec, hold, rideAt, vehicleGame } from "./testkit";
import { derive } from "./stats";
import { kindRow, sprintSpeed, vehicleTop } from "./top";
import { vehicleSpeed } from "../missions/deps";

// The floor is a rule of simulation version 3 (SIM_DRIVE_FLOOR): the specs here are games of that version, and one
// test holds that a game stored before it has no floor.
const SIM3 = { sim: SIM_DRIVE_FLOOR } as GameSpec["meta"];

const KINDS = Object.keys(VEHICLE_KINDS);
const LANDKINDS = KINDS.filter((k) => k !== "boat");
const TIERS = [1, 2, 3, 4, 5];

const specWith = (player: number, meta: GameSpec["meta"] = SIM3): GameSpec => ({ meta, player: { speed: player }, vehicles: [] }) as unknown as GameSpec;
const def = (kind: string, speed: number): Vehicle =>
  ({ id: "v", name: "V", kind, speed, handling: 3, toughness: 3, seats: 1, weapon: "", siren: false, traffic: 0, regions: [], price: 0, look: { tags: "" } }) as Vehicle;

describe("the drive floor over the whole VEHICLE table", () => {
  it("a game stored before simulation version 3 has no floor: the tier speed, as it was verified", () => {
    for (const sim of [undefined, 1, 2]) {
      const old = specWith(5, { sim } as GameSpec["meta"]);
      for (const kind of LANDKINDS) expect(vehicleTop(old, def(kind, 1)), `${kind}, sim ${sim}`).toBe(VEHICLE.topSpeed[0]! * kindRow(kind).speed);
    }
  });

  it("every land kind at every speed tier tops out at least minOverSprint times the sprint, for every player speed tier", () => {
    expect(VEHICLE.minOverSprint).toBeGreaterThanOrEqual(1.5);
    for (const p of TIERS) {
      const sprint = TOP.moveSpeed[p - 1]! * TOP.sprintMul;
      for (const kind of LANDKINDS)
        for (const t of TIERS) {
          const st = derive(def(kind, t), 0);
          const floored = vehicleStats({ ...specWith(p), vehicles: [def(kind, t)] } as GameSpec, "v", true)!;
          expect(floored.top, `${kind} tier ${t}, player tier ${p}`).toBeGreaterThanOrEqual(VEHICLE.minOverSprint * sprint - 1e-9);
          // Above the floor nothing changes; acceleration keeps the kind's seconds to top speed.
          expect(floored.top).toBe(Math.max(st.top, VEHICLE.minOverSprint * sprint));
          expect(floored.top / floored.acc).toBeCloseTo(st.top / st.acc, 9);
          // The turn rate scales with the top speed: the same lines at each share of top speed, only quicker.
          expect(floored.turn).toBeCloseTo(st.turn * (floored.top / st.top), 9);
        }
    }
  });

  it("keeps heavies heavy: never faster than a car of the same tier, never near a fast car, and slower to get going", () => {
    for (const p of TIERS)
      for (const t of TIERS) {
        const s = specWith(p);
        expect(vehicleTop(s, def("heavy", t))).toBeLessThanOrEqual(vehicleTop(s, def("car", t)));
        expect(vehicleTop(s, def("heavy", t))).toBeLessThan(vehicleTop(s, def("fast_car", 5)) * 0.75);
      }
    expect(VEHICLE.kind.heavy.accel).toBeGreaterThan(VEHICLE.kind.car.accel);
  });

  it("boats keep their tier speed (nobody sprints on water)", () => {
    expect(vehicleTop(specWith(5), def("boat", 1))).toBe(VEHICLE.topSpeed[0]! * VEHICLE.kind.boat.speed);
  });

  it("only the player's vehicle has the floor: traffic, AI drivers and mission timers keep the tier speed", () => {
    const spec = cityVehicleSpec((x) => (x.meta.sim = SIM_DRIVE_FLOOR));
    const van = spec.vehicles!.find((v) => v.id === "courier_van")!;
    const paper = VEHICLE.topSpeed[van.speed - 1]! * VEHICLE.kind.heavy.speed;
    expect(vehicleStats(spec, "courier_van")!.top).toBe(paper);
    expect(vehicleSpeed(spec, "courier_van")).toBe(paper);
    expect(vehicleStats(spec, "courier_van", true)!.top).toBeGreaterThan(paper);
    const g = vehicleGame(spec);
    const v = rideAt(g, "courier_van", 40, ROAD_Y + 1, 0);
    expect(statsOf(g, v).top).toBe(vehicleStats(spec, "courier_van", true)!.top);
  });
});

/** Distance covered from a standstill in `secs` with the stick held east, and the time to half the floor. */
function drive(spec: GameSpec, ref: string, secs: number) {
  const g = vehicleGame(spec);
  const v = rideAt(g, ref, 40, ROAD_Y + 1, 0);
  const x0 = v.x;
  let tHalf = -1;
  const half = (VEHICLE.minOverSprint * sprintSpeed(spec)) / 2;
  hold(g, secs, 1, 0, 0, (i) => {
    if (tHalf < 0 && forwardSpeed(v) >= half) tHalf = (i + 1) / 60;
  });
  return { dist: v.x - x0, y: v.y, top: statsOf(g, v).top, tHalf };
}

function sprint(spec: GameSpec, secs: number): number {
  const g = vehicleGame(spec);
  g.player.x = 40;
  g.player.y = ROAD_Y + 1;
  const x0 = g.player.x;
  hold(g, secs, 1, 0, Button.Dash);
  return g.player.x - x0;
}

describe("on the road: the slowest vehicles against a sprint", () => {
  // The fixture's courier van is the Beer Truck's twin (heavy, speed tier 2; player speed tier 3).
  const cases: [string, (s: GameSpec) => void][] = [
    ["courier_van (heavy tier 2, player tier 3)", () => {}],
    ["courier_van (heavy tier 1, player tier 5)", (s) => {
      s.player.speed = 5;
      s.vehicles!.find((v) => v.id === "courier_van")!.speed = 1;
    }],
    ["test_cart (cart tier 1, player tier 5)", (s) => {
      s.player.speed = 5;
      s.vehicles!.find((v) => v.id === "test_cart")!.speed = 1;
    }],
  ];
  for (const [name, mut] of cases) {
    it(`${name}: gets to half the floor in under 1.5 s and covers clearly more road than a sprint in 8 s`, () => {
      const spec = cityVehicleSpec((x) => ((x.meta.sim = SIM_DRIVE_FLOOR), mut(x)));
      const ref = name.split(" ")[0]!;
      const run = sprint(spec, 8);
      expect(run, "the sprint itself").toBeGreaterThan(sprintSpeed(spec) * 8 * 0.95);
      const d = drive(spec, ref, 8);
      expect(d.top).toBeGreaterThanOrEqual(VEHICLE.minOverSprint * sprintSpeed(spec) - 1e-9);
      expect(d.tHalf).toBeGreaterThan(0);
      expect(d.tHalf).toBeLessThan(1.5);
      expect(Math.abs(d.y - (ROAD_Y + 1)), "stayed in its lane").toBeLessThan(0.3);
      expect(d.dist / run, `drove ${d.dist.toFixed(1)} against ${run.toFixed(1)} on foot`).toBeGreaterThan(1.2);
    });
  }
});
