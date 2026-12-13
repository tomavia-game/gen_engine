/**
 * Car thefts a player expects to be crimes: a mission's steal target whose text names
 * the law brings a star with nobody around (the law watches it), and a pedestrian who
 * saw a car taken reports it although the thief drove off before the report delay.
 * Delivering the stolen car to a garage pays the reward and charges no garage fee.
 */
import { describe, expect, it } from "vitest";
import { ECONOMY, Flag, NO_INPUT, WANTED, type GameSpec } from "@gen/spec";
import type { Entity } from "../../entity";
import { run } from "../../testing";
import { live, openGame, openSpec, place, quest } from "../core/test-helpers";
import { enterVehicle, exitVehicle, spawnVehicle } from "../vehicles";
import { ROAD_Y, cityVehicleSpec, vehicleGame } from "../vehicles/testkit";
import { crime } from "./data";
import { garagePrice } from "./economy";
import { noSpawns } from "./test-helpers";

const stealMission = (desc: string) =>
  quest({
    id: "m", title: "Test Job", desc, main: true,
    stages: [{ text: "Steal the courier van", objective: { type: "steal", ref: "courier_van", to: "rooks_garage" }, begin: [{ do: "spawn_vehicle", ref: "courier_van", n: 1, at: "pier_four" }] }],
    mission: { kind: "story", giver: "rook_tamsin", reward: 1 },
  });

function missionGame(desc: string) {
  const spec: GameSpec = openSpec("open_saltmarrow", true, (s) => {
    s.quests = [stealMission(desc)];
  });
  const g = openGame(spec, { camps: 0 });
  noSpawns(g);
  g.inject({ quests: { m: 0 } });
  run(g, 1);
  return g;
}

/** Nobody who could see: no law members, no pedestrians, anywhere. */
function clearWitnesses(g: ReturnType<typeof missionGame>): void {
  for (const e of live(g)) if ((e.kind === "enemy" || e.kind === "ped") && e.alive) g.remove(e);
}

