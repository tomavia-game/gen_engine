import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { missionPlan } from "@gen/verify";
import { openPlaytests } from "@gen/verify/dynamic/open/playtest";
import { buildWorld } from "@gen/worldgen";
import { compile } from "../compile";

it("a note an earlier mission had the player collect is in the pocket of the mission that delivers it (Engine Nine, Pier Six Hideout)", () => {
  const g = JSON.parse(readFileSync(new URL("../../../smoke-results/round-f/an_open_world_city_where_i_am_a_firefighter_driv.json", import.meta.url), "utf8"));
  const { spec } = compile({ seed: g.spec.meta.seed, axes: g.axes, ...g.sections });
  const full = missionPlan(spec);
  const holds = (quest: string) => full.missions.find((m) => m.quest === quest)!.injection.items?.burnt_note;
  expect(holds("pier_six_hideout")).toBe(1);
  expect(holds("van_chase")).toBeUndefined();
  const plan = { ...full, missions: full.missions.filter((m) => ["pier_six_hideout", "drums_on_the_piers"].includes(m.quest)) };
  const { runs } = openPlaytests(spec, (seed) => buildWorld(spec, seed), { seeds: [9153], plan, extras: false, chain: false });
  expect(runs.map((r) => [r.quest, r.outcome])).toEqual([["drums_on_the_piers", "done"], ["pier_six_hideout", "done"]]);
}, 120_000);
