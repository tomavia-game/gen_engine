/**
 * Open-world authoring sections (docs/OPENWORLD.md, "Generation").
 *
 * An open world adds four sections next to the existing ones instead of
 * growing them, so every call stays under the strict-decoding limit of about
 * 60 schema nodes (`schemaSize`, the measure scripts/schema-probe.ts uses):
 *
 * - briefOpen (top model, right after the brief, alongside the skeleton): world
 *   settings, the plan of vehicle, faction and material names the parallel
 *   parts share, district settings and point-of-interest kinds.
 * - sandbox (mid, city, core and both): vehicles, factions, pedestrians, guns' ammo.
 * - crafting (mid, survival and both): blocks, recipes, tools, materials.
 * - missions (mid, every open world): missions replace the logic part's quests.
 *
 * Vocabulary enums use `openAvailable` (enabled ids plus open-world ids), so
 * the schemas are the same before and after the simulation enables the ids.
 * Tiers and small counts only; no money amounts, no seconds.
 */
import {
  ACTIONS, BLOCK_KINDS, DISTRICT_STYLES, FACTION_KINDS, MISSION_FAILS, MISSION_KINDS, OBJECTIVES, OPEN_FAMILIES, POI_KINDS,
  TOOL_KINDS, VEHICLE_KINDS, type OpenFamily,
} from "@gen/spec";
import { openAvailable } from "@gen/design";
import { S, type Infer } from "../schema/builder";
import type { StoryOut } from "./story";
import type { FleshSettings, StreetsOut, WildOut } from "./flesh";

/** Families that write the sandbox part (vehicles and factions) and the crafting part (blocks and recipes). */
export const writesSandbox = (f: OpenFamily | "") => f === "city" || f === "both" || f === "core";
export const writesCrafting = (f: OpenFamily | "") => f === "survival" || f === "both";

/** Objects a placed block may also create. */
export const BLOCK_OBJECTS = ["bed", "storage", "torch", "door", "safehouse", "chest"] as const;

/* ------------------------------------------------------------ brief open */

export const briefOpenSchema = () =>
  S.obj({
    family: S.en(Object.keys(OPEN_FAMILIES), "city: streets, traffic, law and gangs; survival: gather, craft, build; both; core: any theme with missions and travel."),
    size: S.en(["S", "M", "L"], "World size: M for most games, L only with fast vehicles early, S on foot."),
    home: S.str("Name of the landmark in the start region where play starts: the safehouse or home base."),
    goal: S.str("The final goal in one plain sentence naming the final boss or place, under 150 chars."),
    dayLength: S.int("Day length tier 1 (short) to 5 (long)."),
    startHour: S.int("Hour of day when play starts, 0-23."),
    nights: S.int("Night danger 0 (calm) to 5 (deadly). Survival 2-3, city 0-1."),
    law: S.str("Name of the law faction, or \"\" for no wanted level."),
    maxStars: S.int("Highest wanted level, 1-5."),
    heat: S.int("How quickly crimes raise the wanted level, tier 1-5."),
    arsenal: S.bool("Guns join a weapon wheel and use ammo (cities)."),
    startVehicle: S.str("Name of the vehicle (from vehicles below) parked at home at the start, or \"\"."),
    deathCost: S.int("Money lost on falling, tier 0-5."),
    map: S.en(["explore", "full"], "explore: the map reveals as the player travels; full: known from the start."),
    layout: S.en(["land", "islands"], "land: the districts share one ground (most games); islands: each district is its own island and every way between two is a bridge."),
    vehicles: S.arr(S.obj({ name: S.str(), kind: S.en(openAvailable(VEHICLE_KINDS, "top")) }), "3-8 vehicles (none in survival): each kind with a job."),
    factions: S.arr(S.obj({ name: S.str(), kind: S.en(openAvailable(FACTION_KINDS, "top")) }), "The law and 1-2 gangs in a city; raiders or a guild elsewhere; none in survival."),
    materials: S.arr(S.obj({ name: S.str(), kind: S.en(openAvailable(BLOCK_KINDS, "top")) }), "Survival only: the natural blocks of the ladder (trees, plants, rock, ores by tier, seals), else empty."),
    districts: S.arr(S.obj({
      region: S.str("Region name from the brief (every top_open region)."),
      style: S.en(openAvailable(DISTRICT_STYLES, "top")),
      density: S.int("tier 1-5"),
      traffic: S.int("0-5"),
      peds: S.int("0-5"),
      water: S.en(["none", "river", "lake", "coast"]),
      safe: S.bool("No hostile spawns (the home district of a survival game)."),
      turf: S.str("Faction name that holds it, or \"\"."),
    })),
    places: S.arr(S.obj({
      landmark: S.str("Landmark name from the brief."),
      poi: S.en(["", ...openAvailable(POI_KINDS, "top")], "\"\" for a set piece with no map icon or service"),
      interior: S.bool("A building the player walks into."),
    }), "Every landmark of every district, with its point-of-interest kind."),
  });