describe("stealing a vehicle", () => {
  it("a mission's steal target whose text names the law brings one star with nobody watching", () => {
    const g = missionGame("Steal the courier van at Pier Four and bring it to Rook. You learn how to work the Harbor Watch.");
    const van = live(g).find((e) => e.kind === "vehicle" && e.ref === "courier_van") as Entity;
    expect(van.ai.owAlarm).toBe(1);
    clearWitnesses(g);
    place(g, van.x + 2.2, van.y);
    run(g, 1);
    expect(enterVehicle(g, van, true)).toBe(true);
    const ev = run(g, 2);
    expect(ev.find((e) => e.t === "crime")).toMatchObject({ crime: "theft" });
    expect(crime(g).stars).toBe(1);
    expect(van.ai.owAlarm).toBeUndefined();
  });

  it("even at the lowest heat tier the watched target is one star", () => {
    const g = missionGame("Steal the van before the police notice.");
    (g.spec.open!.wanted as { heat: number }).heat = 1;
    const van = live(g).find((e) => e.kind === "vehicle" && e.ref === "courier_van") as Entity;
    clearWitnesses(g);
    place(g, van.x + 2.2, van.y);
    run(g, 1);
    enterVehicle(g, van, true);
    run(g, 2);
    expect(crime(g).stars).toBe(1);
  });

  it("a steal mission that says nothing about the law: only witnesses count, so nobody around is no star", () => {
    const g = missionGame("Take the courier van from Pier Four to Rook.");
    const van = live(g).find((e) => e.kind === "vehicle" && e.ref === "courier_van") as Entity;
    expect(van.ai.owAlarm).toBeUndefined();
    clearWitnesses(g);
    place(g, van.x + 2.2, van.y);
    run(g, 1);
    enterVehicle(g, van, true);
    run(g, 60 * (WANTED.reportDelay + 1));
    expect(crime(g).stars).toBe(0);
  });

  it("a pedestrian who saw the car taken reports it after the delay although the thief drove out of sight", () => {
    const g = vehicleGame(cityVehicleSpec());
    crime(g).spawnT = 1e9;
    const v = spawnVehicle(g, "hatchback", 60, ROAD_Y + 1, { dir: 0 })!;
    g.player.x = 60;
    g.player.y = ROAD_Y - 0.6;
    g.newEntity("ped", "office_worker", 66.5, ROAD_Y, 0.6, 0.6);
    g.step(NO_INPUT);
    expect(enterVehicle(g, v, true)).toBe(true);
    run(g, 1);
    expect(crime(g).witnesses.length).toBe(1);
    // Gone well out of the witness's sight before the delay ends.
    v.x = g.player.x = 60 + WANTED.witnessRadius + 40;
    const ev = run(g, Math.round(WANTED.reportDelay * 60) + 5);
    expect(ev.find((e) => e.t === "crime")).toMatchObject({ crime: "theft" });
    expect(crime(g).stars).toBe(1);
  });

  it("getting back into a car the player already took is not a second theft (a stop on a pier added a star each time)", () => {
    const g = vehicleGame(cityVehicleSpec());
    crime(g).spawnT = 1e9;
    const v = spawnVehicle(g, "hatchback", 60, ROAD_Y + 1, { dir: 0 })!;
    g.player.x = 60;
    g.player.y = ROAD_Y - 0.6;
    g.newEntity("ped", "office_worker", 66.5, ROAD_Y, 0.6, 0.6);
    g.step(NO_INPUT);
    expect(enterVehicle(g, v, true)).toBe(true);
    let ev = run(g, Math.round(WANTED.reportDelay * 60) + 5);
    expect(ev.filter((e) => e.t === "crime" && e.crime === "theft")).toHaveLength(1);
    const stars = crime(g).stars;
    expect(stars).toBe(1);
    for (let k = 0; k < 3; k++) {
      expect(exitVehicle(g, true)).toBe(true);
      run(g, 30);
      expect(enterVehicle(g, v, true)).toBe(true);
      ev = run(g, Math.round(WANTED.reportDelay * 60) + 5);
      expect(ev.filter((e) => e.t === "crime")).toEqual([]);
    }
    expect(crime(g).stars).toBe(stars);
  });

  it("a pursuit car the player takes stops being one of the chase (no siren, not counted, not marked as a pursuer)", () => {
    const g = vehicleGame(cityVehicleSpec());
    g.player.x = 120;
    g.player.y = ROAD_Y - 0.6;
    g.inject({ wanted: 3 });
    crime(g).spawnT = 0;
    let car: Entity | undefined;
    for (let i = 0; i < 60 * 40 && !car; i++) {
      g.step(NO_INPUT);
      crime(g).escapeT = 0;
      car = live(g).find((e) => e.kind === "vehicle" && e.ai.owPur && e.alive);
    }
    expect(car, "a pursuit car joined the chase").toBeTruthy();
    expect(car!.flags & Flag.Pursuing).toBeTruthy();
    car!.x = g.player.x + 1.6;
    car!.y = ROAD_Y + 1;
    car!.vx = car!.vy = 0;
    expect(enterVehicle(g, car!, true)).toBe(true);
    expect(car!.ai.owPur).toBe(false);
    expect(car!.flags & (Flag.Pursuing | Flag.Siren)).toBe(0);
  });

  it("delivering a damaged, wanted car to the garage finishes the mission: the reward is paid and no garage fee is taken", () => {
    const g = missionGame("Steal the courier van at Pier Four and bring it to Rook. You learn how to work the Harbor Watch.");
    const van = live(g).find((e) => e.kind === "vehicle" && e.ref === "courier_van") as Entity;
    clearWitnesses(g);
    g.inject({ items: { chits: 40 + garagePrice() } });
    place(g, van.x + 2.2, van.y);
    run(g, 1);
    enterVehicle(g, van, true);
    run(g, 2);
    expect(crime(g).stars).toBe(1);
    van.hp = Math.round(van.maxHp / 2);
    const before = g.state.player.inventory.chits ?? 0;
    // Drive in from 12 tiles out, a little each tick, as a player would.
    const gar = live(g).find((e) => e.kind === "object" && e.variant === "garage" && e.ref === "rooks_bay");
    const goal = gar ?? { x: 0, y: 0 };
    const from = { x: goal.x + 12, y: goal.y };
    const events = [];
    for (let i = 0; i <= 60; i++) {
      const t = i / 60;
      van.x = g.player.x = from.x + (goal.x - from.x) * t;
      van.y = g.player.y = from.y + (goal.y - from.y) * t;
      van.vx = van.vy = 0;
      events.push(...run(g, 1));
    }
    events.push(...run(g, 30));
    expect(gar).toBeTruthy();
    expect(g.d.quests.find((q) => q.id === "m")!.state).toBe("done");
    const money = events.filter((e) => e.t === "money");
    expect(money.map((e) => (e as { n: number }).n)).toEqual([ECONOMY.reward[1]]);
    expect(g.state.player.inventory.chits).toBe(before + ECONOMY.reward[1]!);
    expect(events.find((e) => e.t === "mission" && e.state === "passed")).toMatchObject({ reward: ECONOMY.reward[1] });
    // The garage did not service the car as a side effect: still damaged, still wanted.
    expect(van.hp).toBeLessThan(van.maxHp);
    expect(crime(g).stars).toBe(1);
    // Leaving and coming back later is an ordinary paid visit.
    for (let i = 0; i < 20; i++) {
      van.x = g.player.x = goal.x + 12 + i;
      run(g, 1);
    }
    run(g, 60 * 11);
    van.x = g.player.x = goal.x;
    van.y = g.player.y = goal.y;
    const back = run(g, 2);
    expect(back.find((e) => e.t === "money")).toMatchObject({ n: -garagePrice() });
  });
});
