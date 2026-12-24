import { describe, expect, it } from "vitest";
import { Button, Flag, NO_INPUT, SIM_STEP_PRESS, SIM_STEP_VEHICLE, TOP, VEHICLE } from "@gen/spec";
import { otherInteractCloser, stepWantsVehicle } from "./player";
import { MASK } from "../../world/grid";
import { rule } from "../core/test-helpers";
import {
  addVehicleListener, enterVehicle, exitVehicle, inVehicle, isDriving, playerVehicle, removeVehicleListener, spawnVehicle, standOk, statsOf,
  vdata, wreck,
} from "./index";
import { LAKE, ROAD_Y, cityVehicleSpec, hold, press, rideAt, vehicleGame } from "./testkit";
import { joinTraffic } from "./ai";
import { spawnNpc } from "../../spawn";

function standBeside(g: ReturnType<typeof vehicleGame>, x: number, y: number) {
  g.player.x = x;
  g.player.y = y;
  g.player.vx = g.player.vy = 0;
}

describe("getting in and out", () => {
  it("Interact beside an owned vehicle gets in after the short animation; Interact again gets out on a free side", () => {
    const g = vehicleGame(cityVehicleSpec((s) => (s.player.abilities = s.player.abilities.filter((a) => a !== "hotwire"))));
    const v = spawnVehicle(g, "sedan", 60, ROAD_Y + 1, { dir: 0, owned: true })!;
    standBeside(g, 60, ROAD_Y - 0.6);
    g.step(NO_INPUT);
    expect(v.flags & Flag.Interactable).toBeTruthy();
    g.drainEvents();
    g.step({ ...NO_INPUT, buttons: Button.Interact });
    expect(isDriving(g)).toBe(false);
    let ticks = 1;
    while (!isDriving(g) && ticks < 120) g.step(NO_INPUT), ticks++;
    expect(ticks / 60).toBeGreaterThanOrEqual(VEHICLE.enterTime - 1 / 60);
    expect(ticks / 60).toBeLessThanOrEqual(VEHICLE.enterTime + 2 / 60);
    expect(g.player.flags & Flag.Driving).toBeTruthy();
    expect(v.flags & Flag.Driving).toBeTruthy();
    expect(g.drainEvents().some((e) => e.t === "vehicle" && e.state === "enter")).toBe(true);
    expect(g.state.open!.vehicle?.ref).toBe("sedan");
    hold(g, 1, 1, 0);
    expect(g.player.x).toBeCloseTo(v.x, 5);
    press(g, Button.Interact);
    expect(isDriving(g)).toBe(false);
    expect(g.player.flags & Flag.Driving).toBeFalsy();
    expect(g.player.w).toBe(TOP.bodyW);
    expect(standOk(g, g.player.x, g.player.y, TOP.bodyW, TOP.bodyH, g.player.mask)).toBe(true);
    // Out beside it, not inside it.
    expect(Math.abs(g.player.x - v.x) > v.w / 2 || Math.abs(g.player.y - v.y) > v.h / 2).toBe(true);
    // Control returns after the exit animation.
    const x0 = g.player.x;
    hold(g, 0.6, -1, 0);
    expect(g.player.x).toBeLessThan(x0 - 1);
  });

  it("with a car and a person both in reach, the prompt marks only the one the press goes to: the nearer", () => {
    const g = vehicleGame(cityVehicleSpec((s) => (s.player.abilities = s.player.abilities.filter((a) => a !== "hotwire"))));
    const v = spawnVehicle(g, "sedan", 60, ROAD_Y + 1, { dir: 0, owned: true })!;
    const npc = spawnNpc(g, g.spec.npcs[0]!.id, 60, ROAD_Y - 2.2)!;
    const marked = (e: { flags: number }) => !!(e.flags & Flag.Interactable);
    // Beside the person, the car's side a step further off: the person is offered, the car is not.
    standBeside(g, 60, ROAD_Y - 1.5);
    g.step(NO_INPUT);
    expect([marked(npc), marked(v)]).toEqual([true, false]);
    // Against the car door, the person a step behind: the car is offered, the person is not, and the press gets in.
    standBeside(g, 60, ROAD_Y - 0.6);
    g.step(NO_INPUT);
    expect([marked(npc), marked(v)]).toEqual([false, true]);
    g.step({ ...NO_INPUT, buttons: Button.Interact });
    let ticks = 1;
    while (!isDriving(g) && ticks < 120) g.step(NO_INPUT), ticks++;
    expect(isDriving(g)).toBe(true);
    expect(g.state.dialogue ?? null).toBeNull();
  });

  it("#162, simulation version 3: the vehicle the step points at takes the press over a person standing nearer", () => {
    for (const sim of [2, SIM_STEP_VEHICLE]) {
      const g = vehicleGame(cityVehicleSpec((s) => ((s.meta.sim = sim), (s.player.abilities = s.player.abilities.filter((a) => a !== "hotwire")))));
      const v = spawnVehicle(g, "sedan", 60, ROAD_Y + 1, { dir: 0, owned: true })!;
      const npc = spawnNpc(g, g.spec.npcs[0]!.id, 60, ROAD_Y - 2.2)!;
      // Beside the person, the car a step further off, and the guide's step is the car.
      standBeside(g, 60, ROAD_Y - 1.5);
      g.step(NO_INPUT);
      (g.state as { guide: unknown }).guide = { instruction: "Get in the Sedan.", reason: "", how: "", target: { area: g.area.id, x: v.x, y: v.y, label: "the Sedan" } };
      expect(stepWantsVehicle(g, v)).toBe(true);
      expect(otherInteractCloser(g, v), `sim ${sim}`).toBe(sim < SIM_STEP_VEHICLE);
      // A step that points elsewhere leaves the nearer person the press at every version.
      (g.state as { guide: unknown }).guide = { instruction: "Talk.", reason: "", how: "", target: { area: g.area.id, x: npc.x, y: npc.y, label: "them" } };
      expect(otherInteractCloser(g, v)).toBe(true);
    }
  });

  it("#333, simulation version 4: the person the step points at takes the press over a vehicle standing nearer", () => {
    for (const sim of [3, SIM_STEP_PRESS]) {
      const g = vehicleGame(cityVehicleSpec((s) => ((s.meta.sim = sim), (s.player.abilities = s.player.abilities.filter((a) => a !== "hotwire")))));
      const v = spawnVehicle(g, "sedan", 60, ROAD_Y + 1, { dir: 0, owned: true })!;
      const npc = spawnNpc(g, g.spec.npcs[0]!.id, 60, ROAD_Y - 2.2)!;
      standBeside(g, 60, ROAD_Y - 0.6);
      g.step(NO_INPUT);
      const step = { instruction: "Talk.", reason: "", how: "", target: { area: g.area.id, x: npc.x, y: npc.y, label: "them", entity: npc.id } };
      const st = g.state as { guide: unknown };
      npc.flags |= Flag.Interactable;
      st.guide = step;
      expect(otherInteractCloser(g, v), `sim ${sim}`).toBe(sim >= SIM_STEP_PRESS);
      st.guide = { ...step, target: { area: g.area.id, x: v.x, y: v.y, label: "the Sedan" } };
      expect(otherInteractCloser(g, v), `sim ${sim}`).toBe(false);
    }
  });

  it("exits on the other side when one side is a wall, and never traps the player", () => {
    const g = vehicleGame(cityVehicleSpec());
    // A wall along the north side of the van (the driver's door when heading east).
    for (let x = 60; x < 80; x++) g.grid.set(x, 95, 1);
    const v = rideAt(g, "courier_van", 70, ROAD_Y - 0.9, 0);
    hold(g, 0.2, 0, 0);
    expect(exitVehicle(g)).toBe(true);
    expect(standOk(g, g.player.x, g.player.y, TOP.bodyW, TOP.bodyH, g.player.mask)).toBe(true);
    expect(g.player.y).toBeGreaterThan(v.y);
    // Boxed in on every side: still out, at the nearest open tile.
    const w = rideAt(g, "sedan", 120, ROAD_Y + 1, 0);
    for (let y = 96; y <= 101; y++) for (let x = 117; x <= 123; x++) if (Math.abs(x + 0.5 - w.x) > 1 || Math.abs(y + 0.5 - w.y) > 1) g.grid.set(x, y, 1);
    expect(exitVehicle(g)).toBe(true);
    expect(standOk(g, g.player.x, g.player.y, TOP.bodyW, TOP.bodyH, g.player.mask)).toBe(true);
  });

  it("without hotwire only owned vehicles can be taken", () => {
    const g = vehicleGame(cityVehicleSpec((s) => (s.player.abilities = s.player.abilities.filter((a) => a !== "hotwire"))));
    const v = spawnVehicle(g, "sedan", 60, ROAD_Y + 1, { dir: 0 })!;
    standBeside(g, 60, ROAD_Y - 0.6);
    press(g, Button.Interact);
    hold(g, 0.5, 0, 0);
    expect(isDriving(g)).toBe(false);
    expect(enterVehicle(g, v)).toBe(false);
  });

  it("taking a driven car throws the driver out and reports a theft", () => {
    const g = vehicleGame(cityVehicleSpec());
    const thefts: boolean[] = [];
    const l = { theft: (_g: unknown, _v: unknown, driven: boolean) => thefts.push(driven) };
    addVehicleListener(l);
    try {
      const v = spawnVehicle(g, "hatchback", 60, ROAD_Y + 1, { dir: 0, crew: ["ped:office_worker"] })!;
      joinTraffic(g, v);
      v.vx = v.vy = 0;
      standBeside(g, 60, ROAD_Y - 0.6);
      press(g, Button.Interact);
      hold(g, 0.5, 0, 0);
      expect(playerVehicle(g)).toBe(v);
      expect(thefts).toEqual([true]);
      const ped = g.state.entities.find((e) => e.kind === "ped");
      expect(ped).toBeDefined();
    } finally {
      removeVehicleListener(l);
    }
  });

  it("a boat in open water lets the rider off only on a shore, except when it burns", () => {
    const g = vehicleGame(cityVehicleSpec());
    const v = rideAt(g, "harbor_skiff", LAKE.x + 12, LAKE.y + 12);
    expect(exitVehicle(g)).toBe(false);
    expect(isDriving(g)).toBe(true);
    wreck(g, v, 0);
    expect(exitVehicle(g)).toBe(true);
    expect(standOk(g, g.player.x, g.player.y, TOP.bodyW, TOP.bodyH, MASK.player)).toBe(true);
  });

  it("dying while driving puts the player back on foot", () => {
    const g = vehicleGame(cityVehicleSpec(), { god: false });
    rideAt(g, "sedan", 60, ROAD_Y + 1);
    g.player.hp = 0;
    g.d.state.player.hp = 0;
    g.d.state.mode = "dead";
    g.step(NO_INPUT);
    expect(vdata(g).drive).toBe(0);
    expect(g.player.flags & Flag.Driving).toBeFalsy();
  });

  it("vehicle_entered fires rules; in_vehicle tests id and kind", () => {
    const g = vehicleGame(cityVehicleSpec((s) => {
      s.rules.push(rule({ id: "r1", on: "vehicle_entered", ref: "sedan", do: [{ do: "set_flag", ref: "drove" }] }));
      s.rules.push(rule({ id: "r2", on: "timer", n: 0.5, once: false, if: [{ test: "in_vehicle", ref: "car" }], do: [{ do: "set_flag", ref: "in_car" }] }));
    }));
    expect(inVehicle(g, "")).toBe(false);
    const v = rideAt(g, "sedan", 60, ROAD_Y + 1);
    hold(g, 1, 0, 0);
    expect(g.state.flags.drove).toBe(true);
    expect(g.state.flags.in_car).toBe(true);
    expect(inVehicle(g, "sedan") && inVehicle(g, "car") && !inVehicle(g, "boat")).toBe(true);
    expect(statsOf(g, v).kind).toBe("car");
  });
});
