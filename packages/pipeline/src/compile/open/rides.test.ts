/**
 * A ride stage in a world where no ride stands anywhere gives its ride at its start (issue #169: the peaceful
 * sky-shepherd job of round B, whose only mount was the sky-goat tamed early on, which goes home when left; its
 * timed "Ride to ..." stages far from home were proved only on the rare seed where home lay on the way).
 *
 * The fixture shape is the job's, on the survival reference game (no starting ride, no traffic, a steed to tame):
 * its first story mission begins with "Ride to the Old Well".
 */
import { describe, expect, it } from "vitest";
import { parseSpec, type GameSpec } from "@gen/spec";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import { buildWorld } from "@gen/worldgen";
import { missionPlan } from "@gen/verify";
import { playMission, runOrder } from "@gen/verify/dynamic/open/playtest";
import { compile } from "../compile";
import { decompile } from "../decompile";
import { settleRides, worldParksARide } from "./rides";

const RIDE = { objective: { type: "drive", ref: "mount", to: "old_well", n: 1 }, text: "Ride to the Old Well", then: [] };

/** The survival game with a ride at the start of its first story mission: nothing in the world to ride. */
function rideVale(): GameSpec {
  const raw = structuredClone(OPEN_FIXTURES.open_sundered_vale!) as GameSpec;
  raw.quests.find((q) => q.id === "q1_first_light")!.stages.unshift(structuredClone(RIDE) as never);
  return parseSpec(raw);
}

const q1 = (s: GameSpec) => s.quests.find((q) => q.id === "q1_first_light")!;
const settled = (s: GameSpec) => {
  const fixes: string[] = [];
  settleRides(s, (m) => fixes.push(m));
  return fixes;
};

describe("a ride stage where no ride stands gives its ride (issue #169)", () => {
  it("the stage gives the game's mount beside the player at its start", () => {
    const s = rideVale();
    expect(worldParksARide(s)).toBe(false);
    const fixes = settled(s);
    expect(q1(s).stages[0]!.begin).toEqual([{ do: "give_vehicle", ref: "pony", n: 1, at: "", text: "" }]);
    expect(fixes.join(" ")).toMatch(/q1_first_light stage 1: no ride stands anywhere .* gives pony/);
  });

  it("compile settles it on a new game", () => {
    const d = decompile(rideVale());
    const { spec } = compile({ seed: 7, axes: d.axes, brief: d.brief, skeleton: d.skeleton, narrative: d.narrative, encounters: d.encounters, tables: d.tables, open: d.open });
    const st = (spec as unknown as GameSpec).quests.find((q) => q.id === "q1_first_light")!.stages.find((x) => x.objective.type === "drive")!;
    expect(st.begin).toContainEqual(expect.objectContaining({ do: "give_vehicle", ref: "pony" }));
  });

  it("a world with a starting ride or parked rides is left as written", () => {
    const city = parseSpec(structuredClone(OPEN_FIXTURES.open_saltmarrow!));
    expect(worldParksARide(city)).toBe(true);
    const before = JSON.stringify(city);
    expect(settled(city)).toEqual([]);
    expect(JSON.stringify(city)).toBe(before);
    // No starting ride, but its streets park cars: still left alone.
    city.open!.startVehicle = "";
    expect(worldParksARide(city)).toBe(true);
    expect(settled(city)).toEqual([]);
  });

  it("a ride right after taming a steed in the same mission needs no other ride", () => {
    const raw = structuredClone(OPEN_FIXTURES.open_sundered_vale!) as GameSpec;
    raw.quests.find((q) => q.id === "q1_first_light")!.stages.unshift(
      { objective: { type: "tame", ref: "wild_pony", to: "", n: 1 }, text: "Tame the Wild Pony", then: [] } as never,
      structuredClone(RIDE) as never,
    );
    const s = parseSpec(raw);
    expect(settled(s)).toEqual([]);
    expect(q1(s).stages[1]!.begin ?? []).toEqual([]);
  });

  it("the bot finishes the mission once the stage gives the ride, and cannot without it", () => {
    const s = rideVale();
    settled(s);
    const fixed = parseSpec(s);
    // Where the mission is taken: the same in both games (the static plan of the old one has no way to finish it).
    const start = runOrder(missionPlan(fixed)).find((m) => m.quest === "q1_first_light")!;
    expect(start).toBeTruthy();
    const play = (g: GameSpec) => playMission(g, buildWorld(g, 3), 3, start).run;
    const old = play(rideVale());
    expect(old.outcome).not.toBe("done");
    expect(old.stuck?.objective ?? "").toMatch(/q1_first_light stage 1/);
    const now = play(fixed);
    expect(now.outcome).toBe("done");
  }, 120_000);
});
