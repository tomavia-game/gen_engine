import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseSpec, type Asset, type AssetManifest } from "@gen/spec";
import { allNeeds, resolveNeeds } from "./offline";
import { isBuildingName, isCaveSight, sameKindOfSight } from "./sights";

const root = new URL("../../../../", import.meta.url);
const library = JSON.parse(readFileSync(new URL("library/manifest.json", root), "utf8")) as AssetManifest;
const byId = new Map(library.assets.map((a) => [a.id, a]));
const smoke = "packages/pipeline/smoke-results/";
const games = new Map<string, ReturnType<typeof resolveNeeds>>();

function seen(file: string, id: string): Asset[] {
  if (!games.has(file)) {
    const stored = JSON.parse(readFileSync(new URL(file, root), "utf8"));
    games.set(file, resolveNeeds(library, allNeeds(parseSpec(stored.spec ?? stored.bundle.spec)).needs));
  }
  const { slot } = games.get(file)!.get(`landmark:${id}`)!;
  return [slot.asset, ...(slot.alts ?? []).slice(0, 4)].map((a) => byId.get(a)!);
}

const PLAIN_BUILDING = /\b(house|farmhouse|cottage|hut|cabin|shed|lodge|inn|tavern|shop|store|hall|library|office|mill|windmill|forge|smithy|workshop|barn|stable|barracks|chapel|tower|keep|depot|warehouse|pagoda)$/i;
const SPECIAL = /sheriff|hospital|clinic|doctor|nightclub|wizard|witch|candy/i;

describe("landmarks keep a picture of their own kind", () => {
  const buildings: [string, string, string][] = [
    ["Quillby Library", "docs/study/2026-12-14/bundles/drowned-archive.json", "quillby_library"],
    ["Pike's Boathouse", `${smoke}flesh-c/a_rainy_harbour_city_where_you_are_a_smuggler_wi.json`, "pikes_boathouse"],
    ["Bunkhouse", `${smoke}open-d/an_open_world_desert_border_town_where_you_are_a.json`, "bunkhouse"],
    ["Sleet's Post", `${smoke}reliability-a/a_small_ember_spirit_carries_fire_up_a_frozen_mo.json`, "sleets_post"],
  ];
  it.each(buildings)("%s is a plain building", (_name, file, id) => {
    for (const a of seen(file, id)) {
      expect(a.name).toMatch(PLAIN_BUILDING);
      expect(a.name).not.toMatch(SPECIAL);
    }
  });

  const ferry = `${smoke}feedback-l-m2-choice/a_short_top_down_story_game_i_am_a_ferry_pilot_w.json`;
  it.each([["Cass's Crate Pier", "casss_crate_pier"], ["The Ferry Slip", "the_ferry_slip"]])("%s stands at the water", (_name, id) => {
    for (const a of seen(ferry, id)) expect(a.name).toMatch(/\b(pier|jetty|wharf|dock|quay|landing)$/i);
  });

  it.each([["reliability-a", "season_doors"], ["reliability-c", "four_season_doors"]])("the season doors of %s are a gate", (run, id) => {
    for (const a of seen(`${smoke}${run}/a_boss_rush_against_the_four_seasons.json`, id)) expect(a.name).toMatch(/\b(door|gate)$/i);
  });

  it.each([
    ["Clacker's Den", "docs/study/2026-12-16/bundles/tide-knight.json", "clackers_den"],
    ["Mimic Nest Chamber", `${smoke}regional-check/a_dungeon_crawler_where_you_are_a_goblin_account.json`, "mimic_nest_chamber"],
  ])("%s is a cave mouth", (_name, file, id) => {
    for (const a of seen(file, id)) expect(a.name).toMatch(/cave mouth$/i);
  });

  it("Storm Steps is no sheriff's office for sharing a loose word", () => {
    for (const a of seen("docs/study/2026-12-16/bundles/oasis-keepers.json", "storm_steps")) expect(a.roles).toContain("sign");
  });

  it("an old Japanese house, forge and cellar are buildings of their own culture, not plaques", () => {
    for (const [id, kind] of [["elders_house", /house$/i], ["tomoes_forge", /forge$/i], ["dark_cellars", /cellar$/i]] as const) for (const a of seen("docs/study/2026-12-23/bundles/ronin-bridge.json", id)) {
      expect(a.biomes, id).toContain("temple");
      expect(a.roles, id).toContain("east_asian");
      expect(a.name, id).toMatch(kind);
      expect(a.roles, id).toContain("building");
    }
  });
});

describe("the table of sight kinds", () => {
  const art = (name: string): Asset => ({ ...library.assets.find((a) => a.kind === "prop")!, name });
  it("pairs buildings with plain buildings only", () => {
    expect(isBuildingName("library")).toBe(true);
    expect(isBuildingName("campfire")).toBe(false);
    expect(sameKindOfSight("house", "village", art("Guard Barracks"))).toBe(true);
    for (const name of ["Sheriff'S Office", "Wizard Tower", "Hospital Wing", "Clock Post", "Granite Cave Mouth"]) expect(sameKindOfSight("house", "village", art(name)), name).toBe(false);
  });
  it("gives a den a cave mouth only in a cave", () => {
    expect(isCaveSight("den", "cave")).toBe(true);
    expect(sameKindOfSight("den", "cave", art("Granite Cave Mouth"))).toBe(true);
    expect(sameKindOfSight("den", "forest", art("Granite Cave Mouth"))).toBe(false);
  });
});
