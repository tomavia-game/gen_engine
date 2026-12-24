import { describe, expect, it } from "vitest";
import { CAMERA, OPEN_FAIR, WANTED } from "@gen/spec";
import type { Entity } from "../../entity";
import type { Game } from "../../game";
import { isDriving } from "../core";
import { ROAD_Y, cityVehicleSpec, hold, rideAt, vehicleGame } from "../vehicles/testkit";
import { crime } from "./data";

function seen(g: Game): Record<"overhead" | "chase" | "first", number> {
  const drive = isDriving(g);
  const view = drive ? OPEN_FAIR.view.drive : OPEN_FAIR.view.foot;
  expect(CAMERA.fadeBand).toBeGreaterThan(0);
  return { overhead: view + (drive ? OPEN_FAIR.hostileEdge.drive : OPEN_FAIR.hostileEdge.foot), chase: view, first: view };
}

function watch(g: Game) {
  const known = new WeakSet<Entity>(g.state.entities as Entity[]);
  const bad: string[] = [];
  const cars: number[] = [];
  let appeared = 0;
  const check = () => {
    const p = g.player;
    for (const e of g.state.entities as Entity[]) {
      if (known.has(e)) continue;
      known.add(e);
      if (!e.ai.owPur || e.ai.fromVehicle !== undefined) continue;
      appeared++;
      if (e.kind === "vehicle") cars.push(g.d.playTime);
      const d = Math.hypot(e.x - p.x, e.y - p.y);
      for (const [cam, r] of Object.entries(seen(g))) if (d <= r) bad.push(`${e.kind} ${e.ref} at ${d.toFixed(1)} inside the ${cam} camera's ${r}`);
    }
  };
  return { check, bad, cars, appeared: () => appeared };
}

describe("five stars: a chase the player can see coming", () => {
  it("on foot: pursuers appear beyond every camera's view", () => {
    const g = vehicleGame(cityVehicleSpec());
    g.player.x = 120;
    g.player.y = ROAD_Y;
    g.inject({ wanted: 5 });
    crime(g).spawnT = 0;
    const w = watch(g);
    for (let s = 0; s < 20; s++) {
      hold(g, 1, 0, 0, 0, w.check);
      crime(g).escapeT = 0;
    }
    expect(w.bad).toEqual([]);
    expect(w.appeared()).toBeGreaterThan(3);
  });

  it("driving fast: pursuit cars appear beyond every camera's view, one per WANTED.carEvery, and show on the map", () => {
    const g = vehicleGame(cityVehicleSpec());
    rideAt(g, "street_racer", 40, ROAD_Y + 1, 0);
    g.inject({ wanted: 5 });
    crime(g).spawnT = 0;
    const w = watch(g);
    let marked = 0;
    for (const dir of [1, -1, 1]) {
      hold(g, 8, dir, 0, 0, () => {
        w.check();
        crime(g).escapeT = 0;
        const cars = (g.state.entities as Entity[]).filter((e) => e.kind === "vehicle" && e.ai.owPur && e.alive && !e.gone);
        for (const v of cars) if (g.state.open!.markers.some((m) => m.entity === v.id)) marked++;
      });
    }
    expect(w.bad).toEqual([]);
    expect(w.cars.length).toBeGreaterThan(0);
    for (let i = 1; i < w.cars.length; i++) expect(w.cars[i]! - w.cars[i - 1]!).toBeGreaterThanOrEqual(WANTED.carEvery - 0.05);
    expect(marked).toBeGreaterThan(0);
  });
});
