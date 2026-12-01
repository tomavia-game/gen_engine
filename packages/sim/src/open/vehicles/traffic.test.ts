import { describe, expect, it } from "vitest";
import { AMBIENT, NO_INPUT, OPEN, type SimEvent } from "@gen/spec";
import { Team, type Entity } from "../../entity";
import { spawnShot } from "../../combat/projectiles";
import { onScreen } from "../core";
import { joinTraffic, nearestEdge, roadNet, spawnVehicle, forwardSpeed } from "./index";
import { ROAD_Y, cityVehicleSpec, hold, peds, vehicleGame, vehicles } from "./testkit";

/** Player standing at a crossing in the middle of the map, ambient life on. */
function busy(tier = 3) {
  const g = vehicleGame(cityVehicleSpec(), { ambient: tier });
  g.player.x = 130;
  g.player.y = 130;
  return g;
}

describe("ambient traffic", () => {
  it("appears off screen only, on roads, up to the district's cap, and follows the road in the right-hand lane", () => {
    const g = busy(3);
    const net = roadNet(g)!;
    const seen = new Set<number>();
    let rightSide = 0;
    let samples = 0;
    let maxCars = 0;
    hold(g, 30, 0, 0, 0, () => {
      const cars = vehicles(g).filter((v) => v.ai.amb === "traffic");
      maxCars = Math.max(maxCars, cars.length);
      for (const v of cars) {
        if (!seen.has(v.id)) {
          seen.add(v.id);
          expect(onScreen(g, v.x, v.y), `car ${v.id} spawned on screen`).toBe(false);
        }
        const ep = nearestEdge(net, v.x, v.y, 10)!;
        expect(ep, "near a road").toBeTruthy();
        expect(ep.d).toBeLessThan(ep.edge.w / 2 + 1.2);
        if (Math.abs(forwardSpeed(v)) > 2 && ep.t > 4 && ep.t < ep.edge.len - 4) {
          // Right of the direction of travel: cross(heading, offset) > 0 with y down.
          const hx = Math.cos(v.dir);
          const hy = Math.sin(v.dir);
          const cross = hx * (v.y - ep.y) - hy * (v.x - ep.x);
          samples++;
          if (cross > 0.3) rightSide++;
        }
      }
    });
    expect(seen.size).toBeGreaterThan(3);
    expect(maxCars).toBeLessThanOrEqual(AMBIENT.cars[3]!);
    expect(samples).toBeGreaterThan(100);
    expect(rightSide / samples).toBeGreaterThan(0.9);
  });

  it("drives the road graph for a long time without crashing or getting stuck", () => {
    const g = vehicleGame(cityVehicleSpec());
    const v = spawnVehicle(g, "sedan", 66, ROAD_Y + 1, { dir: 0, crew: ["ped:office_worker"] })!;
    joinTraffic(g, v);
    // Ride along so it stays live and near.
    let moved = 0;
    let lx = v.x;
    let ly = v.y;
    const ev: SimEvent[] = [];
    for (let i = 0; i < 60 * 40; i++) {
      g.player.x = v.x + 3;
      g.player.y = v.y + 3;
      g.step(NO_INPUT);
      ev.push(...g.drainEvents());
      moved += Math.hypot(v.x - lx, v.y - ly);
      lx = v.x;
      ly = v.y;
    }
    expect(moved).toBeGreaterThan(40 * 6);
    expect(ev.filter((e) => e.t === "crash" && e.id === v.id)).toEqual([]);
    expect(v.hp).toBe(v.maxHp);
  });

  it("stops behind a parked car instead of hitting it, honks, then goes round it", () => {
    const g = vehicleGame(cityVehicleSpec());
    const parked = spawnVehicle(g, "courier_van", 90, ROAD_Y + 1, { dir: 0, owned: true })!;
    const v = spawnVehicle(g, "sedan", 60, ROAD_Y + 1, { dir: 0, crew: ["ped:office_worker"] })!;
    joinTraffic(g, v);
    g.player.x = 75;
    g.player.y = ROAD_Y - 3;
    const ev: SimEvent[] = [];
    let minGap = Infinity;
    hold(g, 12, 0, 0, 0, () => {
      ev.push(...g.drainEvents());
      if (Math.abs(v.y - parked.y) < 1) minGap = Math.min(minGap, parked.x - v.x);
    });
    expect(ev.some((e) => e.t === "crash")).toBe(false);
    expect(minGap).toBeGreaterThan((v.w + parked.w) / 2 - 0.05);
    expect(ev.some((e) => e.t === "vehicle" && e.state === "horn" && e.id === v.id)).toBe(true);
    expect(v.x).toBeGreaterThan(parked.x + 3);
    expect(parked.hp).toBe(parked.maxHp);
  });

  it("leaves when far and out of sight", () => {
    const g = busy(3);
    hold(g, 10, 0, 0);
    expect(vehicles(g).some((v) => v.ai.amb === "traffic")).toBe(true);
    // Jump far away: everything ambient left behind goes.
    g.player.x = 30;
    g.player.y = 30;
    hold(g, 1, 0, 0);
    for (const e of g.state.entities as Entity[]) {
      if (!e.ai?.amb) continue;
      expect(Math.hypot(e.x - 30, e.y - 30)).toBeLessThan(AMBIENT.despawn + OPEN.streamEvery);
    }
  });

  it("a district with no traffic and no pedestrians stays empty", () => {
    const g = busy(0);
    hold(g, 10, 0, 0);
    expect(vehicles(g).filter((v) => v.ai.amb).length).toBe(0);
    expect(peds(g).length).toBe(0);
  });
});

describe("pedestrians", () => {
  it("appear off screen on sidewalks and walk them", () => {
    const g = busy(3);
    const seen = new Set<number>();
    hold(g, 20, 0, 0, 0, () => {
      for (const p of peds(g)) {
        if (seen.has(p.id)) continue;
        seen.add(p.id);
        expect(onScreen(g, p.x, p.y)).toBe(false);
        expect(g.grid.atf(p.x, p.y)).toBe(0);
      }
    });
    expect(seen.size).toBeGreaterThan(3);
    expect(peds(g).length).toBeLessThanOrEqual(AMBIENT.peds[3]!);
    const walking = peds(g).filter((p) => Math.hypot(p.vx, p.vy) > 0.5);
    expect(walking.length).toBeGreaterThan(0);
  });

  it("flee from a gunshot nearby", () => {
    const g = busy(3);
    hold(g, 20, 0, 0);
    const p = peds(g)[0]!;
    expect(p).toBeDefined();
    // A shot hits a car parked next to them.
    const car = spawnVehicle(g, "sedan", p.x + 3, p.y, { dir: 0 })!;
    spawnShot(g, { owner: g.player.id, team: Team.Player, x: car.x, y: car.y - 2, dir: Math.PI / 2, speed: 14, range: 4, dmg: 5, element: "none", kb: 0, variant: "t" });
    let fled = false;
    hold(g, 0.5, 0, 0, 0, () => (fled ||= p.ai.st === "flee"));
    expect(fled).toBe(true);
    const fx = p.ai.fx as number;
    const fy = p.ai.fy as number;
    const d0 = Math.hypot(p.x - fx, p.y - fy);
    hold(g, 1, 0, 0);
    expect(Math.hypot(p.x - fx, p.y - fy)).toBeGreaterThan(d0 + 1);
  });
});
