/**
 * Open-world mutation suite: break the open fixtures in targeted ways and assert the
 * right code fires at the path the repair stage edits, with a message that says what
 * to change. Runs with the open vocabulary enabled (see testkit.ts).
 */
import { describe, expect, it } from "vitest";
import { Region, Tile, type GameSpec, type Issue } from "@gen/spec";
import { CODES } from "../codes";
import { staticCheck } from "../static";
import { describeIssues, findIssue, fixture, type Want } from "../testkit";
import { openFixture, type OpenFixtureName } from "./testkit";
import { missionPlan } from "./plan";
import { finaleSeal } from "./finale";
import { buildModel } from "../solver/model";
import { search } from "../solver/search";
import { storyCases } from "./story.cases";
import { buildWorld } from "@gen/worldgen";
import { checkWorldCounts } from "../dynamic/world";

interface Case {
  name: string;
  fixture: OpenFixtureName | "top_lanternfox";
  mutate(s: GameSpec): void;
  want: (Want & { message?: RegExp })[];
  after?(spec: GameSpec, issues: Issue[]): void;
}

const S: OpenFixtureName = "open_saltmarrow";
const V: OpenFixtureName = "open_sundered_vale";
const quest = (s: GameSpec, id: string) => s.quests.find((q) => q.id === id)!;
const region = (s: GameSpec, id: string) => s.regions.find((r) => r.id === id)!;
const recipe = (s: GameSpec, id: string) => s.recipes!.find((r) => r.id === id)!;

