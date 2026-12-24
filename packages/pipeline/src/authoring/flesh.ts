/**
 * The fleshed-out open-world systems (docs/FLESHOUT.md, P2): what a game will have, decided
 * in code, and the authoring sections the models write for it.
 *
 * `fleshPlan` is the one place where the design sheet's systems (`axes.features`, else the
 * family's defaults), the family, the world size, the difficulty and the 18+ confirmation
 * become tiers and switches: `open.explore`, `open.life`, `open.needs`, the abilities the
 * player starts with, which tables the models write and which of the new mission objectives
 * the missions may use. Compile, the prompts, the plan review and the fake pipeline all read
 * it, so they agree.
 *
 * Two optional sections run in parallel with sandbox, crafting and the missions:
 * - streets (city, core, both): bystander lines and nerve, side jobs, places to buy, armour,
 *   companions, the notes and the collectible;
 * - wild (survival, core, both): animals, food and cooking, crops and seeds, the fishing rod,
 *   companions in a survival game, and the notes and collectible when streets is not written.
 * Each schema carries only the fields of the systems this game has. Tiers, ids and names only.
 */
import { COMPANION_ROLES, CREATURE_KINDS, JOB_KINDS, OPEN_FEATURES, available, type OpenFamily, type OpenFeature } from "@gen/spec";
import { defaultFeatures, featuresFor } from "@gen/design";
import { S, type Infer, type Sch } from "../schema/builder";
import type { Axes } from "./axes";

/** The abilities the fleshed-out systems hand out (X1 and M1). */
export type FleshAbility = "climb" | "vault" | "sneak";

/** The new mission objectives (docs/FLESHOUT.md); each is allowed only where the game has what it needs. */
export const FLESH_OBJECTIVES = ["discover", "tail", "tame", "job", "buy"] as const;
export type FleshObjective = (typeof FLESH_OBJECTIVES)[number];

export interface FleshPlan {
  family: OpenFamily;
  /** The systems this game has (OPEN_FEATURES ids). */
  features: OpenFeature[];
  /** open.explore tiers (0-5); null when the game has no exploration. */
  explore: { interiors: number; roofs: number; secrets: number } | null;
  /** A hidden collectible and notes to read (both need secrets or interiors to be placed). */
  collectible: boolean;
  notes: boolean;
  /** open.life switches; event kinds and companions are settled against the built spec. */
  life: { talk: boolean; rob: boolean; events: number } | null;
  /** How many companions the models may write (0 = none). */
  companions: number;
  /** open.needs tiers; null when off. */
  needs: { hunger: number; warmth: number } | null;
  /** Abilities the player starts with. */
  abilities: FleshAbility[];
  jobs: boolean;
  property: boolean;
  armor: boolean;
  animals: boolean;
  farming: boolean;
  fishing: boolean;
  /** New mission objectives the missions may use in this game. */
  objectives: FleshObjective[];
  watch?: string[];
  calm?: boolean;
}

const DIFF: Record<string, number> = { relaxed: 1, standard: 2, tough: 3 };

/** Exploration tiers per family: cities are dense with doors and roofs, the wilds with secrets. */
const EXPLORE_TIERS: Record<OpenFamily, { interiors: number; roofs: number; secrets: number }> = {
  city: { interiors: 3, roofs: 3, secrets: 2 },
  both: { interiors: 2, roofs: 2, secrets: 3 },
  core: { interiors: 2, roofs: 2, secrets: 3 },
  survival: { interiors: 1, roofs: 0, secrets: 3 },
};

/**
 * The systems a game has: the creator's ticks (kept only where they suit the family), or the
 * family's defaults when the sheet was not answered. Only systems @gen/spec enables count.
 */
export function effectiveFeatures(family: OpenFamily, axes: Pick<Axes, "features" | "animals">): OpenFeature[] {
  const ok = new Set<string>(featuresFor(family));
  const on = axes.features ? axes.features.filter((f) => ok.has(f)) : defaultFeatures(family);
  return axes.animals?.length && ok.has("animals") && !on.includes("animals") ? [...on, "animals"] : on;
}

