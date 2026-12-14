/**
 * Doors are for walkers (issue #91): a player riding or driving over a building's doorway
 * stays outside and in the seat; on foot the door takes them in as before; a rider who
 * stops on the doorstep and gets off goes in once they step off it and back on; a race
 * that starts on a doorstep is started and its checkpoint passed in the saddle; and the
 * guide tells a rider to get off before the door.
 */
import { describe, expect, it } from "vitest";
import { Button, Flag } from "@gen/spec";
import type { Game } from "../../game";
import { howLine } from "../../guide/how";
import { registerHows } from "../../guide/how";
import { run } from "../../testing";
import { quest } from "../core/test-helpers";
import { missions } from "../missions/data";
import { cityVehicleSpec, hold, press, rideAt, vehicleGame } from "./testkit";
import { vdata } from "./data";

/** The door of Dix's Armory: the open area's exit into its interior. */
const INSIDE = "int_dix_armory";
function door(g: Game): { x: number; y: number } {
  const ex = g.area.exits.find((e) => e.toArea === INSIDE)!;
  return { x: ex.rect.x + ex.rect.w / 2, y: ex.rect.y + ex.rect.h / 2 };
}

const mounted = (g: Game) => !!vdata(g).drive && (g.player.flags & Flag.Driving) !== 0;

describe("doorways and vehicles (#91)", () => {
  // One of each family of seat: an animal, a car, a bike, a cart.
  for (const ref of ["test_horse", "sedan", "scooter", "test_cart"]) {
    it(`${ref}: standing on a doorway in the seat stays outside and in the seat`, () => {
      const g = vehicleGame(cityVehicleSpec());
      run(g, 2);
      const d = door(g);
      const v = rideAt(g, ref, d.x, d.y);
      const ev = run(g, 30);
      expect(g.area.id).toBe("open");
      expect(mounted(g)).toBe(true);
      expect(vdata(g).drive).toBe(v.id);
      // The player is told why and what to do, once per crossing.
      const hints = ev.filter((e) => e.t === "hint" && e.about === "door_vehicle");
      expect(hints).toHaveLength(1);
      expect((hints[0] as { text: string }).text).toMatch(ref === "sedan" ? /^Get out to go in\./ : /^Get off to go in\./);
    });
  }

  it("riding across a doorway keeps going outside", () => {
    const g = vehicleGame(cityVehicleSpec());
    run(g, 2);
    const d = door(g);
    // The test world clears a 3-tile square around the landmark; the door is one tile east of it. Ride from the
    // landmark east over the door and back.
    rideAt(g, "test_horse", d.x - 2, d.y, 0);
    let entered = false;
    hold(g, 1.2, 1, 0, 0, () => (entered ||= g.area.id !== "open"));
    hold(g, 1.2, -1, 0, 0, () => (entered ||= g.area.id !== "open"));
    expect(entered).toBe(false);
    expect(mounted(g)).toBe(true);
  });

  it("on foot the door takes the player in, as before", () => {
    const g = vehicleGame(cityVehicleSpec());
    run(g, 2);
    const d = door(g);
    g.player.x = d.x;
    g.player.y = d.y;
    run(g, 60);
    expect(g.area.id).toBe(INSIDE);
  });

  it("getting off on the doorstep does what the hint says: the walker goes in", () => {
    const g = vehicleGame(cityVehicleSpec());
    run(g, 2);
    const d = door(g);
    const horse = rideAt(g, "test_horse", d.x, d.y);
    run(g, 5);
    expect(g.area.id).toBe("open");
    // Off the horse and standing on the doorway (wherever getting off put the rider, they step onto it).
    press(g, Button.Interact);
    run(g, 30);
    expect(mounted(g)).toBe(false);
    horse.y += 3;
    g.player.x = d.x;
    g.player.y = d.y;
    run(g, 60);
    expect(g.area.id).toBe(INSIDE);
  });

  it("a rider who gets off while still on the doorway is taken in without stepping off it first", () => {
    const g = vehicleGame(cityVehicleSpec());
    run(g, 2);
    const d = door(g);
    rideAt(g, "test_horse", d.x, d.y);
    run(g, 5);
    // Getting off puts the rider beside the horse, which still stands on the doorway: they go in all the same.
    press(g, Button.Interact);
    run(g, 60);
    expect(g.area.id).toBe(INSIDE);
  });

  it("a race that starts on a doorstep is started and its first checkpoint passed in the saddle", () => {
    const spec = cityVehicleSpec((s) => {
      s.quests = [quest({
        id: "m", title: "Wind Road Race", desc: "Race to the lighthouse.", main: false,
        stages: [{ text: "x", objective: { type: "race", ref: "dix_armory", to: "lighthouse_point", n: 3 } }],
        mission: { kind: "activity", giver: "", at: "dix_armory", reward: 1 },
      })];
    });
    const g = vehicleGame(spec);
    run(g, 2);
    const d = door(g);
    rideAt(g, "test_horse", d.x, d.y);
    g.inject({ quests: { m: 0 } });
    run(g, 30);
    expect(g.area.id).toBe("open");
    expect(mounted(g)).toBe(true);
    expect(g.d.quests.find((q) => q.id === "m")?.state).toBe("active");
    // The first checkpoint on the doorway itself: passed without being pulled indoors.
    const s = missions(g).stages.m!;
    s.gates[0] = { x: d.x, y: d.y };
    const races = run(g, 2).filter((e) => e.t === "race");
    expect(races).toHaveLength(1);
    expect(s.c.gate).toBe(1);
    expect(g.area.id).toBe("open");
    expect(mounted(g)).toBe(true);
  });

  it("the guide tells a rider to get off before the door, and a walker to walk in", () => {
    registerHows();
    const g = vehicleGame(cityVehicleSpec());
    rideAt(g, "test_horse", 40, 98);
    run(g, 1);
    expect(howLine("step:enter", { g, name: "", driving: true })).toBe("Get off, then walk through its door to go in. The marker shows the door.");
    expect(howLine("step:enter", { g, name: "", driving: false })).toBe("Walk through its door to go in. The marker shows the door.");
  });
});
