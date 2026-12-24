import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseSpec, type GameSpec } from "@gen/spec";
import { compile } from "../compile";
import { settleDistrictClears } from "./clears";

const stored = (file: string) => JSON.parse(readFileSync(new URL(`../../../smoke-results/${file}.json`, import.meta.url), "utf8"));
const stage = (spec: GameSpec, quest: string, text: string) => spec.quests.find((q) => q.id === quest)!.stages.find((s) => s.text === text)!;

describe("a line that names the foes it sends asks for those foes, not for an empty district", () => {
  it("Engine Nine: Clear the Flare Tossers at Gull Docks", () => {
    const g = stored("round-f/an_open_world_city_where_i_am_a_firefighter_driv");
    const { spec, repairs } = compile({ seed: g.spec.meta.seed, axes: g.axes, ...g.sections });
    expect(stage(spec, "drums_on_the_piers", "Clear the Flare Tossers at Gull Docks").objective).toMatchObject({ type: "defeat", ref: "flare_tosser", n: 3 });
    expect(repairs.some((r) => r.includes("not to empty gull_docks"))).toBe(true);
  });

  it("leaves a line alone that names no foe, two foes, or foes nothing sends", () => {
    const spec = parseSpec(stored("round-f/an_open_world_city_where_i_am_a_firefighter_driv").spec);
    const s = stage(spec, "drums_on_the_piers", "Clear the Flare Tossers at Gull Docks");
    const same = (change: () => void) => {
      change();
      settleDistrictClears(spec, () => {});
      expect(s.objective.type).toBe("clear");
    };
    same(() => { s.text = "Clear Gull Docks"; });
    same(() => { s.text = "Clear the Flare Tossers and Ember Imps at Gull Docks"; });
    same(() => { s.text = "Clear the Flare Tossers at Gull Docks"; s.begin = []; });
  });
});
