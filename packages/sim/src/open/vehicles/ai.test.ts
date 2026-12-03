import { describe, expect, it } from "vitest";
import { NO_INPUT, Tile, VEHICLE } from "@gen/spec";
import { arrived, driveTo, flee, pursue, resetToRoad, spawnVehicle, roadNet, nearestEdge, giveVehicle, vdata, liveDyn } from "./index";
import { ROAD_Y, cityVehicleSpec, hold, rideAt, vehicleGame } from "./testkit";

describe("AI drivers (pursuit, routes, flight) for S3 and S5", () => {
  it("driveTo follows the roads to a point across town and stops there", () => {
    const g = vehicleGame(cityVehicleSpec());
    const v = spawnVehicle(g, "sedan", 66, ROAD_Y + 1, { dir: 0, crew: ["enemy:syndicate_driver"] })!;
    driveTo(g, v, 194, 194);
    const net = roadNet(g)!;
    let off = 0;
    for (let i = 0; i < 60 * 40 && !arrived(v); i++) {
      g.player.x = v.x + 4;
      g.player.y = v.y + 4;
      g.step(NO_INPUT);
      const ep = nearestEdge(net, v.x, v.y, 20);
      if (!ep || ep.d > ep.edge.w / 2 + 1.5) off++;
    }
    expect(arrived(v)).toBe(true);
    expect(Math.hypot(v.x - 194, v.y - 194)).toBeLessThan(2.5);
    expect(off).toBeLessThan(30);
    hold(g, 2, 0, 0, 0, () => ((g.player.x = v.x + 4), (g.player.y = v.y + 4)));
    expect(Math.hypot(v.vx, v.vy)).toBeLessThan(0.5);
  });

  it("a slow share still reaches the destination (corners never stall it below the steering dead zone)", () => {
    const g = vehicleGame(cityVehicleSpec());
    const v = spawnVehicle(g, "sedan", 66, ROAD_Y + 1, { dir: 0, crew: ["enemy:syndicate_driver"] })!;
    driveTo(g, v, 194, 194, 0.25);
    for (let i = 0; i < 60 * 120 && !arrived(v); i++) {
      g.player.x = v.x + 4;
      g.player.y = v.y + 4;
      g.step(NO_INPUT);
    }
    expect(arrived(v)).toBe(true);
  });

  it("a destination far from any car road is reached by the nearest road and then the last stretch", () => {
    const g = vehicleGame(cityVehicleSpec());
    const v = spawnVehicle(g, "sedan", 66, ROAD_Y + 1, { dir: 0, crew: ["enemy:syndicate_driver"] })!;
    const net = roadNet(g)!;
    // A point further from every street and avenue than the plain routing searches (24 tiles).
    let target: { x: number; y: number } | null = null;
    for (let y = 2; y < 254 && !target; y += 2) for (let x = 2; x < 254 && !target; x += 2) {
      const ep = nearestEdge(net, x, y, 90, ["street", "avenue"]);
      if (ep && ep.d > 26) target = { x, y };
    }
    expect(target).toBeTruthy();
    if (!target) return;
    driveTo(g, v, target.x, target.y);
    const c = v.ai.c as { m: string; pts?: { x: number; y: number }[] };
    expect(c.m).toBe("route");
    expect(c.pts!.length).toBeGreaterThan(1);
    const last = c.pts![c.pts!.length - 1]!;
    expect(Math.hypot(last.x - target.x, last.y - target.y)).toBeLessThan(0.01);
  });

  it("a pursuer closes on the player's car and keeps on its tail", () => {
    const g = vehicleGame(cityVehicleSpec());
    const mine = rideAt(g, "hatchback", 130, ROAD_Y + 1, 0);
    const cop = spawnVehicle(g, "watch_cruiser", 70, ROAD_Y + 1, { dir: 0, crew: ["enemy:watch_officer"] })!;
    pursue(cop, g.player.id, false);
    // The player drives east at half speed.
    hold(g, 12, 0.5, 0);
    const d = Math.hypot(cop.x - mine.x, cop.y - mine.y);
    expect(d).toBeLessThan(VEHICLE.pursueGap * 3);
    expect(mine.hp).toBe(mine.maxHp);
  });

  it("flee drives away from the threat", () => {
    const g = vehicleGame(cityVehicleSpec());
    const v = spawnVehicle(g, "runner_car", 130, ROAD_Y + 1, { dir: 0, crew: ["enemy:syndicate_driver"] })!;
    g.player.x = 120;
    g.player.y = ROAD_Y + 1;
    flee(v, g.player.id);
    const d0 = Math.hypot(v.x - g.player.x, v.y - g.player.y);
    hold(g, 6, 0, 0);
    expect(Math.hypot(v.x - g.player.x, v.y - g.player.y)).toBeGreaterThan(d0 + 25);
  });

  it("a wedged AI vehicle is put back on a road node", () => {
    const g = vehicleGame(cityVehicleSpec());
    const v = spawnVehicle(g, "sedan", 66, ROAD_Y + 1, { dir: 0, crew: ["enemy:syndicate_driver"] })!;
    // Wall it in on three sides and ask it to drive into the wall.
    for (let y = 96; y <= 100; y++) g.grid.set(69, y, 1);
    driveTo(g, v, 200, ROAD_Y + 1);
    g.player.x = 66;
    g.player.y = 140;
    hold(g, VEHICLE.stuckReset * 2 + 2, 0, 0);
    expect(v.x > 69 || Math.abs(v.y - (ROAD_Y + 1)) > 2).toBe(true);
    expect(resetToRoad(g, v)).toBe(true);
  });

  it("a car that rocks back and forth on its route without coming nearer the next point counts as stuck", () => {
    const g = vehicleGame(cityVehicleSpec());
    const v = spawnVehicle(g, "sedan", 66, ROAD_Y + 1, { dir: 0, crew: ["enemy:syndicate_driver"] })!;
    driveTo(g, v, 200, ROAD_Y + 1);
    g.player.x = 66;
    g.player.y = 140;
    // Held like a car against a kerb it cannot climb: back most of a tile, then forward to where it was,
    // every two seconds. Each push forward moves it, and none brings it nearer than it already came.
    let reset = false;
    let last = v.x;
    hold(g, VEHICLE.stuckReset * 2 + 4, 0, 0, 0, (i) => {
      if (reset || Math.abs(v.x - last) > 2 || Math.abs(v.y - (ROAD_Y + 1)) > 2) return void (reset = true);
      const phase = Math.floor(i / 30) % 4;
      v.x = last = 66 - (phase === 1 || phase === 2 ? 0.8 : 0);
      v.y = ROAD_Y + 1;
      v.vx = v.vy = 0;
    });
    expect(reset).toBe(true);
  });
});

