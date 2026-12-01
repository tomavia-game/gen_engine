import { describe, expect, it } from "vitest";
import { NO_INPUT } from "@gen/spec";
import { Team } from "../../entity";
import { spawnShot } from "../../combat/projectiles";
import { ROAD_Y, cityVehicleSpec, rideAt, vehicleGame } from "./testkit";

describe("hostile shots at a driving player", () => {
  it("hit the vehicle, not the player, and enough of them wreck it", () => {
    const g = vehicleGame(cityVehicleSpec(), { god: false });
    const v = rideAt(g, "sedan", 80, ROAD_Y, 0);
    const hp = g.player.hp;
    const vhp = v.hp;
    // A shot from the side, aimed at the car's edge (not at the player's small riding body).
    spawnShot(g, { owner: 0, team: Team.Hostile, x: v.x + 0.6, y: v.y - 3, dir: Math.PI / 2, speed: 10, range: 6, dmg: 4, element: "none", kb: 0, variant: "t" });
    for (let i = 0; i < 30; i++) g.step(NO_INPUT);
    expect(g.player.hp).toBe(hp);
    expect(v.hp).toBeLessThan(vhp);
    while (v.hp > 0) {
      spawnShot(g, { owner: 0, team: Team.Hostile, x: v.x, y: v.y - 3, dir: Math.PI / 2, speed: 10, range: 6, dmg: 20, element: "none", kb: 0, variant: "t" });
      for (let i = 0; i < 30; i++) g.step(NO_INPUT);
    }
    expect(v.ai.wreckT).toBeGreaterThan(0);
    expect(g.player.hp).toBe(hp);
  });

  it("on foot, they hit the player as before", () => {
    const g = vehicleGame(cityVehicleSpec(), { god: false });
    g.player.x = 80;
    g.player.y = ROAD_Y;
    const hp = g.player.hp;
    spawnShot(g, { owner: 0, team: Team.Hostile, x: 80, y: ROAD_Y - 3, dir: Math.PI / 2, speed: 10, range: 6, dmg: 4, element: "none", kb: 0, variant: "t" });
    for (let i = 0; i < 30; i++) g.step(NO_INPUT);
    expect(g.player.hp).toBeLessThan(hp);
  });
});
