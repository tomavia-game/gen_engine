/**
 * A ride stage in a world where no ride stands anywhere gives its ride at its start (issue #169: the peaceful
 * sky-shepherd job of round B, whose only mount was the sky-goat tamed early on, which goes home when left; its
 * timed "Ride to ..." stages far from home were proved only on the rare seed where home lay on the way).
 *
 * The fixture shape is the job's, on the survival reference game (no starting ride, no traffic, a steed to tame):
 * its first story mission begins with "Ride to the Old Well".
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { parseSpec, type GameSpec } from "@gen/spec";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import { buildWorld } from "@gen/worldgen";
import { missionPlan } from "@gen/verify";
import { playMission, runOrder } from "@gen/verify/dynamic/open/playtest";
import { axesFromChoice, type AxisChoice } from "../../authoring/axes";
import { withAnimalPromise } from "../../stages/animals";
import { compile, type Authoring } from "../compile";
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

describe("a drive that names the game's own vehicle has it at hand (#338, the stored safari)", () => {
  const record = JSON.parse(readFileSync(path.resolve(__dirname, "../../../smoke-results/round-f/a_peaceful_open_world_on_an_african_savanna_with.json"), "utf8")) as { axes: { choice: AxisChoice }; sections: Authoring };
  const names = ["Lion", "Elephant", "Giraffe", "Bird", "White Rhino"];
  const safari = (animals: boolean, edit?: (s: Authoring) => void) => {
    const s = structuredClone(record.sections);
    edit?.(s);
    return compile({ ...s, seed: 1, axes: { ...axesFromChoice(record.axes.choice, {}), ...(animals ? { animals: names } : {}) }, ...(animals ? { brief: withAnimalPromise(s.brief as { checklist?: unknown[] }, names) } : {}) } as Authoring).spec;
  };
  const drives = (spec: GameSpec, id: string) => (spec.quests.find((q) => q.id === id)!.stages.find((st) => st.objective.type === "drive")!.begin ?? []).filter((a) => a.do === "give_vehicle");

  it("each mission whose line says Drive the Old Jeep brings it, and the opening one uses the jeep that stands there", () => {
    const spec = safari(true);
    for (const id of ["tall_necks_at_tall_grove", "owls_at_night_camp", "the_trackers_rope", "crowned_eagle"]) expect(drives(spec, id), id).toEqual([{ do: "give_vehicle", ref: "old_jeep", n: 1, at: "", text: "" }]);
    const bare = structuredClone(spec);
    const first = bare.quests.find((q) => q.id === "lions_at_lion_rock")!;
    for (const st of first.stages) delete st.begin;
    settled(bare);
    expect(drives(bare, "lions_at_lion_rock")).toEqual([]);
  });

  it("a vehicle that traffic carries, or that the line does not name, is not given", () => {
    const traffic = safari(false, (s) => {
      const list = (s.open!.sandbox as unknown as { vehicles: { name: string; traffic: number }[] }).vehicles;
      list.find((v) => v.name === "Old Jeep")!.traffic = 2;
    });
    expect(drives(traffic, "crowned_eagle")).toEqual([]);
    expect(drives(safari(false), "a2_supply_run")).toEqual([]);
  });

  it("a drive that names no vehicle has the jeep when no ride is parked in the district it begins in", () => {
    const stored = parseSpec(JSON.parse(readFileSync(path.resolve(__dirname, "../../../../../docs/study/2026-12-23/bundles/savanna-lens.json"), "utf8")).spec);
    const drive = stored.quests.find((q) => q.id === "owls_at_night_camp")!.stages[0]!;
    expect([drive.text, drive.objective.ref]).toEqual(["Drive to Night Camp in the Riverbend Marsh", ""]);
    const busy = structuredClone(stored);
    busy.regions.find((r) => r.id === "acacia_forest")!.district!.traffic = 2;
    settled(stored);
    settled(busy);
    expect(drives(stored, "owls_at_night_camp")).toEqual([{ do: "give_vehicle", ref: "old_jeep", n: 1, at: "", text: "" }]);
    expect(drives(busy, "owls_at_night_camp")).toEqual([]);
  });

  it("the bot passes the two jeep missions played on their own, with the named animals and without", () => {
    for (const animals of [true, false]) {
      const spec = safari(animals);
      const world = buildWorld(spec, 1);
      for (const id of ["the_trackers_rope", "crowned_eagle"]) {
        const start = runOrder(missionPlan(spec)).find((m) => m.quest === id)!;
        expect(playMission(spec, world, 1, start).run.outcome, `${id} animals ${animals}`).toBe("done");
      }
    }
  }, 120_000);
});
