/** Crime with vehicles: thefts, pursuit cars by rank, their crews, retiring, drive-bys, run-over pedestrians. */
import { describe, expect, it } from "vitest";
import { Button, Flag, NO_INPUT, WANTED } from "@gen/spec";
import type { Entity } from "../../entity";
import { giveItem } from "../../logic/items";
import { run } from "../../testing";
import { enterVehicle, spawnPed, spawnVehicle } from "../vehicles";
import { ROAD_Y, cityVehicleSpec, hold, rideAt, vehicleGame, vehicles } from "../vehicles/testkit";
import { crime } from "./data";
import { put } from "./test-helpers";

const lawCars = (g: ReturnType<typeof vehicleGame>) => vehicles(g).filter((v) => v.ai.owPur);

describe("vehicles and the law", () => {
  it("stealing a car in view of the law is one star (theft at the standard heat tier)", () => {
    const g = vehicleGame(cityVehicleSpec());
    crime(g).spawnT = 1e9;
    const v = spawnVehicle(g, "hatchback", 60, ROAD_Y + 1, { dir: 0 })!;
    g.player.x = 60;
    g.player.y = ROAD_Y - 0.6;
    put(g, "watch_officer", 70.5, ROAD_Y);
    g.step(NO_INPUT);
    expect(enterVehicle(g, v, true)).toBe(true);
    const ev = run(g, 2);
    expect(ev.find((e) => e.t === "crime")).toMatchObject({ crime: "theft" });
    expect(crime(g).stars).toBe(1);
    expect(crime(g).heat).toBeCloseTo(WANTED.heat.theft, 1);
  });

  it("from two stars the rank's car pursues with siren and crew; at zero stars it retires", () => {
    const g = vehicleGame(cityVehicleSpec());
    g.player.x = 120;
    g.player.y = ROAD_Y;
    g.inject({ wanted: 3 });
    crime(g).spawnT = 0;
    let most = 0;
    for (let i = 0; i < 60 * 25 && !lawCars(g).length; i++) {
      g.step(NO_INPUT);
      crime(g).escapeT = 0;
    }
    for (let i = 0; i < 60 * 5; i++) {
      g.step(NO_INPUT);
      crime(g).escapeT = 0;
      most = Math.max(most, lawCars(g).length);
    }
    const cars = lawCars(g);
    expect(cars.length).toBeGreaterThan(0);
    expect(most).toBeLessThanOrEqual(WANTED.cars[3]!);
    for (const v of cars) {
      expect(v.ref).toBe("watch_cruiser");
      expect(v.flags & Flag.Siren).toBeTruthy();
      expect(v.flags & Flag.Pursuing).toBeTruthy();
    }
    const v = cars[0]!;
    g.inject({ wanted: 0 });
    crime(g).spawnT = 0;
    const ev = run(g, 3);
    expect(v.ai.owPur).toBe(false);
    expect(v.flags & Flag.Siren).toBeFalsy();
    expect(ev.some((e) => e.t === "vehicle" && e.state === "siren_off")).toBe(true);
  });

  it("a pursuit car's crew that gets out pursues on foot", () => {
    const g = vehicleGame(cityVehicleSpec());
    g.player.x = 120;
    g.player.y = ROAD_Y;
    g.inject({ wanted: 2 });
    const v = spawnVehicle(g, "watch_cruiser", 124, ROAD_Y, { dir: Math.PI, crew: ["enemy:watch_officer", "enemy:watch_officer"], driven: true })!;
    v.ai.owPur = true;
    v.vx = v.vy = 0;
    crime(g).spawnT = 0;
    let crew: Entity[] = [];
    for (let i = 0; i < 120 && !crew.length; i++) {
      g.step(NO_INPUT);
      crew = (g.state.entities as Entity[]).filter((e) => e.kind === "enemy" && e.ai.fromVehicle === v.id);
    }
    expect(crew.length).toBe(2);
    for (const e of crew) {
      expect(e.ai.owPur).toBe(true);
      expect(e.flags & Flag.Hostile).toBeTruthy();
    }
  });

  it("drive-by: the current gun fires from the car; a melee weapon does nothing at the wheel", () => {
    const g = vehicleGame(cityVehicleSpec());
    g.inject({ items: { chits: 40, pistol_ammo: 30 } });
    giveItem(g, "pistol_item", 1);
    rideAt(g, "sedan", 80, ROAD_Y);
    g.drainEvents();
    run(g, 2);
    const shots = run(g, 60, { buttons: Button.Attack, aimX: 0, aimY: 1 }).filter((e) => e.t === "attack" && e.weapon === "pistol");
    expect(shots.length).toBeGreaterThan(1);
    g.step({ ...NO_INPUT, ui: { type: "select_weapon", weapon: "fists" } });
    run(g, 2);
    expect(g.state.player.weapons.primary).toBe("");
    const swings = run(g, 30, { buttons: Button.Attack }).filter((e) => e.t === "attack");
    expect(swings.length).toBe(0);
  });

  it("running over a pedestrian in view of the law is a vehicle crime", () => {
    const g = vehicleGame(cityVehicleSpec());
    crime(g).spawnT = 1e9;
    rideAt(g, "sedan", 60, ROAD_Y, 0);
    put(g, "watch_officer", 84.5, ROAD_Y - 1.5);
    const ped = spawnPed(g, "office_worker", 74, ROAD_Y)!;
    g.drainEvents();
    const ev: ReturnType<typeof g.drainEvents> = [];
    hold(g, 2.5, 1, 0, 0, () => {
      ped.vx = ped.vy = 0;
      ped.x = 74;
      ped.y = ROAD_Y;
      ev.push(...g.drainEvents());
    });
    const hits = ev.filter((e) => e.t === "hit" && e.target === ped.id);
    expect(hits.length, JSON.stringify(ev.filter((e) => e.t !== "move_fx").slice(0, 12))).toBeGreaterThan(0);
    expect(ev.some((e) => e.t === "crime" && (e.crime === "vehicle" || e.crime === "murder"))).toBe(true);
  });
});

describe("garage drive-in", () => {
  it("driving a damaged car into the garage repairs it and clears the wanted level, once per visit", () => {
    const g = vehicleGame(cityVehicleSpec(), { spawns: true });
    crime(g).spawnT = 1e9;
    const gar = (g.state.entities as Entity[]).find((e) => e.kind === "object" && e.variant === "garage")!;
    const v = rideAt(g, "sedan", gar.x + 8, gar.y, Math.PI);
    v.hp = Math.floor(v.maxHp / 2);
    g.inject({ wanted: 1, items: { chits: 200 } });
    for (let i = 0; i < 240 && crime(g).stars > 0; i++) {
      const dx = gar.x - v.x;
      const dy = gar.y - v.y;
      const d = Math.hypot(dx, dy) || 1;
      g.step({ ...NO_INPUT, moveX: d > 1 ? dx / d : 0, moveY: d > 1 ? dy / d : 0 });
    }
    expect(crime(g).stars).toBe(0);
    expect(v.hp).toBe(v.maxHp);
    const left = g.state.player.inventory.chits;
    run(g, 30);
    expect(g.state.player.inventory.chits).toBe(left);
  });
});
