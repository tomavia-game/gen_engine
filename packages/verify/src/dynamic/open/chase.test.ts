/**
 * A chase the courier's own ride must win (round A, ringside-couriers-04): the fastest car in
 * the city is the target, the only parked rides are
 * hover-bikes of speed tier 2 (the scooter made the ringside courier's Drizzle) and the player carries no gun. The shipped game turned such a
 * chase into a drive because the target, spawned with no driver, never moved and a light ride
 * could not dent it, and with a driver it was gone before the player had a ride (a target that
 * starts where the mission is taken is moved a district away by compile and the ladder). The sim now
 * drives a crewless target, holds it until the player comes near in a vehicle, and counts every
 * ram; the bot fetches a ride before it starts the chase.
 */
import { describe, expect, it } from "vitest";
import { parseSpec, type GameSpec } from "@gen/spec";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import { buildWorld } from "@gen/worldgen";
import { missionPlan } from "../../open/plan";
import { playMission } from "./playtest";

/** The city with Paper Trail reduced to a chase of the Street Racer from Glass Plaza, a district from the giver and the finish. */
function city(driver: string): GameSpec {
  const raw = structuredClone(OPEN_FIXTURES.open_saltmarrow!) as unknown as { quests: { id: string; stages: unknown[] }[]; vehicles: { id: string; kind: string; speed: number; traffic: number }[] };
  // The courier's hover-bike: the scooter becomes a light hover vehicle of speed tier 2, the only ride in traffic.
  for (const v of raw.vehicles) {
    if (v.id === "scooter") Object.assign(v, { kind: "hover", speed: 2, traffic: 3 });
    else v.traffic = 0;
  }
  const q = raw.quests.find((x) => x.id === "m3_runner")!;
  q.stages = [{
    text: "Wreck the Street Racer",
    objective: { type: "chase", ref: "street_racer", to: "lighthouse_point" },
    begin: [{ do: "spawn_vehicle", ref: "street_racer", n: 1, at: "glass_plaza", text: driver }],
    fail: [{ kind: "target_escapes", ref: "street_racer" }],
  }];
  return parseSpec(raw);
}

function play(spec: GameSpec, seed: number) {
  const world = buildWorld(spec, seed);
  // Only the hover-bikes are parked: the nearest ride is the slowest one.
  for (const a of Object.values(world.areas)) a.spawns = a.spawns.filter((s) => s.kind !== "vehicle" || s.ref === "scooter");
  const m = structuredClone(missionPlan(spec).missions.find((x) => x.quest === "m3_runner")!);
  // No gun, no firebombs and no money for either: the chase is won by driving.
  const items = m.injection.items ?? {};
  for (const id of Object.keys(items)) delete items[id];
  return playMission(spec, world, seed, m);
}

describe("the bot wins a chase of a faster car on the slowest ride, without a gun", () => {
  for (const [driver, seed] of [["", 1], ["", 2], ["syndicate_driver", 1]] as const) {
    it(`${driver ? "a crewed" : "a crewless"} Street Racer, seed ${seed}`, () => {
      const { run } = play(city(driver), seed);
      expect(run.outcome, `${JSON.stringify(run.stuck)}\n${run.log.slice(-25).join("\n")}`).toBe("done");
    }, 180_000);
  }
});