describe("give_vehicle and spawn_vehicle", () => {
  it("give_vehicle parks an owned vehicle at a landmark's kerb and replaces it when run again with the same key", () => {
    const g = vehicleGame(cityVehicleSpec());
    const a = giveVehicle(g, "street_racer", "race_line", "k");
    const b = giveVehicle(g, "street_racer", "race_line", "k");
    const recs = vdata(g).dyn.filter((r) => r.key === "k");
    expect(recs.length).toBe(1);
    expect(recs[0]!.owned).toBe(true);
    if (a) expect(a.gone).toBe(true);
    void b;
  });

  it("a boat given far inland waits on the nearest water, never on the street where it was asked for", () => {
    const g = vehicleGame(cityVehicleSpec());
    const at = { x: 60, y: ROAD_Y };
    const boat = giveVehicle(g, "harbor_skiff", at, "b");
    const rec = vdata(g).dyn.find((r) => r.key === "b")!;
    expect(rec).toBeTruthy();
    const x = boat?.x ?? rec.x;
    const y = boat?.y ?? rec.y;
    expect(Math.hypot(x - at.x, y - at.y)).toBeGreaterThan(24);
    expect(g.grid.at(Math.floor(x), Math.floor(y))).toBe(Tile.Water);
  });

  it("spawn_vehicle runs as a begin action: crewed, hostile, pinned live at any distance", () => {
    const g = vehicleGame(cityVehicleSpec((s) => {
      s.rules.push({ id: "go", on: "game_start", ref: "", n: 0, if: [], do: [{ do: "spawn_vehicle", ref: "runner_car", n: 2, at: "glass_plaza", text: "syndicate_driver" }], once: true });
    }));
    const recs = vdata(g).dyn.filter((r) => r.ref === "runner_car");
    expect(recs.length).toBe(2);
    for (const r of recs) {
      expect(r.pin).not.toBe("");
      const e = liveDyn(g, r.id)!;
      expect(e).toBeDefined();
      expect(e.ai.crew).toEqual(["enemy:syndicate_driver"]);
      expect(e.flags & (1 << 9)).toBeTruthy();
    }
    expect(vdata(g).lastSpawned.length).toBe(2);
    // Still live after driving far away.
    g.player.x = 20;
    g.player.y = 20;
    hold(g, 1, 0, 0);
    for (const r of recs) expect(liveDyn(g, r.id)).toBeDefined();
  });
});