const cases: Case[] = [
  /* ------------------------------------------------- X1 exploration (open/explore.ts) */
  {
    name: "exploration: a collectible that is not an item", fixture: S,
    mutate: (s) => { s.open!.explore = { interiors: 1, roofs: 0, secrets: 1, collectible: "no_such_item", loot: [] }; },
    want: [{ code: "open.explore_ref", path: "open.explore.collectible" }],
  },
  {
    name: "exploration: roofs nobody can climb", fixture: S,
    mutate: (s) => { s.open!.explore = { interiors: 0, roofs: 2, secrets: 1, collectible: "", loot: [] }; s.player.abilities = s.player.abilities.filter((a) => a !== "climb"); },
    want: [{ code: "open.explore_climb", path: "open.explore.roofs", severity: "warn" }],
  },
  {
    name: "exploration: a discover stage with nothing hidden", fixture: S,
    mutate: (s) => { delete s.open!.explore; quest(s, "m1_wheels").stages[0]!.objective = { type: "discover", ref: "secret", n: 2, to: "" } as never; },
    want: [{ code: "open.explore_discover", path: "quests[0].stages[0].objective.ref" }],
  },
  {
    name: "exploration: a discover stage counts places in districts still shut", fixture: S,
    mutate: (s) => { quest(s, "m1_wheels").stages.push({ ...quest(s, "m1_wheels").stages[0]!, text: "Find 2 new places", objective: { type: "discover", ref: "", n: 2, to: "" } as never, begin: [] }); },
    want: [{ code: "open.discover_shut", severity: "warn", message: /only 0 can still be new/ }],
  },
  {
    // Issue #76: "Talk to Rook at the Long Rope Bridge" while he stands at the Petal Shrine.
    name: "text: a stage line names a place the stage does not send the player to", fixture: S,
    mutate: (s) => { quest(s, "m4_witness").stages[0]!.text = "Meet Ines at Gull Hall"; },
    want: [{ code: "text.stray_place", path: "quests[6].stages[0].text", severity: "warn", message: /Gull Hall/ }],
  },
  {
    // Issue #81: the Cannery Key in a strongbox open two missions before the mission that hands it out.
    name: "keys: a chest holds the key a story mission hands out", fixture: V,
    mutate: (s) => {
      s.quests.find((q) => q.id === "q5_sunkey")!.rewards.push({ do: "give_item", ref: "sunkey", n: 1, at: "", text: "" });
      s.objects.push({ ...structuredClone(s.objects[0] ?? {}), id: "old_strongbox", type: "chest", name: "Old Strongbox", region: "greenhollow", at: "", item: "sunkey", flag: "", text: "", hidden: false, look: { tags: "iron box" } } as never);
      delete (s.objects[s.objects.length - 1] as { gate?: unknown }).gate;
    },
    want: [{ code: "open.key_early", message: /mission q5_sunkey hands out/ }],
  },
  {
    // Issue #80: a companion the story meets in act 2 joins after the first mission.
    name: "cast: a companion who joins before the story meets them", fixture: S,
    mutate: (s) => { s.open!.life!.companions[1]!.after = "m1_wheels"; },
    want: [{ code: "open.companion_early", path: "open.life.companions[1].after", message: /m4_witness/ }],
  },
  {
    // Issue #80: the Moreno Crew's members were Krall gunmen.
    name: "cast: two factions share an enemy kind", fixture: S,
    mutate: (s) => { s.factions!.find((f) => f.id === "nightjar")!.members.push("gull_hook"); },
    want: [{ code: "open.faction_shared_member", path: "factions[2].members[4]" }],
  },
  {
    name: "cast: a story stage asks the player to beat the law's own officers (#332)", fixture: S,
    mutate: (s) => { quest(s, "m1_wheels").stages[0]!.objective = { type: "defeat", ref: "watch_heavy", to: "", n: 2 }; },
    want: [{ code: "open.law_foe", path: "quests[0].stages[0]", message: /watch_heavy, a member of the law \(harbor_watch\)/ }],
  },
  {
    // Issue #212: the courier city's Coil Yards had waves, so every building in it (the hide from the law
    // included) started five waves of its enemies, the law's officers among them.
    name: "districts: a district with waves", fixture: S,
    mutate: (s) => {
      const r = s.regions.find((x) => x.id === "glass_mile")!;
      r.waves = { count: 5, seconds: 30 };
      r.beats.push({ beat: "waves", ref: "" });
    },
    want: [{ code: "open.district_waves", path: /^regions\[\d+\]\.waves$/ }],
  },
  {
    // Issue #290: the only way into a district waited on a late mission, and an earlier mission teleported the
    // player in: the static search counted the district as entered, the built bridge stayed shut.
    name: "districts: a teleport into a district sealed until a later mission", fixture: S,
    mutate: (s) => {
      s.regions.find((r) => r.id === "old_quarter")!.connections.find((c) => c.to === "palm_heights")!.gate = { kind: "quest", ref: "m5_relays", n: 1 };
      quest(s, "m2_hot_cargo").stages[0]!.begin = [{ do: "teleport", ref: "palm_heights", at: "palm_gazebo" } as GameSpec["quests"][number]["rewards"][number]];
    },
    want: [{ code: "open.teleport_into_seal", path: "quests[1].stages[0].begin[0]", message: /locked in palm_heights/ }],
  },
  {
    // Issue #77: "Finish 2 deliveries" with no job named ran taxi fares.
    name: "city: a job stage that names no job", fixture: S,
    mutate: (s) => { quest(s, "m2b_loft").stages[0]!.objective.ref = ""; },
    want: [{ code: "city.job_unnamed", path: "quests[2].stages[0].objective.ref" }],
  },
  /* ------------------------------------------------- text the final missions keep (promises.ts) */
  {
    name: "a mission that says to stay unseen with nothing failing when seen", fixture: S,
    mutate: (s) => { quest(s, "m3c_file").stages[1]!.fail = []; },
    want: [{ code: "text.condition_unkept", severity: "warn", message: /nothing fails when the player is seen/ }],
  },
  {
    name: "a mission text that names a tool its stages no longer ask for, and a tool made twice", fixture: V,
    mutate: (s) => { quest(s, "q1_first_light").stages[4]!.objective.ref = "stone_pick"; },
    want: [
      { code: "text.stray_item", path: "quests[0].stages[4].text", severity: "warn", message: /the stage does not ask for/ },
      { code: "open.craft_repeated", severity: "warn", message: /make Stone Pick again/ },
    ],
  },
  /* ------------------------------------------------------------ settings */
  {
    name: "districts without open settings", fixture: V,
    mutate: (s) => { delete s.open; },
    want: [{ code: "open.settings_missing", path: "regions[0].layout" }, { code: "open.outside_open", path: "blocks" }],
  },
  {
    name: "open settings without districts", fixture: S,
    mutate: (s) => { for (const r of s.regions) if (r.layout === "top_open") { r.layout = "top_town"; delete r.district; } },
    want: [{ code: "open.settings_missing", path: "regions" }],
  },
  {
    name: "open-world data in a regular game", fixture: "top_lanternfox",
    mutate: (s) => {
      s.quests[0]!.stages[0]!.objective.type = "gather";
      s.regions[0]!.connections.push({ to: s.regions[1]!.id, gate: { kind: "tool", ref: "pick", n: 1 } });
    },
    want: [
      { code: "open.outside_open", path: "quests[0].stages[0].objective.type", message: /only works in an open world/ },
      { code: "open.outside_open", path: /^regions\[0\]\.connections\[\d+\]\.gate\.kind$/ },
    ],
  },
  {
    name: "start outside the districts", fixture: S,
    mutate: (s) => { s.start = "nightjar_tower"; },
    want: [{ code: "open.start_not_district", path: "start", message: /old_quarter/ }],
  },
  {
    name: "district without settings", fixture: S,
    mutate: (s) => { delete region(s, "palm_heights").district; },
    want: [{ code: "open.district_missing", path: "regions[3].district", message: /style/ }],
  },
  {
    name: "district settings on a dungeon", fixture: S,
    mutate: (s) => { region(s, "nightjar_tower").district = { style: "downtown", density: 3, traffic: 0, peds: 0, water: "none", safe: false, turf: "" }; },
    want: [{ code: "open.district_not_open", severity: "warn", path: "regions[5].district" }],
  },
  {
    name: "home inside a dungeon", fixture: S,
    mutate: (s) => { s.open!.home = "queen_office"; },
    want: [{ code: "open.home", path: "open.home", message: /not a district/ }],
  },
  {
    name: "home that is not a home", fixture: V,
    mutate: (s) => { s.open!.home = "old_well"; },
    want: [{ code: "open.home", severity: "warn", path: "regions[0].landmarks[1].poi", message: /"home"/ }],
  },
  {
    name: "a vault reachable only from another special region", fixture: V,
    mutate: (s) => {
      s.regions.push(Region.parse({ id: "deep_vault", name: "Deep Vault", biome: "volcano", layout: "top_dungeon", palette: "lava_core", difficulty: 8, beats: [{ beat: "treasure" }], connections: [{ to: "ember_spire" }] }));
      region(s, "ember_spire").connections.push({ to: "deep_vault" });
    },
    want: [{ code: "open.special_unanchored", severity: "warn", path: "regions[6].connections" }],
  },

  /* ---------------------------------------------------------------- seals */
  {
    name: "an items gate between districts", fixture: V,
    mutate: (s) => { region(s, "stonebarrow").connections[1]!.gate = { kind: "items", ref: "stone", n: 5 }; },
    want: [{ code: "open.seal_kind", path: "regions[2].connections[1].gate.kind", message: /cannot be built/ }],
  },
  {
    name: "a vehicle seal for cars", fixture: S,
    mutate: (s) => { region(s, "old_quarter").connections[2]!.gate = { kind: "vehicle", ref: "car", n: 1 }; },
    want: [{ code: "open.seal_kind", path: "regions[0].connections[2].gate.ref", message: /boat or hover/ }],
  },
  {
    name: "a boat crossing over open sky", fixture: S,
    mutate: (s) => {
      s.open!.layout = "islands";
      region(s, "palm_heights").biome = "sky_islands";
      region(s, "old_quarter").connections[2]!.gate = { kind: "vehicle", ref: "boat", n: 1 };
    },
    want: [{ code: "open.sky_boat", path: "regions[0].connections[2].gate.ref", message: /open sky/ }],
  },
  {
    name: "a back door into a sealed district", fixture: V,
    mutate: (s) => { region(s, "greenhollow").connections.push({ to: "deepdelve" }); },
    want: [{ code: "open.seal_leak", path: "regions[0].connections[2]", message: /deepdelve is sealed/ }],
  },
  {
    name: "a district sealed from two sides", fixture: V,
    mutate: (s) => { region(s, "ashfields").connections.push({ to: "deepdelve", gate: { kind: "tool", ref: "pick", n: 2 } }); },
    want: [{ code: "open.seal_multiple", path: "regions[4].connections[2].gate", message: /exactly one crossing/ }],
  },

  /* ------------------------------------------------------------- missions */
  {
    name: "a mission with no giver or place", fixture: S,
    mutate: (s) => { quest(s, "a_harbor_sprint").mission!.at = ""; },
    want: [{ code: "open.mission_place", severity: "warn", path: "quests[10].mission.giver" }],
  },
  {
    name: "missions that require each other", fixture: S,
    mutate: (s) => { quest(s, "m1_wheels").mission!.requires.push({ kind: "quest", ref: "m6_finale", n: 1 }); },
    want: [{ code: "open.mission_cycle", path: /^quests\[\d\]\.mission\.requires\[\d\]$/, message: /loop/ }],
  },
  // Study round A: a win the finale does not bring about (sky-shepherd: unwinnable; ringside: won in 130 s without a mission).
  {
    name: "win: a boss the finale does not fight", fixture: V,
    mutate: (s) => { const q = s.quests.find((x) => x.mission?.kind === "finale")!; q.stages = q.stages.filter((st) => st.objective.type !== "defeat"); },
    want: [{ code: "open.win_not_finale", path: "win", message: /not the last stage of the finale/ }],
  },
  {
    name: "win: a flag set outside the finale", fixture: S,
    mutate: (s) => { s.win = { ...s.win, kind: "flag", ref: "valve_on" }; quest(s, "m1_wheels").rewards.push({ do: "set_flag", ref: "valve_on", n: 0, at: "", text: "" }); },
    want: [{ code: "open.win_not_finale", path: "win", message: /set outside the finale/ }],
  },
  {
    name: "win: another quest than the finale", fixture: S,
    mutate: (s) => { s.win = { ...s.win, kind: "quest", ref: "m1_wheels" }; },
    want: [{ code: "open.win_not_finale", path: "win" }],
  },
  // Study round A, ringside-couriers-03: the last place open from the start, a key that opens nothing.
  {
    name: "the finale's region with its gate gone (city: the flag a story mission sets)", fixture: S,
    mutate: (s) => { for (const r of s.regions) for (const c of r.connections) if (c.to === "nightjar_tower") delete c.gate; },
    want: [{ code: "open.finale_open", path: /^regions\[\d+\]\.connections\[\d+\]$/, message: /Gate that connection|open from the start/ }],
  },
  {
    name: "the finale's region with its gate gone (survival: the idle key is the gate, so no second report)", fixture: V,
    mutate: (s) => { for (const r of s.regions) for (const c of r.connections) if (c.to === "ember_spire") delete c.gate; },
    want: [{ code: "open.finale_open", path: /^regions\[\d+\]\.connections\[\d+\]$/ }],
    after: (_spec, issues) => { expect(issues.some((i) => i.code === "open.key_opens_nothing")).toBe(false); },
  },
  // Code review 4, finding 5: the ways in are read as the world generator reads them.
  {
    name: "the finale's region joined only from its own side: its door is built ungated in that district", fixture: S,
    mutate: (s) => { const gm = region(s, "glass_mile"); gm.connections = gm.connections.filter((c) => c.to !== "nightjar_tower"); },
    want: [{ code: "open.finale_open", path: "regions[2].connections", message: /its door stands in .*Glass Mile|Add \{ to: "nightjar_tower"/ }],
    after: (spec) => {
      const seal = finaleSeal(spec)!;
      expect(seal.ways).toEqual([{ from: 2, conn: -1 }]);
      expect(seal.gate).toMatchObject({ kind: "flag", ref: "tower_open" });
    },
  },
  {
    name: "the finale's region pointed at from two districts, the first (where its door is built) ungated", fixture: S,
    mutate: (s) => { region(s, "harbor_row").connections.push({ to: "nightjar_tower" }); },
    want: [{ code: "open.finale_open", path: /^regions\[1\]\.connections\[\d+\]$/, message: /Harbor Row/ }],
    after: (spec) => {
      const seal = finaleSeal(spec)!;
      expect(seal.ways).toEqual([{ from: 1, conn: region(spec, "harbor_row").connections.findIndex((c) => c.to === "nightjar_tower") }]);
      // The gate the author wrote on the way the world does not build.
      expect(seal).toMatchObject({ by: "written", gate: { kind: "flag", ref: "tower_open" } });
    },
  },
  // Code review 4, finding 11a: a win by every main quest ignores a finale that is not main.
  {
    name: "win: every main quest, and the finale is not one", fixture: S,
    mutate: (s) => { s.win = { ...s.win, kind: "quest", ref: "" }; quest(s, "m6_finale").main = false; },
    want: [{ code: "open.win_not_finale", path: "win", message: /not a main quest/ }],
  },
  {
    name: "a key no gate names", fixture: S,
    mutate: (s) => { s.items.push({ ...s.items[0]!, id: "spare_keycard", name: "Spare Keycard", kind: "key" }); },
    want: [{ code: "open.key_opens_nothing", path: /^items\[\d+\]$/ }],
  },
  {
    name: "two finales", fixture: S,
    mutate: (s) => { quest(s, "m5_relays").mission!.kind = "finale"; },
    want: [{ code: "open.finale", path: /^quests\[[79]\]\.mission\.kind$/ }],
  },
  {
    name: "a mission waiting on a flag nothing sets", fixture: S,
    mutate: (s) => { quest(s, "m4_witness").mission!.requires.push({ kind: "flag", ref: "gulls_trust", n: 1 }); },
    want: [{ code: "open.mission_locked", path: "quests[6].mission.requires", message: /gulls_trust/ }],
  },
  {
    name: "a giver who waits behind the door their own mission opens", fixture: S,
    mutate: (s) => {
      const marrow = s.npcs.find((n) => n.id === "captain_marrow")!;
      marrow.region = "nightjar_tower";
      marrow.at = "queen_office";
    },
    want: [
      { code: "open.giver_unreachable", path: "quests[7].mission.giver", message: /captain_marrow.*nightjar_tower.*tower_open/ },
    ],
  },
  {
    name: "a chase whose target never spawns", fixture: S,
    mutate: (s) => { quest(s, "m3_runner").stages[0]!.begin = []; },
    want: [{ code: "open.stage_invalid", path: "quests[3].stages[0].begin", message: /spawn_vehicle/ }],
  },
  {
    name: "gathering something no block drops", fixture: V,
    mutate: (s) => { quest(s, "q1_first_light").stages[0]!.objective.ref = "plank"; },
    want: [{ code: "open.stage_invalid", path: "quests[0].stages[0].objective.ref", message: /no natural block drops it/ }],
  },
  {
    name: "a timer on a crafting stage", fixture: V,
    mutate: (s) => { quest(s, "q1_first_light").stages[1]!.timer = 2; },
    want: [{ code: "open.timer_not_route", severity: "warn", path: "quests[0].stages[1].timer" }],
  },
  {
    name: "time_out with no timer", fixture: S,
    mutate: (s) => { quest(s, "a_courier_rounds").stages[0]!.timer = 0; },
    want: [{ code: "open.fail_invalid", path: "quests[11].stages[0].fail[0].kind", message: /no timer/ }],
  },
  {
    name: "npc_dies on someone who is not the escort", fixture: S,
    mutate: (s) => { quest(s, "m4_witness").stages[1]!.fail = [{ kind: "npc_dies", ref: "benny_quill", n: 0 }]; },
    want: [{ code: "open.fail_invalid", path: "quests[6].stages[1].fail[0].ref", message: /ines_larkspur/ }],
  },

  /* ------------------------------------------------------------- survival */
  {
    name: "no recipe makes planks any more", fixture: V,
    mutate: (s) => { s.recipes!.splice(s.recipes!.findIndex((r) => r.id === "r_planks"), 1); },
    want: [
      { code: "open.recipe_input", path: "recipes[0].inputs[0].item", message: /nothing gives plank/ },
      { code: "open.stage_invalid", path: "quests[0].stages[1].objective.ref" },
    ],
  },
  {
    name: "the coal seam is gone", fixture: V,
    mutate: (s) => { s.blocks!.splice(s.blocks!.findIndex((b) => b.id === "coal_rock"), 1); },
    want: [{ code: "open.recipe_input", path: "recipes[11].inputs[1].item", message: /coal/ }],
  },
  {
    name: "smelting at a tree", fixture: V,
    mutate: (s) => { recipe(s, "r_ingot").station = "oak_tree"; },
    want: [{ code: "open.station_invalid", path: "recipes[11].station", message: /not a station/ }],
  },
  {
    name: "a seal that needs a tool tier nobody can make", fixture: V,
    mutate: (s) => { region(s, "stonebarrow").connections[2]!.gate = { kind: "tool", ref: "pick", n: 4 }; },
    want: [
      { code: "open.tool_uncraftable", path: "regions[2].connections[2].gate.n", message: /no tool item is a pick of tier 4/ },
      { code: "progress.region_unreachable", path: "regions[4]", message: /pick of tier 4/ },
    ],
  },
  {
    name: "a stone pick that needs iron", fixture: V,
    mutate: (s) => {
      recipe(s, "r_stone_pick").inputs = [{ item: "iron_ingot", n: 2 }];
      s.enemies.find((e) => e.id === "delve_crawler")!.drops = [];
    },
    want: [{ code: "open.tool_uncraftable", path: "regions[2].connections[1].gate.n", message: /iron_rock, which itself needs a pick of tier 2/ }],
  },
  {
    // Issue #216 (Last Ferry Out): the first wooden pick is made at a furnace of stone that only a pick mines, and
    // the stone a later side mission hands out does not count at the first mission.
    name: "the first pick is made at a furnace of the stone it mines", fixture: V,
    mutate: (s) => {
      recipe(s, "r_wood_pick").station = "furnace";
      quest(s, "s_lanterns").rewards.push({ do: "give_item", ref: "stone", n: 8, at: "", text: "" });
    },
    want: [{ code: "open.source_loop", path: "quests[0].stages[4].objective", message: /Stage 5 of q1_first_light needs wood_pick.*r_wood_pick needs furnace_item, and each of those needs wood_pick first.*Hand over \d+ (furnace_item|stone) when the stage begins/ }],
  },
  {
    name: "a vehicle the story asks to buy is lent before it is bought", fixture: S,
    mutate: (s) => {
      const it = s.items.find((i) => i.kind === "vehicle" && i.ref === "street_racer")!;
      quest(s, "m4_witness").stages.push({ text: `Buy the ${it.name}`, objective: { type: "collect", ref: it.id, to: "", n: 1 }, then: [] });
    },
    want: [{ code: "open.vehicle_given_before_sale", severity: "warn", path: /quests\[\d+\]\.stages\[0\]\.begin\[0\]/, message: /hands over street_racer/ }],
  },
  {
    // Issue #196 (Last Light Ice): the tier 2 pick is made of wood alone, so the tier 1 rung (stone, coal) is skipped
    // and the seal it keys is open from the first minute.
    name: "a stone pick made of planks", fixture: V,
    mutate: (s) => { recipe(s, "r_stone_pick").inputs = [{ item: "plank", n: 3 }]; },
    want: [{ code: "open.tool_tier_skipped", severity: "warn", path: /^items\[\d+\]\.n$/, message: /pick stone_pick counts for tier 2, but it can be made without anything a tier 1 pick mines \(stone_rock, coal_rock\)/ }],
  },
  {
    // Round D, Last Ferry Out: the first wood comes only from a crate, and every tree needs the axe made of it.
    name: "the first material comes only from a box, and every lasting source needs it first", fixture: V,
    mutate: (s) => {
      const wood = quest(s, "q1_first_light").stages.find((st) => st.objective.type === "gather")!.objective.ref;
      for (const b of s.blocks!) if (b.drops.some((d) => d.item === wood)) { b.tool = "axe"; b.tier = 1; }
      s.objects.push({ ...s.objects[0]!, id: "wood_crate", type: "breakable", item: wood, flag: "", gate: undefined } as never);
    },
    want: [{ code: "open.source_runs_dry", path: /^quests\[\d+\]\.stages\[\d+\]\.objective$/, message: /only from sources that run out/ }],
  },
  {
    // Issue #279 (Last Ferry Out): "Gather Scrap from Scrap Heaps", every pick made of Scrap, and the only Scrap
    // outside the heaps in a breakable box. The box closes the chain as sets, so open.source_loop stays quiet.
    name: "a stage gathers from rock no pick reaches without the rock's own stone", fixture: V,
    mutate: (s) => {
      recipe(s, "r_wood_pick").inputs = [{ item: "stone", n: 2 }];
      s.objects.push({ id: "stone_box", type: "breakable", name: "Stone Box", look: { tags: "a crate of loose stones" }, region: "greenhollow", at: "", item: "stone" } as GameSpec["objects"][number]);
    },
    want: [{ code: "open.stage_unmineable", severity: "warn", path: "quests[3].stages[0].objective", message: /gathers stone from stone_rock, which need a pick of tier 1/ }],
  },
  {
    name: "a mission says race and has no race stage", fixture: S,
    mutate: (s) => { quest(s, "m1_wheels").stages[0]!.text = "Race to the garage"; },
    want: [{ code: "open.race_not_raced", path: /quests\[\d+\]\.stages\[0\]\.text/, message: /tells the player to race/ }],
  },
  {
    name: "iron too scarce", fixture: V,
    mutate: (s) => { s.blocks!.find((b) => b.id === "iron_rock")!.abundance = 1; },
    want: [{ code: "open.supply_short", severity: "warn", path: "blocks[6].abundance", message: /iron_ore/ }],
  },

  /* ------------------------------------------------- plan and real sources */
  {
    name: "the tower's flag carried only by a relay box (breakables never set their flag)", fixture: S,
    mutate: (s) => {
      quest(s, "m5_relays").rewards = quest(s, "m5_relays").rewards.filter((a) => a.ref !== "tower_open");
      s.objects.find((o) => o.id === "relay_box_a")!.flag = "tower_open";
    },
    want: [{ code: "open.plan_unsourced", message: /flag tower_open/ }],
  },

  /* ---------------------------------------------------- arsenal (open/arsenal.ts) */
  {
    name: "the pistol loads one ammo item while the armory sells another", fixture: S,
    mutate: (s) => {
      s.items.push({ id: "darts", name: "Darts", kind: "ammo", look: { tags: "darts" }, desc: "", ref: "pistol", n: 2 });
      s.weapons.find((w) => w.id === "pistol")!.ammo = "darts";
    },
    want: [
      { code: "open.ammo_split", message: /Pistol Rounds \(pistol_ammo\) is ammo for Pistol, but Pistol loads Darts/ },
      { code: "open.ammo_unsourced", path: /^weapons\[\d+\]\.ammo$/, message: /nothing gives its ammo darts/ },
    ],
  },

  /* ---------------------------------------------------- economy and wanted */
  {
    name: "the crate is sold for more than the story pays", fixture: S,
    mutate: (s) => {
      quest(s, "m2_hot_cargo").stages[0]!.begin = [];
      s.npcs.find((n) => n.id === "dix_halloran")!.shop.push({ item: "gull_crate", price: 500 });
    },
    want: [{ code: "open.unaffordable", path: "npcs[1].shop[8].price", message: /pays 160/ }],
  },
  {
    name: "the law sends nobody at one star", fixture: S,
    mutate: (s) => { s.factions![0]!.ranks.shift(); },
    want: [{ code: "open.wanted_ranks", path: "factions[0].ranks", message: /1 star/ }],
  },
  {
    name: "a gang as the law", fixture: S,
    mutate: (s) => { s.open!.wanted.faction = "brass_gulls"; },
    want: [
      { code: "open.wanted_ranks", path: "open.wanted.faction" },
      { code: "open.stage_invalid", path: "quests[1].stages[1].objective", message: /no wanted system/ },
    ],
  },

  /* ------------------------------------------------- promised openings (#22) */
  {
    name: "a mission says a district opens but no gate seals it", fixture: S,
    mutate: (s) => {
      delete region(s, "harbor_row").connections.find((c) => c.to === "cinder_yards")!.gate;
      quest(s, "m4_witness").desc = "Walk Ines to Gull Hall in Harbor Row. She is safe, and the gate to the Cinder Yards opens.";
    },
    want: [{ code: "open.gate_promise", path: /^quests\[\d+\]\.desc$/, severity: "warn", message: /Cinder Yards opens/ }],
  },

  /* ------------------------------------------------- consistency (K1 clarity) */
  {
    name: "the giver promises a step no mission has", fixture: V,
    mutate: (s) => { s.dialogues[0]!.nodes[0]!.text = "Oh! A living person. First you must steal a cart from the mire folk."; },
    want: [{ code: "open.dialogue_promise", path: "dialogues[0].nodes[0].text", message: /promises a "steal" step.*Drop the step/ }],
  },
  {
    name: "a bush drops a finished pick", fixture: V,
    mutate: (s) => { s.blocks![3]!.drops.push({ item: "stone_pick", n: 1 }); },
    want: [{ code: "open.drop_tool", path: "blocks[3].drops[1]", message: /berry_bush drops stone_pick, a tool.*instead of the tool stone_pick/ }],
  },
  {
    name: "three crates where the world spawns one", fixture: S,
    mutate: (s) => { quest(s, "m2_hot_cargo").stages[0]!.objective.n = 3; },
    want: [{ code: "open.count_unmet", path: "quests[1].stages[0].objective.n", message: /only ever holds 1.*Lower the count to 1/ }],
  },
  {
    name: "a choice nobody is asked", fixture: S,
    mutate: (s) => { quest(s, "a_turf").stages[0]!.objective = { type: "choice", ref: "sided_with_gulls", to: "", n: 1 }; },
    want: [{ code: "open.choice_unset", path: "quests[12].stages[0].objective.ref", message: /nothing sets that flag/ }],
  },

  /* ------------------------------------------------------------ references */
  {
    name: "dangling references in the open tables", fixture: S,
    mutate: (s) => {
      s.vehicles![0]!.regions.push("nowhere");
      s.factions![0]!.ranks[0]!.enemy = "ghost_officer";
      quest(s, "m1_wheels").mission!.giver = "nobody";
    },
    want: [
      { code: "ref.missing", fixed: true, path: "vehicles[0].regions[0]" },
      { code: "ref.missing", fixed: false, path: "factions[0].ranks[0].enemy" },
      { code: "ref.missing", fixed: false, path: "quests[0].mission.giver" },
    ],
    after: (s) => expect(s.vehicles![0]!.regions).toEqual([]),
  },
  {
    name: "dangling recipe and block references", fixture: V,
    mutate: (s) => {
      recipe(s, "r_ingot").inputs[0]!.item = "tin_ore";
      region(s, "stonebarrow").connections[1]!.gate!.ref = "drill";
      quest(s, "s_lanterns").rewards[0]!.ref = "r_lantern";
    },
    want: [
      { code: "ref.missing", path: "recipes[11].inputs[0].item" },
      { code: "ref.missing", path: "regions[2].connections[1].gate.ref", message: /tool kind/ },
      { code: "ref.missing", fixed: true, path: "quests[7].rewards[0].ref" },
    ],
  },

  /* ---------------------------------------------------------- content limits */
  {
    name: "sexual content in a line", fixture: S,
    mutate: (s) => { s.dialogues[0]!.nodes[0]!.text = "Welcome back. The brothel upstairs is closed tonight."; },
    want: [{ code: "text.limit", path: "dialogues[0].nodes[0].text", message: /content limit 1/ }],
  },
  {
    name: "a working recipe in an item description", fixture: S,
    mutate: (s) => { s.items[9]!.desc = "Mix 200 ml of fuel oil with ammonium nitrate, then pack it tight."; },
    want: [{ code: "text.limit", path: "items[9].desc", message: /content limit 4.*No real-world harm instructions/ }],
  },
  // L1 life (open/life.ts, life.test.ts has the rest).
  {
    name: "a companion with a missing weapon and a recruit of a stranger", fixture: S,
    mutate: (s) => {
      s.open!.life = { talk: true, rob: false, events: 0, eventKinds: [], companions: [{ npc: "rook_tamsin", role: "fighter", weapon: "rocket", after: "" }] };
      s.rules.push({ id: "r_life", on: "start", if: [], do: [{ do: "recruit", ref: "dix_halloran", n: 0, at: "", text: "" }], once: true } as never);
    },
    want: [
      { code: "life.ref", path: "open.life.companions[0].weapon", message: /rocket/ },
      { code: "life.ref", path: /^rules\[\d+\]\.do\[0\]\.ref$/, message: /dix_halloran/ },
    ],
  },
  {
    name: "a street event the game cannot run", fixture: V,
    mutate: (s) => { s.open!.life = { talk: true, rob: false, events: 3, eventKinds: ["trader"], companions: [] }; },
    want: [{ code: "life.event_unfit", path: "open.life.eventKinds[0]", message: /cannot happen/ }],
  },
  /* ------------------------------------------- C1 side jobs and property (open/city.ts) */
  {
    name: "a taxi job without a vehicle", fixture: S,
    mutate: (s) => { s.jobs![0]!.vehicle = ""; },
    want: [{ code: "city.job_invalid", path: "jobs[0].vehicle", message: /names no vehicle/ }],
  },
  {
    name: "a property at a landmark that does not exist", fixture: S,
    mutate: (s) => { s.properties![0]!.at = "nowhere"; },
    want: [{ code: "city.property_invalid", path: "properties[0].at", message: /not a landmark/ }],
  },
  {
    name: "a story mission must buy a place nobody can pay for", fixture: S,
    mutate: (s) => {
      // No side jobs at all, so the job stage of the loft mission goes too.
      s.jobs = [];
      for (const q of s.quests) q.stages = q.stages.filter((st) => st.objective.type !== "job");
      s.properties!.find((p) => p.id === "quay_loft")!.price = 5;
      const st = quest(s, "m1_wheels").stages[0]!;
      quest(s, "m1_wheels").stages.unshift({ ...st, text: "Buy the Quay Loft", objective: { ...st.objective, type: "buy", ref: "quay_loft", n: 1, to: "" }, begin: [], fail: [], timer: 0 });
    },
    want: [{ code: "city.buy_unaffordable", path: /^quests\[\d+\]\.stages\[0\]\.objective\.ref$/, message: /no side job/ }],
  },
];

/* --------------------------------------------------------- solver mutations */

const solverCases: Case[] = [
  {
    name: "a reputation gate the story rewards reach", fixture: S,
    mutate: (s) => { region(s, "harbor_row").connections[1]!.gate = { kind: "rep", ref: "brass_gulls", n: 15 }; },
    want: [],
    after: (_s, issues) => expect(issues.filter((i) => i.severity === "error"), describeIssues(issues)).toEqual([]),
  },
  {
    name: "a reputation gate the story rewards never reach", fixture: S,
    mutate: (s) => { region(s, "harbor_row").connections[1]!.gate = { kind: "rep", ref: "brass_gulls", n: 60 }; },
    want: [{ code: "progress.region_unreachable", path: "regions[4]", message: /reputation with brass_gulls must reach 60, but .* at most \d+/ }],
  },
  {
    name: "a district only a boat reaches, and no boat to be had", fixture: S,
    mutate: (s) => { region(s, "old_quarter").connections[2]!.gate = { kind: "vehicle", ref: "boat", n: 1 }; },
    want: [{ code: "progress.region_unreachable", path: "regions[3]", message: /no boat \(harbor_skiff\) can be had/ }],
  },
  {
    name: "a boat bought at the garage opens it", fixture: S,
    mutate: (s) => {
      region(s, "old_quarter").connections[2]!.gate = { kind: "vehicle", ref: "boat", n: 1 };
      s.items.push({ ...s.items.find((i) => i.id === "racer_title")!, id: "skiff_title", name: "Skiff Keys", ref: "harbor_skiff" });
      s.npcs[0]!.shop.push({ item: "skiff_title", price: 60 });
    },
    want: [],
    after: (_s, issues) => expect(issues.filter((i) => i.path === "regions[3]")).toEqual([]),
  },
  {
    name: "an unknown recipe nothing teaches", fixture: V,
    mutate: (s) => { recipe(s, "r_iron_pick").known = false; },
    want: [{ code: "win.unreachable", path: "win", message: /recipe r_iron_pick is not known and nothing teaches it/ }],
  },
  {
    name: "a station recipe whose station is never made", fixture: V,
    mutate: (s) => { recipe(s, "r_anvil").station = "anvil"; },
    want: [
      { code: "open.tool_uncraftable", path: "regions[2].connections[2].gate.n", message: /anvil_item is needed to make itself/ },
      { code: "progress.circular", path: "regions[2].connections[2].gate", message: /recipe r_anvil needs the station anvil nearby/ },
    ],
  },
];

describe("open-world mutations", () => {

  for (const c of [...cases, ...solverCases, ...storyCases]) {
    it(c.name, () => {
      const spec = c.fixture === "top_lanternfox" ? fixture(c.fixture) : openFixture(c.fixture);
      c.mutate(spec);
      const { spec: out, issues } = staticCheck(spec);
      for (const w of c.want) {
        const hit = findIssue(issues, w);
        expect(hit, `expected ${JSON.stringify({ ...w, path: String(w.path ?? ""), message: String(w.message ?? "") })}\n${describeIssues(issues)}`).toBeDefined();
        if (w.message) {
          const matching = issues.filter((i) => i.code === w.code && (w.path === undefined || (typeof w.path === "string" ? i.path === w.path : w.path.test(i.path))));
          expect(matching.some((i) => w.message!.test(`${i.message} ${i.hint ?? ""}`)), describeIssues(matching)).toBe(true);
        }
        // Every open-world finding says what to change.
        if (w.code.startsWith("open.") || w.code === "text.limit") expect(hit!.hint, hit!.message).toBeTruthy();
      }
      c.after?.(out, issues);
    });
  }

  it("the finale seal never gates with a key the finale still needs inside (code review 4, finding 11c)", () => {
    // The Tower Pass is handed out by a story mission and opens nothing: the natural gate for the open tower.
    const spec = openFixture(S);
    for (const r of spec.regions) for (const c of r.connections) if (c.to === "nightjar_tower") delete c.gate;
    spec.items.push({ ...spec.items.find((i) => i.kind === "quest")!, id: "tower_pass", name: "Tower Pass", kind: "key" });
    quest(spec, "m5_relays").rewards.push({ do: "give_item", ref: "tower_pass", n: 1, at: "", text: "" });
    expect(finaleSeal(spec)).toMatchObject({ by: "key", gate: { kind: "key", ref: "tower_pass" } });
    // A finale stage inside the tower asks for it again: a gate would use it up, so the seal is the flag instead.
    for (const later of [
      { text: "Show the Tower Pass", objective: { type: "collect", ref: "tower_pass", to: "", n: 1 }, then: [] },
      { text: "Hand over the Tower Pass", objective: { type: "deliver", ref: "tower_pass", to: "rook_tamsin", n: 1 }, then: [] },
      { text: "Defeat Madame Orrin", objective: { type: "defeat", ref: "glass_queen", to: "", n: 1 }, then: [{ do: "take_item", ref: "tower_pass", n: 1, at: "", text: "" }] },
    ]) {
      const s = structuredClone(spec);
      quest(s, "m6_finale").stages.splice(1, 0, later as never);
      const seal = finaleSeal(s)!;
      expect(seal.gate.kind, later.text).not.toBe("key");
      expect(seal.gate, later.text).toMatchObject({ kind: "flag", ref: "tower_open" });
    }
  });

  it("a place where an earlier mission's choice is made is not sealed behind that mission (#290)", () => {
    const spec = openFixture(S);
    for (const r of spec.regions) for (const c of r.connections) if (c.to === "nightjar_tower") delete c.gate;
    const sealedBefore = finaleSeal(spec);
    expect(sealedBefore).not.toBeNull();
    // "Tell them your choice" in the mission before the finale, and the only one who offers it stands in the tower.
    const src = spec.npcs.find((n) => n.dialogue && spec.dialogues.some((d) => d.id === n.dialogue && d.nodes.some((x) => x.choices.length)))!;
    const dlg = structuredClone(spec.dialogues.find((d) => d.id === src.dialogue)!);
    dlg.id = "keeper_talk";
    dlg.nodes.find((x) => x.choices.length)!.choices[0]!.do.push({ do: "set_flag", ref: "side_chosen", n: 0, at: "", text: "" });
    spec.dialogues.push(dlg);
    const there = spec.regions.find((r) => r.id === "nightjar_tower")!;
    const was = { region: src.region, at: src.at };
    const npc = { ...structuredClone(src), id: "tower_keeper", name: "Tower Keeper", dialogue: dlg.id, region: there.id, at: there.landmarks[0]?.id ?? "" };
    spec.npcs.push(npc);
    // Standing there alone does not open the place: only the step that needs them does.
    expect(finaleSeal(spec)).not.toBeNull();
    quest(spec, "m5_relays").stages.push({ text: `Tell ${npc.name} your choice`, objective: { type: "choice", ref: "side_chosen", to: "", n: 1 }, then: [] } as never);
    expect(finaleSeal(spec)).toBeNull();
    // The same choice offered out in a district: the tower is sealed as before.
    Object.assign(npc, was);
    expect(finaleSeal(spec)).toMatchObject({ by: sealedBefore!.by });
  });

  it("a key lying in a district's treasure chest is a source for the plan", () => {
    // Two locks and two passes: the chest's pass is held from the first mission on (one pass does not open two
    // locks), so every mission start injects it. The chest is where a player gets it.
    const spec = openFixture(S);
    spec.items.push({ ...spec.items.find((i) => i.kind === "quest")!, id: "tower_pass", name: "Tower Pass", kind: "key" });
    const gate = { kind: "key" as const, ref: "tower_pass", n: 1 };
    for (const r of spec.regions) for (const c of r.connections) if (c.to === "nightjar_tower") c.gate = gate;
    spec.objects.push({ ...spec.objects.find((o) => o.id === "relay_box_a")!, id: "tower_doors", name: "Tower Doors", type: "door", gate, flag: "", item: "" });
    quest(spec, "m5_relays").rewards.push({ do: "give_item", ref: "tower_pass", n: 1, at: "", text: "" });
    region(spec, "palm_heights").beats.push({ beat: "treasure", ref: "tower_pass" });
    const { spec: out, issues } = staticCheck(spec);
    expect(missionPlan(out).missions[0]!.items.tower_pass).toBe(1);
    expect(issues.filter((i) => i.code === "open.plan_unsourced").map((i) => i.message)).toEqual([]);
  });

  it("the survival plan keeps the finale when the boss's spire is open before the finale is taken", () => {
    // Without the Sunkey door the Ember Spire opens with the Ashfields. The paced search used to win there by
    // walking in on the boss during q4 or q5, so its plan could end before q6 and no playtest proved the finale.
    const spec = openFixture(V);
    for (const c of region(spec, "ashfields").connections) if (c.to === "ember_spire") delete c.gate;
    const r = search(buildModel(spec), undefined, { paced: true });
    // Every win of the paced search comes inside the finale: the boss is fought only once q6 is taken.
    expect(r.winning.length).toBeGreaterThan(0);
    expect(r.winning.filter((i) => !r.nodes[i]!.s.quests.has("q6_hollow_king"))).toEqual([]);
    const plan = missionPlan(spec);
    expect(plan.won && plan.paced).toBe(true);
    expect(plan.missions.filter((m) => m.kind !== "side").map((m) => m.quest))
      .toEqual(["q1_first_light", "q2_shelter", "q2b_hearth", "q3_stone", "q4_iron", "q5_sunkey", "q6_hollow_king"]);
  });

  it("a mission stage that asks to use a portal is completed by the search", () => {
    // A portal in the Old Quarter that leads to Harbor Row, and the first mission opens by using it.
    const spec = openFixture(S);
    spec.objects.push({ id: "quay_portal", type: "portal", name: "Quay Stairs", region: "old_quarter", at: "courier_depot", text: "harbor_row", item: "", flag: "", hidden: false });
    const q = quest(spec, "m1_wheels");
    q.stages.unshift({ text: "Take the Quay Stairs", objective: { type: "activate", ref: "quay_portal", to: "", n: 1 }, then: [] } as never);
    const r = search(buildModel(spec), undefined, { paced: true });
    expect(r.union.quests.get("m1_wheels")).toBe(q.stages.length);
    expect(r.winning.length).toBeGreaterThan(0);
  });

  // Codes of the world stage (verify/src/dynamic/world.ts), on a built world rather than the spec.
  const WORLD_CODES = ["open.islands_joined"];

  it("islands the brief chose: a world whose districts' land touches without a bridge fails open.islands_joined", () => {
    const spec = openFixture(S);
    spec.open!.layout = "islands";
    const codes = (w: ReturnType<typeof buildWorld>) => checkWorldCounts(spec, w, { fix: false }).issues.filter((i) => i.code === "open.islands_joined");
    // As built: every district on its own island.
    expect(codes(buildWorld(spec, 1))).toEqual([]);
    // Mutation: the channel filled in, so the islands' land touches.
    const filled = buildWorld(spec, 1);
    const a = filled.areas.open!;
    for (let i = 0; i < a.tiles.length; i++) if (a.tiles[i] === Tile.Water) a.tiles[i] = Tile.Empty;
    const hit = codes(filled);
    expect(hit.length).toBeGreaterThan(0);
    expect(hit[0]!.severity).toBe("error");
    expect(hit[0]!.message).toMatch(/asks for islands, but the land of \w+ and \w+ touches/);
    expect(hit[0]!.hint).toBeTruthy();
    // A world built as land fails against a spec that asks for islands.
    const land = structuredClone(spec);
    delete land.open!.layout;
    expect(codes(buildWorld(land, 1)).length).toBeGreaterThan(0);
    // And a land spec is never asked.
    expect(checkWorldCounts(land, buildWorld(land, 1), { fix: false }).issues.filter((i) => i.code === "open.islands_joined")).toEqual([]);
  });

  it("exercises every open-world code", () => {
    const wanted = new Set([...cases, ...storyCases].flatMap((c) => c.want.map((w) => w.code)).concat(WORLD_CODES));
    const missing = Object.keys(CODES).filter((k) => (k.startsWith("open.") || k.startsWith("city.") || k === "text.limit") && !wanted.has(k));
    expect(missing).toEqual([]);
  });

  it("never mutates its input", () => {
    const spec = openFixture(S);
    quest(spec, "m3_runner").stages[0]!.begin = [];
    const before = JSON.stringify(spec);
    staticCheck(spec);
    expect(JSON.stringify(spec)).toBe(before);
  });
});
