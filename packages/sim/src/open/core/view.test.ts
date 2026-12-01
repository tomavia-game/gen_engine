/**
 * Nothing appears in view (OPEN_FAIR.view): ambient enemies, traffic, pedestrians,
 * pursuers and streamed world spawns come in beyond what the player sees, on foot and
 * while driving, when the camera sees much further.
 */
import { describe, expect, it } from "vitest";
import { OPEN_FAIR } from "@gen/spec";
import type { Entity } from "../../entity";
import type { Game } from "../../game";
import { ROAD_Y, cityVehicleSpec, hold, rideAt, vehicleGame } from "../vehicles/testkit";
import { openSpec } from "./test-helpers";
import { isDriving, viewRadius } from "./safety";

const KINDS = new Set(["enemy", "npc", "vehicle", "ped", "object"]);

/** Watch every entity that appears; returns a checker to call each tick. */
function watch(g: Game) {
  const known = new Set((g.state.entities as Entity[]).map((e) => e.id));
  const appeared = { driving: 0, foot: 0, kinds: new Set<string>() };
  const bad: string[] = [];
  const check = () => {
    const p = g.player;
    for (const e of g.state.entities as Entity[]) {
      if (known.has(e.id)) continue;
      known.add(e.id);
      // Crews leave their own vehicle in view; that is not an appearance.
      if (!KINDS.has(e.kind) || e.ai.fromVehicle !== undefined || e.ai.owCrew) continue;
      const d = Math.hypot(e.x - p.x, e.y - p.y);
      appeared[isDriving(g) ? "driving" : "foot"]++;
      appeared.kinds.add(e.kind === "enemy" && e.ai.owPur ? "pursuer" : e.kind === "vehicle" && e.ai.owPur ? "pursuit car" : e.kind);
      if (d <= viewRadius(g)) bad.push(`${e.kind} ${e.ref} at ${d.toFixed(1)} (view ${viewRadius(g)})`);
    }
  };
  return { check, bad, appeared };
}

describe("nothing appears in view", () => {
  it("while driving fast across the city with traffic, pedestrians and a wanted level", () => {
    const g = vehicleGame(cityVehicleSpec(), { ambient: 4, spawns: true });
    g.inject({ hour: 12 });
    rideAt(g, "street_racer", 40, ROAD_Y, 0);
    expect(viewRadius(g)).toBe(OPEN_FAIR.view.drive);
    g.inject({ wanted: 2 });
    const w = watch(g);
    // East along the long street, then back west.
    hold(g, 9, 1, 0, 0, w.check);
    hold(g, 9, -1, 0, 0, w.check);
    expect(w.bad).toEqual([]);
    expect(w.appeared.driving).toBeGreaterThan(5);
  });

  it("on foot, through day and night, with enemies of every district", () => {
    const g = vehicleGame(openSpec("open_saltmarrow", true), { ambient: 3, spawns: true });
    const w = watch(g);
    g.player.x = 60;
    g.player.y = ROAD_Y;
    hold(g, 20, 1, 0, 0, w.check);
    g.inject({ hour: 22 });
    hold(g, 20, -1, 0.2, 0, w.check);
    expect(viewRadius(g)).toBe(OPEN_FAIR.view.foot);
    expect(w.bad).toEqual([]);
    expect(w.appeared.foot).toBeGreaterThan(5);
  });
});
