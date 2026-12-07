/**
 * The chase is fair at five stars (issue: police appeared on the player's bumper): pursuers on foot and
 * in cars first appear beyond what any of the three cameras shows, cars join one by one with their
 * sirens, and the map shows them coming.
 */
import { describe, expect, it } from "vitest";
import { CAMERA, OPEN_FAIR, WANTED } from "@gen/spec";
import type { Entity } from "../../entity";
import type { Game } from "../../game";
import { isDriving } from "../core";
import { ROAD_Y, cityVehicleSpec, hold, rideAt, vehicleGame } from "../vehicles/testkit";
import { crime } from "./data";

/**
 * The furthest a camera shows anything, by camera, on foot or driving: the overhead camera's far corner
 * on a phone held sideways (OPEN_FAIR.hostileEdge past the view radius); the chase and first-person
 * cameras fade everything out across CAMERA.fadeBand inside OPEN_FAIR.view and draw nothing beyond it.
 */
function seen(g: Game): Record<"overhead" | "chase" | "first", number> {
  const drive = isDriving(g);
  const view = drive ? OPEN_FAIR.view.drive : OPEN_FAIR.view.foot;
  expect(CAMERA.fadeBand).toBeGreaterThan(0);
  return { overhead: view + (drive ? OPEN_FAIR.hostileEdge.drive : OPEN_FAIR.hostileEdge.foot), chase: view, first: view };
}

function watch(g: Game) {
  // By object, not id: ids of removed entities are used again.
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
    // East along the long street and back, keeping the level.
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
