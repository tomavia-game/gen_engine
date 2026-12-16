import { describe, expect, it } from "vitest";
import { rideWords } from "./compile";

/** #90: a drive stage the model left without a line said "Drive to" on a ridden goat. */
describe("the default drive line takes the game's own word", () => {
  const quests = () => [{ stages: [{ text: "Drive to the Long Rope Bridge", objective: { type: "drive" } }, { text: "Drive the point home", objective: { type: "talk" } }] }];
  const veh = (kind: string) => ({ id: "v", kind });

  it("a game of mounts rides", () => {
    const q = quests();
    rideWords(q, { vehicles: [veh("mount")] } as never);
    expect(q[0]!.stages[0]!.text).toBe("Ride to the Long Rope Bridge");
    expect(q[0]!.stages[1]!.text).toBe("Drive the point home");
  });

  it("a game of boats sails", () => {
    const q = quests();
    rideWords(q, { vehicles: [veh("boat")] } as never);
    expect(q[0]!.stages[0]!.text).toBe("Sail to the Long Rope Bridge");
  });

  it("a city of cars is unchanged", () => {
    const q = quests();
    rideWords(q, { vehicles: [veh("car"), veh("heavy")] } as never);
    expect(q).toEqual(quests());
  });
});