export type BriefOpenOut = Infer<ReturnType<typeof briefOpenSchema>>;

/* --------------------------------------------------------------- sandbox */

export const sandboxSchema = () =>
  S.obj({
    vehicles: S.arr(S.obj({
      id: S.str(), name: S.str(), kind: S.en(openAvailable(VEHICLE_KINDS, "top")), lookTags: S.str("colour, body, one detail; no brand names"),
      speed: S.int("tier"), handling: S.int("tier"), toughness: S.int("tier"),
      traffic: S.int("how common in traffic 0-5"), price: S.int("price tier 0-5, 0 not for sale"), siren: S.bool("law vehicles"),
      regions: S.arr(S.str(), "region ids where it appears, [] for anywhere it can move"),
    })),
    factions: S.arr(S.obj({
      id: S.str(), name: S.str(), kind: S.en(openAvailable(FACTION_KINDS, "top")),
      attitude: S.en(["hostile", "neutral", "friendly"]),
      members: S.arr(S.str(), "enemy ids, weakest first"),
      vehicles: S.arr(S.str(), "vehicle ids"),
      turf: S.arr(S.str(), "region ids it holds"),
      rivals: S.arr(S.str(), "faction ids it fights"),
      allies: S.arr(S.str(), "npc ids who belong to it"),
      ranks: S.arr(S.obj({ stars: S.int("1-5"), enemy: S.str("enemy id"), vehicle: S.str("vehicle id or \"\"") }), "Law only: one rank per wanted star, weakest first."),
    })),
    peds: S.arr(S.obj({ id: S.str(), name: S.str(), lookTags: S.str(), regions: S.arr(S.str(), "region ids, [] for every busy district") }), "2-4 pedestrian looks for cities, else empty."),
    guns: S.arr(S.obj({
      weapon: S.str("weapon id that uses ammo"),
      ammo: S.str("ammo item id or name"),
      mag: S.int("magazine size tier"),
    }), "Every gun of a city game and its ammo; [] when weapons do not use ammo."),
  });
export type SandboxOut = Infer<ReturnType<typeof sandboxSchema>>;

/* -------------------------------------------------------------- crafting */

export const craftingSchema = () =>
  S.obj({
    blocks: S.arr(S.obj({
      id: S.str(), name: S.str(), kind: S.en(openAvailable(BLOCK_KINDS, "top")), lookTags: S.str(),
      tool: S.en(openAvailable(TOOL_KINDS, "top")), tier: S.int("lowest tool tier that mines it, 0 by hand"), hardness: S.int("tier"),
      drop: S.str("item id it drops when mined"), dropN: S.int("1-8"),
      abundance: S.int("0 placed only, 1 rare to 5 plentiful"), regions: S.arr(S.str(), "region ids where it grows"),
      placeable: S.bool("the player can craft and place it"), solid: S.bool(), light: S.bool(),
      object: S.en(["", ...BLOCK_OBJECTS], "object a placed block creates (a bed), or \"\""),
    })),
    recipes: S.arr(S.obj({
      id: S.str(), item: S.str("output item id"), n: S.int("1-8"),
      inputs: S.arr(S.obj({ item: S.str(), n: S.int("1-12") }), "1-4 inputs"),
      station: S.str("station block id, or \"\" for anywhere"),
      known: S.bool("known from the start"),
    })),
    tools: S.arr(S.obj({ id: S.str(), name: S.str(), kind: S.en(openAvailable(TOOL_KINDS, "top")), tier: S.int("1-3"), lookTags: S.str() })),
    materials: S.arr(S.obj({ id: S.str(), name: S.str(), lookTags: S.str() }), "Items that blocks drop and recipes use (logs, planks, stone, ore, ingots)."),
  });
export type CraftingOut = Infer<ReturnType<typeof craftingSchema>>;

/* -------------------------------------------------------------- missions */

/** Actions a mission stage may run when it begins (safe to run twice: a call only shows a line). */
export const BEGIN_ACTIONS = ["spawn_vehicle", "give_vehicle", "add_wanted", "spawn_item", "spawn_enemy", "set_time", "mark", "call"] as const;

