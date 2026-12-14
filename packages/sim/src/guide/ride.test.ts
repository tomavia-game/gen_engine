/**
 * Lines about vehicles follow the vehicle (issue #90): a drive stage in a game of mounts
 * says "Ride to ... Get on a mount first.", in a game of boats "Sail to", and in the city
 * "Drive to ... Get in a vehicle first." as before. One case per kind of text the sim
 * writes: the mission instruction (open/missions/describe.ts), the how lines (how.ts),
 * fail conditions (open/missions/fails.ts), side jobs (open/city), the tutorial's lesson and
 * the vehicle hints (open/vehicles).
 */
import { describe, expect, it } from "vitest";
import { Quest, type GameSpec, type Objective } from "@gen/spec";
import { Game } from "../game";
import { run } from "../testing";
import { openSpec } from "../open/core/test-helpers";
import { openTestWorld } from "../open/core/testworld";
import { cityAdditions } from "../open/city/test-helpers";
import { startJob } from "../open/city/jobs";
import { howLine, registerHows } from "./how";
import { cityVehicleSpec, rideAt, vehicleGame } from "../open/vehicles/testkit";
import { lessonsFor } from "../open/tutorial/lessons";

type Stage = { objective: Partial<Objective> & { type: Objective["type"] } } & Record<string, unknown>;

/** The city fixture with its vehicles turned into `kind` (every one, or as `mut` says), running one mission stage. */
function game(stage: Stage | null, mut: (s: GameSpec) => void = () => {}): Game {
  const spec = openSpec("open_saltmarrow", true, (s) => {
    if (stage) s.quests = [Quest.parse({ id: "main", title: "The Job", main: true, auto: true, stages: [{ text: "Model text", ...stage }] })];
    mut(s);
  });
  const g = new Game({ spec, world: openTestWorld(spec, 1), seed: 1, autostart: true });
  run(g, 1);
  return g;
}

const all = (kind: GameSpec["vehicles"] extends (infer V)[] | undefined ? V extends { kind: infer K } ? K : never : never) => (s: GameSpec) => {
  for (const v of s.vehicles ?? []) v.kind = kind;
};
/** Woolwind's shape: goats, a cart and a skimmer, and the player starts on a goat. */
const woolwind = (s: GameSpec) => {
  s.vehicles!.forEach((v, i) => (v.kind = i === 0 ? "cart" : i === 1 ? "hover" : "mount"));
  s.open!.startVehicle = s.vehicles![2]!.id;
};
const instruction = (g: Game) => g.state.quests.find((q) => q.id === "main")!.instruction;
const DRIVE: Stage = { objective: { type: "drive", to: "palm_gazebo" } };

describe("mission instructions follow the vehicle (#90)", () => {
  it("a drive stage in the city still says Drive and Get in", () => {
    expect(instruction(game(DRIVE))).toBe("Drive to Palm Gazebo in Palm Heights. Get in a vehicle first.");
  });

  it("in a game of mounts it says Ride and Get on", () => {
    expect(instruction(game(DRIVE, all("mount")))).toBe("Ride to Palm Gazebo in Palm Heights. Get on a mount first.");
  });

  it("in Woolwind's mix of goats, a cart and a skimmer it says Ride", () => {
    expect(instruction(game(DRIVE, woolwind))).toBe("Ride to Palm Gazebo in Palm Heights. Get on a mount first.");
  });

  it("in a game of boats it says Sail", () => {
    expect(instruction(game(DRIVE, all("boat")))).toBe("Sail to Palm Gazebo in Palm Heights. Get in a boat first.");
  });

  it("a drive that names a kind uses that kind's words", () => {
    expect(instruction(game({ objective: { type: "drive", ref: "mount", to: "palm_gazebo" } }))).toBe("Ride to Palm Gazebo in Palm Heights. Get on a mount first.");
  });

  it("steal: the line after taking a mount says Ride it, and the fails speak of an animal", () => {
    const stage: Stage = {
      objective: { type: "steal", ref: "courier_van", to: "rooks_garage" },
      fail: [{ kind: "left_vehicle", ref: "courier_van" }, { kind: "vehicle_wrecked", ref: "courier_van" }],
    };
    const g = game(stage, all("mount"));
    expect(g.state.quests.find((q) => q.id === "main")!.fails).toEqual(["Stay on the Courier Van", "Keep the Courier Van safe"]);
    const car = game(stage);
    expect(car.state.quests.find((q) => q.id === "main")!.fails).toEqual(["Stay in the Courier Van", "Do not wreck the Courier Van"]);
  });
});