/**
 * Everything the fleshed-out systems decide in code for one game (docs/FLESHOUT.md, "Authoring
 * notes"). `mature` is the creator's 18+ confirmation (only then can bystanders be robbed).
 */
export function fleshPlan(family: OpenFamily, axes: Pick<Axes, "features" | "difficulty" | "size" | "mature"> & Partial<Pick<Axes, "animals" | "combat">>): FleshPlan {
  const features = effectiveFeatures(family, axes);
  const on = (f: OpenFeature) => features.includes(f);
  const diff = DIFF[axes.difficulty] ?? 2;
  const tiers = EXPLORE_TIERS[family];
  // A compact world has fewer doors and stashes; a sprawling one keeps the family's tiers.
  const small = axes.size === "S" ? 1 : 0;
  const lower = (n: number) => (n > 0 ? Math.max(1, n - small) : 0);
  const explore = on("interiors") || on("rooftops") || on("secrets")
    ? { interiors: on("interiors") ? lower(tiers.interiors) : 0, roofs: on("rooftops") ? lower(Math.max(1, tiers.roofs)) : 0, secrets: on("secrets") ? lower(tiers.secrets) : 0 }
    : null;
  const street = family !== "survival";
  const talk = on("bystanders") && street;
  const events = on("street_events") ? Math.min(family === "survival" ? 2 : 3, diff) : 0;
  const life = talk || events > 0 || on("companions") ? { talk, rob: talk && !!axes.mature, events } : null;
  const hunger = on("hunger") ? diff : 0;
  const warmth = on("hunger") && (family === "survival" || family === "both") ? (family === "survival" ? diff : 1) : 0;
  const abilities: FleshAbility[] = [];
  if (on("rooftops")) abilities.push("climb", "vault");
  else if (family === "survival") abilities.push("vault");
  if (on("stealth")) abilities.push("sneak");
  const secrets = (explore?.secrets ?? 0) > 0;
  const plan: FleshPlan = {
    family,
    features,
    explore,
    collectible: secrets,
    notes: secrets || (explore?.interiors ?? 0) > 0,
    life,
    companions: on("companions") ? (family === "survival" ? 1 : 2) : 0,
    needs: hunger ? { hunger, warmth } : null,
    abilities,
    jobs: on("side_jobs") && street,
    property: on("property") && street,
    armor: family === "city" || family === "both",
    animals: on("animals"),
    farming: on("farming"),
    fishing: on("fishing"),
    objectives: [],
    ...(axes.animals?.length ? { watch: axes.animals, calm: axes.combat === "none" } : {}),
  };
  plan.objectives = FLESH_OBJECTIVES.filter((o) =>
    o === "discover" ? true : o === "tail" ? on("stealth") && street : o === "tame" ? plan.animals && !plan.calm : o === "job" ? plan.jobs : plan.property);
  return plan;
}

/** Whether a game writes the streets section (city-side systems) and the wild section (survival-side systems). */
export const writesStreets = (p: FleshPlan): boolean => p.family !== "survival" && (!!p.life || p.jobs || p.property || p.armor || p.companions > 0 || p.notes || p.collectible);
export const writesWild = (p: FleshPlan): boolean => p.animals || p.farming || p.fishing || !!p.needs || (p.family === "survival" && (p.notes || p.collectible || p.companions > 0));

/**
 * Every enabled OPEN_FEATURES id and the plan fields it switches on. The test in
 * flesh.test.ts checks that each enabled feature changes the plan, so an id cannot be
 * enabled without a mapping.
 */
export const FEATURE_FIELDS: Readonly<Record<OpenFeature, readonly string[]>> = {
  interiors: ["open.explore.interiors", "items (note)"],
  rooftops: ["open.explore.roofs", "player.abilities (climb, vault)"],
  secrets: ["open.explore.secrets", "open.explore.collectible", "items (note, collectible)"],
  bystanders: ["open.life.talk", "open.life.rob (18+ only)", "peds[].lines", "peds[].nerve"],
  street_events: ["open.life.events", "open.life.eventKinds"],
  companions: ["open.life.companions"],
  stealth: ["player.abilities (sneak)", "tail stages"],
  side_jobs: ["jobs", "landmarks (poi job)", "job stages"],
  property: ["properties", "landmarks (poi property)", "buy stages"],
  hunger: ["open.needs", "items (food)", "recipes (cooking)"],
  farming: ["blocks (crop)", "items (seed)"],
  animals: ["creatures (prey, herd, pet, steed)", "vehicles (mount)", "tame stages"],
  fishing: ["creatures (fish)", "items (rod)"],
};

