/**
 * Car thefts a player expects to be crimes: a mission's steal target whose text names
 * the law brings a star with nobody around (the law watches it), and a pedestrian who
 * saw a car taken reports it although the thief drove off before the report delay.
 */
import { describe, expect, it } from "vitest";
import { NO_INPUT, WANTED, type GameSpec } from "@gen/spec";
import type { Entity } from "../../entity";
import { run } from "../../testing";
import { live, openGame, openSpec, place, quest } from "../core/test-helpers";
import { enterVehicle, spawnVehicle } from "../vehicles";
import { ROAD_Y, cityVehicleSpec, vehicleGame } from "../vehicles/testkit";
import { crime } from "./data";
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
});