/** Whether the simulation plays `call` actions yet (M1). Until it does, schemas do not ask for them and compile drops them. */
export const callsEnabled = (): boolean => openAvailable(ACTIONS).includes("call");

/** Which part of the game one missions call writes: the whole game (one call), or one act of a story in acts. */
export interface MissionsScope {
  act: number;
  acts: number;
}

const missionCount = (scope?: MissionsScope): string => {
  if (!scope) return "9-10 story missions over three acts, a finale, 2-3 activities and at most 2 side missions.";
  const finale = scope.act === scope.acts ? ", then the finale" : "";
  return `Act ${scope.act} of ${scope.acts} only: its 3-4 story missions in order (the ids planned for this act)${finale}, and its 1-2 side missions or activities.`;
};

export const missionsSchema = (scope?: MissionsScope) =>
  S.obj({
    missions: S.arr(S.obj({
      id: S.str(),
      title: S.str("Under 40 chars: \"Wheels of Your Own\", \"Steal the Bread Van\"."),
      desc: S.str("One or two plain sentences: what, where, what you get."),
      kind: S.en(MISSION_KINDS),
      giver: S.str("npc id who offers it, or \"\""),
      at: S.str("landmark id that offers it when there is no giver, or \"\""),
      requires: S.arr(S.str(), "mission ids that must be done first"),
      reward: S.int("money reward tier 0-5"),
      repeat: S.bool("activities only"),
      rep: S.arr(S.obj({ faction: S.str("faction id"), n: S.int("-3..3") })),
      stages: S.arr(S.obj({
        text: S.str("A verb, the target's exact name and its place, under 60 chars."),
        type: S.en(openAvailable(OBJECTIVES, "top")),
        ref: S.str(), to: S.str(), n: S.int(),
        timer: S.int("0 none, 1 generous to 5 tight; route stages only"),
        fail: S.en(["", ...openAvailable(MISSION_FAILS, "top")]),
        failRef: S.str(),
        begin: S.obj({ do: S.en(["", ...BEGIN_ACTIONS.filter((x) => x !== "call" && openAvailable(ACTIONS).includes(x))]), ref: S.str(), n: S.int(), at: S.str("landmark id"), text: S.str("driver enemy id for spawn_vehicle") }),
        then: S.arr(S.obj({ do: S.en(openAvailable(ACTIONS).filter((k) => ACTIONS[k]!.prompt !== false)), ref: S.str(), n: S.int(), at: S.str() }), "Actions when the stage completes, usually []."),
        ...(callsEnabled() ? { call: S.obj({ from: S.str("npc id who calls when the stage begins, or \"\""), text: S.str("What they say, under 120 chars: news, a warning or a taunt in their voice; never the step itself.") }) } : {}),
      }), scope ? "3-5 stages, one verb each, mixing objective types." : "2-4 stages, one verb each."),
      rewards: S.arr(S.obj({ do: S.en(openAvailable(ACTIONS).filter((k) => ACTIONS[k]!.prompt !== false)), ref: S.str(), n: S.int() }), "give_item the next gun or tool, set_flag that opens a district, unlock_recipe."),
      ...(callsEnabled() ? { call: S.obj({ from: S.str("npc id who calls when the mission is done, or \"\""), text: S.str("What they say, under 120 chars: what the mission opened and who to see next.") }) } : {}),
    }), missionCount(scope)),
  });
/** A mission as written; `act` is set in code from the call that wrote it (the per-act calls). */
export type MissionOut = Infer<ReturnType<typeof missionsSchema>>["missions"][number] & {
  act?: number;
  /** A call when the mission is done (present once the simulation plays calls). */
  call?: { from: string; text: string };
  stages: (Infer<ReturnType<typeof missionsSchema>>["missions"][number]["stages"][number] & { call?: { from: string; text: string } })[];
};
export interface MissionsOut {
  missions: MissionOut[];
}

/** The open-world sections of one game. Null parts failed or were not written for this family. */
export interface OpenSections {
  family: OpenFamily;
  briefOpen: BriefOpenOut | null;
  sandbox: SandboxOut | null;
  crafting: CraftingOut | null;
  missions: MissionsOut | null;
  /** The story bible (authoring/story.ts): acts, endings, the rival. Absent or null when it was not written. */
  story?: StoryOut | null;
  /** Fleshed-out systems (authoring/flesh.ts): city-side and survival-side content. Absent or null when not written. */
  streets?: StreetsOut | null;
  wild?: WildOut | null;
  /** Settings of a compiled game (decompile only; models never write this). */
  settings?: FleshSettings;
}