/* ------------------------------------------------------------- the plan in plain words */

/** The systems a game will have, in the player's words, for the plan review (GamePlan.systems). */
export function fleshSystems(p: FleshPlan): string[] {
  const out: string[] = [];
  const ex = p.explore;
  if (ex?.interiors) out.push("Buildings you can go into and search");
  if (ex?.roofs) out.push("Rooftops to climb, with ladders, jumps and zip lines");
  if (ex?.secrets) out.push("Hidden stashes, a collectible to hunt down and notes to read");
  if (p.life?.talk) out.push(p.life.rob ? "People in the street you can talk to and rob" : "People in the street who talk back");
  if (p.life?.events) out.push("Things that happen in the street without a mission");
  if (p.companions) out.push("Allies who follow you and fight beside you");
  if (p.abilities.includes("sneak")) out.push("Sneaking past guards and tailing targets");
  if (p.jobs) out.push("Side jobs for cash: fares, deliveries and bounties");
  if (p.property) out.push("Places to buy that become safehouses and pay income");
  if (p.armor) out.push("Body armour that soaks up hits");
  if (p.needs) out.push(p.needs.warmth ? "Hunger and cold: hunt, cook, eat and keep warm" : "Hunger and cooking");
  if (p.farming) out.push("Crops to plant and harvest");
  if (p.watch?.length) out.push(`Animals to find in the wild: ${p.watch.join(", ")}`);
  if (p.animals && !p.calm) out.push("Animals to hunt and tame, including one you can ride");
  if (p.fishing) out.push("Fishing with a rod");
  return out;
}

/* ------------------------------------------------------------------- the sections */

const NERVES = ["flee", "fight", "call"] as const;

/** Fields of the streets section, by system. */
function streetsFields(p: FleshPlan): Record<string, Sch<unknown>> {
  const f: Record<string, Sch<unknown>> = {};
  if (p.life?.talk) {
    f.talk = S.arr(S.obj({
      who: S.str("pedestrian id from the plan, or a kind of passer-by (\"dock worker\")"),
      lines: S.arr(S.str("Small talk about the place or the times, under 90 chars, in their voice; never an instruction.")),
      nerve: S.en(NERVES, "flee: runs from trouble; fight: hits back; call: phones the law"),
    }), "2-4 kinds of passer-by, each with 2-4 lines.");
  }
  if (p.jobs) {
    f.jobs = S.arr(S.obj({
      name: S.str("Plain name: \"Night Fares\", \"Parcel Run\", \"Bounty Board\"."),
      kind: S.en(available(JOB_KINDS, "top")),
      at: S.str("Name of the place it starts from: a landmark id, or a new short place name (\"Cab Rank\")."),
      region: S.str("District region id it starts in; at most one job per district."),
      vehicle: S.str("vehicle id it is done in (taxi: a car, courier: a van), or \"\""),
      faction: S.str("faction id: the law for vigilante, the gang for rampage and bounty, or \"\""),
      target: S.str("enemy id hunted (vigilante, bounty, rampage), or \"\""),
      item: S.str("courier: name of the parcel carried, or \"\""),
      pay: S.int("tier 2 early, 3 for bounty and vigilante"),
    }), "2-3 side jobs in different districts.");
  }
  if (p.property) {
    f.properties = S.arr(S.obj({
      name: S.str("Short place name: \"Quay Loft\"."),
      at: S.str("landmark id, or a new short place name"),
      region: S.str("District region id."),
      price: S.int("tier: the first place 1 or 2, later ones 3-5"),
      income: S.int("money per day tier 0-2"),
      vehicle: S.str("vehicle id parked outside once bought, or \"\""),
    }), "1-3 places to buy; the first cheap and close to home.");
  }
  if (p.armor) {
    f.armor = S.arr(S.obj({
      name: S.str("Plain name: \"Padded Vest\"."), lookTags: S.str(),
      tier: S.int("how much it soaks, tier 2 usually"),
      seller: S.str("npc id of the shopkeeper who sells it"),
    }), "1 armour item sold in a shop.");
  }
  if (p.companions) {
    f.companions = S.arr(S.obj({
      npc: S.str("npc id of a named character who would join the player"),
      role: S.en(available(COMPANION_ROLES, "top")),
      weapon: S.str("weapon id they fight with, or \"\" for bare hands"),
      after: S.str("mission id after which they offer to come along (a story mission in the middle of the chain)"),
    }), `${p.companions === 1 ? "0-1" : "1-2"} companions.`);
  }
  Object.assign(f, findsFields(p));
  return f;
}