describe("how lines follow the vehicle (#90)", () => {
  registerHows();
  it("race, steal, reach and the vehicle gate", () => {
    const g = game(null, all("mount"));
    const race = { type: "race", ref: "race_line", to: "lighthouse_point", n: 3 } as Objective;
    expect(howLine("race", { g, o: race, name: "", driving: false })).toBe("Press {interact} beside a mount to get on, then ride through each checkpoint in order.");
    expect(howLine("race", { g, o: race, name: "", driving: true })).toBe("Ride through each checkpoint in order. The next one is marked on the minimap.");
    expect(howLine("steal", { g, o: { type: "steal", ref: "sedan", to: "" } as Objective, name: "", driving: true })).toBe("Ride it with {move} to the marker. Keep it out of harm's way.");
    expect(howLine("step:reach", { g, name: "", driving: false })).toContain("Press {interact} beside a mount to get on and get there faster.");
    const city = game(null);
    expect(howLine("race", { g: city, o: race, name: "", driving: false })).toBe("Press {interact} beside a vehicle to get in, then drive through each checkpoint in order.");
    const boats = game(null, all("boat"));
    expect(howLine("race", { g: boats, o: race, name: "", driving: true })).toBe("Sail through each checkpoint in order. The next one is marked on the minimap.");
  });
});

describe("side jobs, the tutorial and vehicle hints follow the vehicle (#90)", () => {
  it("a job run from a mount says Get on", () => {
    const g = game(null, (s) => {
      cityAdditions(s);
      for (const v of s.vehicles ?? []) v.kind = "mount";
      for (const j of s.jobs ?? []) j.at = "";
    });
    const job = g.spec.jobs!.find((j) => j.vehicle)!;
    expect(startJob(g, job.id)).toMatch(/^Get on an? /);
  });

  it("the driving lesson says get on and get off for an animal", () => {
    const lesson = (g: Game) => lessonsFor(g).find((l) => l.about === "drive")!.text(g);
    expect(lesson(game(null, all("mount")))).toContain("press {interact} to get on. Steer with {move}; press {exit} to get off.");
    // The city's first ride is its scooter, which is got on too; without it, a car.
    expect(lesson(game(null))).toBe("Walk up to a bike and press {interact} to get on. Steer with {move}; press {exit} to get off.");
    const cars = game(null, (s) => (s.vehicles = s.vehicles!.filter((v) => v.kind !== "bike")));
    expect(lesson(cars)).toBe("Walk up to a car and press {interact} to get in. Steer with {move}; press {exit} to get out.");
  });

  it("the first hint in the seat says how to get out, or off", () => {
    const hint = (ref: string) => {
      const g = vehicleGame(cityVehicleSpec());
      run(g, 2);
      g.drainEvents();
      rideAt(g, ref, 40, 98);
      return (g.drainEvents().find((e) => e.t === "hint" && e.about === "drive") as { text: string } | undefined)?.text ?? "";
    };
    expect(hint("sedan")).toMatch(/\{interact\} gets you out\.$/);
    expect(hint("test_cart")).toMatch(/\{interact\} gets you off\.$/);
    expect(hint("test_horse")).toMatch(/\{interact\} gets you off\.$/);
  });
});