/** The notes and the collectible (exploration). */
function findsFields(p: FleshPlan): Record<string, Sch<unknown>> {
  const f: Record<string, Sch<unknown>> = {};
  if (p.notes) {
    f.notes = S.arr(S.obj({
      name: S.str("\"Torn Letter\", \"Miner's Journal\""),
      text: S.str("What it says when read, under 130 chars: a clue about a place or a person of this game."),
      flag: S.str("lower_snake_case flag reading it sets, or \"\""),
    }), "2-4 notes hidden in the world.");
  }
  if (p.collectible) f.collectible = S.obj({ name: S.str("What the player collects around the world: \"Brass Gull\"."), lookTags: S.str() });
  return f;
}

/** Fields of the wild section, by system. */
function wildFields(p: FleshPlan): Record<string, Sch<unknown>> {
  const f: Record<string, Sch<unknown>> = {};
  const kinds = available(CREATURE_KINDS, "top").filter((k) => (k === "fish" ? p.fishing : p.animals && (!p.calm || k === "herd")));
  if (kinds.length) {
    f.creatures = S.arr(S.obj({
      name: S.str("Plain animal name: \"Red Deer\", \"Ridge Goat\"."),
      kind: S.en(kinds),
      lookTags: S.str("colour, body, one detail"),
      region: S.str("district region id where it lives (a wild district, never a street district), or \"\""),
      abundance: S.int("tier 1 rare to 5 common"),
      hp: S.int("toughness tier"),
      drops: S.arr(S.obj({ item: S.str("item name"), n: S.int("1-3") }), "prey and fish: what they drop (raw meat, hide, a fish)"),
      food: S.str("herd, pet, steed: the food item it is tamed with; else \"\""),
      gives: S.str("herd: item it gives once a day (milk, wool, eggs); else \"\""),
      night: S.bool("out only at night"),
    }), [
      p.watch?.length ? `The animals the player comes to see, one entry each, kind herd, food and gives "", no drops: ${p.watch.join(", ")}` : "",
      p.animals && !p.calm ? "A prey animal that drops raw meat, a herd animal, a pet and a steed (it becomes the player's mount)" : "",
      p.fishing ? "one or two fish that drop a raw fish item" : "",
    ].filter(Boolean).join("; ") + ".");
  }
  if (p.needs || p.animals || p.farming || p.fishing) {
    f.foods = S.arr(S.obj({
      name: S.str("\"Raw Venison\", \"Roast Venison\", \"Wheat\""),
      tier: S.int("how much it fills, 1 raw to 5 a feast"),
      lookTags: S.str(),
      cookedFrom: S.str("the raw food it is cooked from at a fire or stove, or \"\""),
    }), "Every food: raw foods the animals, crops and fish give, and each cooked food with what it is cooked from.");
  }
  if (p.farming) {
    f.crops = S.arr(S.obj({
      name: S.str("crop name: \"Wheat\""),
      lookTags: S.str(),
      grow: S.int("tier 1 quick to 5 slow"),
      gives: S.str("food item name it gives when harvested"),
      seed: S.str("seed item name: \"Wheat Seeds\""),
      wild: S.str("natural block id (grass, bush) that drops the seed in the wild"),
    }), "1-2 crops.");
  }
  if (p.fishing) f.rod = S.obj({ name: S.str("\"Fishing Rod\""), lookTags: S.str() });
  if (p.companions && p.family === "survival") {
    f.companions = S.arr(S.obj({
      npc: S.str("npc id of a named character"),
      role: S.en(available(COMPANION_ROLES, "top")),
      weapon: S.str("weapon id or \"\""),
      after: S.str("mission id after which they offer to come along"),
    }), "0-1 companions (a medic suits survival).");
  }
  if (p.family === "survival") Object.assign(f, findsFields(p));
  return f;
}

export const streetsSchema = (p: FleshPlan) => S.obj(streetsFields(p)) as Sch<StreetsOut>;
export const wildSchema = (p: FleshPlan) => S.obj(wildFields(p)) as Sch<WildOut>;

/* The widest shape of each section (every system on): what compile and decompile read. */
const fullPlan = (family: OpenFamily): FleshPlan => ({
  family, features: Object.keys(OPEN_FEATURES) as OpenFeature[], explore: { interiors: 1, roofs: 1, secrets: 1 }, collectible: true, notes: true,
  life: { talk: true, rob: false, events: 1 }, companions: 2, needs: { hunger: 1, warmth: 1 }, abilities: [], jobs: true, property: true, armor: true,
  animals: true, farming: true, fishing: true, objectives: [...FLESH_OBJECTIVES],
});
const fullStreets = () => S.obj(streetsFields(fullPlan("city")) as {
  talk: Sch<{ who: string; lines: string[]; nerve: (typeof NERVES)[number] }[]>;
  jobs: Sch<{ name: string; kind: string; at: string; region: string; vehicle: string; faction: string; target: string; item: string; pay: number }[]>;
  properties: Sch<{ name: string; at: string; region: string; price: number; income: number; vehicle: string }[]>;
  armor: Sch<{ name: string; lookTags: string; tier: number; seller: string }[]>;
  companions: Sch<{ npc: string; role: string; weapon: string; after: string }[]>;
  notes: Sch<{ name: string; text: string; flag: string }[]>;
  collectible: Sch<{ name: string; lookTags: string }>;
});
const fullWild = () => S.obj(wildFields(fullPlan("survival")) as {
  creatures: Sch<{ name: string; kind: string; lookTags: string; region: string; abundance: number; hp: number; drops: { item: string; n: number }[]; food: string; gives: string; night: boolean }[]>;
  foods: Sch<{ name: string; tier: number; lookTags: string; cookedFrom: string }[]>;
  crops: Sch<{ name: string; lookTags: string; grow: number; gives: string; seed: string; wild: string }[]>;
  rod: Sch<{ name: string; lookTags: string }>;
  companions: Sch<{ npc: string; role: string; weapon: string; after: string }[]>;
  notes: Sch<{ name: string; text: string; flag: string }[]>;
  collectible: Sch<{ name: string; lookTags: string }>;
});

/** The widest schemas of the two sections (every system on), for a revision that edits a compiled game's sections. */
export const fullStreetsSchema = () => fullStreets();
export const fullWildSchema = () => fullWild();

/** The streets section as written (every field optional: a game writes only its systems). */
export type StreetsOut = Partial<Infer<ReturnType<typeof fullStreets>>>;
/** The wild section as written. */
export type WildOut = Partial<Infer<ReturnType<typeof fullWild>>>;

/**
 * Settings carried through decompile so a compiled game rebuilds with the same tiers (the
 * canonicalising round trip, repairs, the fake pipeline). Models never write this.
 */
export interface FleshSettings {
  explore?: { interiors: number; roofs: number; secrets: number; collectible: string; loot: string[] } | null;
  life?: { talk: boolean; rob: boolean; events: number; eventKinds: string[] } | null;
  needs?: { hunger: number; warmth: number } | null;
  /** Pedestrian lines and nerve by ped id (from a compiled game). */
  peds?: { id: string; lines: string[]; nerve: string }[];
}
