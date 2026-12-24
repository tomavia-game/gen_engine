/**
 * The canonical game spec.
 *
 * This is the one artifact the pipeline produces and the runtime plays. It is
 * plain JSON, validated by the schema below, and versioned immutably when
 * published. Models never write this shape directly: they fill flat authoring
 * sections (see @gen/pipeline) that are compiled into it, so every default,
 * range clamp and id normalisation happens in code.
 *
 * Conventions
 * - ids are lower_snake_case and unique within their table.
 * - A "tier" is an integer 1..5. Code maps tiers to numbers (tuning.ts).
 * - Text is player-facing and short. No markup.
 */
import { RUNS_MAX } from "./runs";
import { z } from "zod";
import { ControlsSpec } from "./controls";
import {
  ABILITIES, ACTIONS, AIM_MODES, BEATS, BIOMES, BOSS_MOVEMENT, BOSS_PATTERNS, CONDITIONS,
  ELEMENTS, EMOTES, ENEMY_ARCHETYPES, GATE_KINDS, ITEM_KINDS, LAYOUTS, LIGHTING, MUSIC_MOODS,
  OBJECTIVES, OBJECT_TYPES, SFX_KITS, TREATMENTS, TRIGGERS, UI_THEMES, UPGRADE_STATS, WEAPON_KINDS, WEATHER,
  BLOCK_KINDS, DISTRICT_STYLES, FACTION_KINDS, MATURE_THEMES, MISSION_FAILS, MISSION_KINDS, OPEN_FAMILIES, POI_KINDS,
  TOOL_KINDS, VEHICLE_KINDS,
  CAMERA_MODES, COMPANION_ROLES, CREATURE_KINDS, JOB_KINDS, WORLD_EVENTS,
} from "./vocab";

export const SPEC_VERSION = 1;

const enumOf = <T extends Record<string, unknown>>(table: T) =>
  z.enum(Object.keys(table) as [keyof T & string, ...(keyof T & string)[]]);

export const Id = z.string().regex(/^[a-z][a-z0-9_]{0,47}$/, "lower_snake_case id");
export const Tier = z.number().int().min(1).max(5);
const Text = (max: number) => z.string().max(max);

/* -------------------------------------------------------------------- look */

/**
 * How something looks. `tags` is the model's description and is what the asset
 * stage searches the library with. `asset` is filled in by that stage.
 */
export const LookRef = z.object({
  tags: Text(160),
  /** Library asset id, or "gen:<key>" for an asset generated for this game. */
  asset: z.string().optional(),
  /** Degrees to rotate the asset's dominant hue band (recolour). */
  hue: z.number().min(-180).max(180).optional(),
  /** Hex colour multiplied over the sprite. */
  tint: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
  /** Size multiplier relative to the default for its kind. */
  scale: z.number().min(0.4).max(4).optional(),
});
export type LookRef = z.infer<typeof LookRef>;

export const Look = z.object({
  treatment: enumOf(TREATMENTS),
  uiTheme: enumOf(UI_THEMES),
  sfxKit: enumOf(SFX_KITS),
  /** How health is drawn. */
  health: z.enum(["hearts", "bar"]),
  music: z.object({
    title: enumOf(MUSIC_MOODS),
    explore: enumOf(MUSIC_MOODS),
    combat: enumOf(MUSIC_MOODS),
    boss: enumOf(MUSIC_MOODS),
  }),
  /** Title card image (asset id or gen: key). Also the share thumbnail. */
  titleCard: z.string().optional(),
  /**
   * Mature games only: hits draw blood-red particles instead of sparks and defeated
   * enemies leave a stain for a while. Never set unless meta.mature is true.
   */
  gore: z.boolean().optional(),
});
export type Look = z.infer<typeof Look>;

/* ------------------------------------------------------------------- logic */

export const Cond = z.object({
  test: enumOf(CONDITIONS),
  ref: z.string().default(""),
  op: z.enum(["is", "not", "eq", "ne", "lt", "le", "gt", "ge", "inactive", "active", "done"]).default("is"),
  n: z.number().default(0),
});
export type Cond = z.infer<typeof Cond>;

export const Action = z.object({
  do: enumOf(ACTIONS),
  ref: z.string().default(""),
  n: z.number().default(0),
  at: z.string().default(""),
  text: Text(240).default(""),
});
export type Action = z.infer<typeof Action>;

/** Most stages one quest may hold (was 8; the authoring schemas still ask models for at most eight). */
export const QUEST_STAGES_MAX = 16;

export const Gate = z.object({
  kind: enumOf(GATE_KINDS),
  ref: z.string().default(""),
  n: z.number().int().default(1),
});
export type Gate = z.infer<typeof Gate>;

export const Rule = z.object({
  id: Id,
  on: enumOf(TRIGGERS),
  ref: z.string().default(""),
  n: z.number().default(0),
  if: z.array(Cond).default([]),
  do: z.array(Action).min(1),
  once: z.boolean().default(true),
});
export type Rule = z.infer<typeof Rule>;

/* ------------------------------------------------------------------ player */

export const Weapon = z.object({
  id: Id,
  name: Text(40),
  kind: enumOf(WEAPON_KINDS),
  look: LookRef.optional(),
  damage: Tier,
  /** Higher is faster (shorter cooldown). */
  speed: Tier,
  /** Reach for melee, travel distance for ranged, radius for areas. */
  range: Tier,
  knockback: Tier.default(2),
  element: enumOf(ELEMENTS).default("none"),
  /** Melee: hits in a combo (1-3). Ranged: projectiles per shot (1-7). Orbit: orb count. */
  count: z.number().int().min(1).max(7).default(1),
  /** Ranged: total spread in degrees across `count` projectiles. */
  spread: z.number().min(0).max(360).default(0),
  pierce: z.number().int().min(0).max(5).default(0),
  bounce: z.number().int().min(0).max(3).default(0),
  homing: z.boolean().default(false),
  /** Ranged: projectile is affected by gravity (side view) or arcs (top view). */
  arc: z.boolean().default(false),
  /**
   * Open world arsenal (S3): item id this weapon consumes, one per shot; "" means unlimited.
   * With ammo the weapon has a magazine (size tier `mag`) and reloads when it is empty.
   */
  ammo: z.string().optional(),
  /** Magazine size tier; only read when `ammo` is set. Numbers in ARSENAL (tuning.ts). */
  mag: Tier.optional(),
});
export type Weapon = z.infer<typeof Weapon>;

export const Player = z.object({
  name: Text(40),
  look: LookRef,
  /** Health tier: 1 = fragile (60), 3 = standard (100), 5 = tanky (160). */
  hp: Tier.default(3),
  speed: Tier.default(3),
  /** Jump height tier (side view only). */
  jump: Tier.default(3),
  aim: enumOf(AIM_MODES).default("facing"),
  abilities: z.array(enumOf(ABILITIES)).default([]),
  /** Weapon ids. primary is the attack button, secondary and special are optional. */
  primary: z.string().default(""),
  secondary: z.string().default(""),
  special: z.string().default(""),
  /** Items held at the start. */
  items: z.array(z.object({ item: z.string(), n: z.number().int().min(1) })).default([]),
});
export type Player = z.infer<typeof Player>;

/* ----------------------------------------------------------------- enemies */

export const Drop = z.object({ item: z.string(), chance: z.number().min(0).max(1) });

export const Enemy = z.object({
  id: Id,
  name: Text(40),
  archetype: enumOf(ENEMY_ARCHETYPES),
  look: LookRef,
  toughness: Tier,
  speed: Tier,
  power: Tier,
  /** How eagerly it attacks: aggro range and cooldowns. */
  aggression: Tier.default(3),
  element: enumOf(ELEMENTS).default("none"),
  /** Side view: ignores gravity. */
  flying: z.boolean().default(false),
  /** Enemy id spawned by spawner / splitter archetypes. */
  minion: z.string().default(""),
  drops: z.array(Drop).default([]),
  /** Optional custom behaviour id layered over the archetype. */
  behavior: z.string().default(""),
  /** Open world: faction id this enemy belongs to (S3). Its attitude decides whether it is hostile. */
  faction: z.string().optional(),
});
export type Enemy = z.infer<typeof Enemy>;

export const BossAttack = z.object({
  pattern: enumOf(BOSS_PATTERNS),
  power: Tier.default(3),
  speed: Tier.default(3),
  element: enumOf(ELEMENTS).default("none"),
  /** Enemy id for summon / shield_phase. */
  minion: z.string().default(""),
});
export type BossAttack = z.infer<typeof BossAttack>;

export const BossPhase = z.object({
  /** This phase lasts until health falls to this percent. The last phase uses 0. */
  untilHpPct: z.number().min(0).max(99),
  attacks: z.array(BossAttack).min(1).max(6),
  /** Line the boss says when the phase begins. */
  bark: Text(120).default(""),
});
export type BossPhase = z.infer<typeof BossPhase>;

export const Boss = z.object({
  id: Id,
  name: Text(40),
  /** Epithet under the name on the health bar, e.g. "Warden of the Ash Gate". */
  title: Text(60).default(""),
  look: LookRef,
  toughness: Tier,
  movement: enumOf(BOSS_MOVEMENT).default("stalk"),
  flying: z.boolean().default(false),
  phases: z.array(BossPhase).min(1).max(4),
  intro: Text(160).default(""),
  defeat: Text(160).default(""),
  drops: z.array(Drop).default([]),
});
export type Boss = z.infer<typeof Boss>;

/* ---------------------------------------------------------- npcs and items */

export const Npc = z.object({
  id: Id,
  name: Text(40),
  role: Text(60),
  look: LookRef,
  /** The character bible: who they are and how they talk. Used to write dialogue. */
  bible: z.object({
    personality: Text(200),
    voice: Text(200),
    wants: Text(200),
  }),
  /** Dialogue graph id opened on interact. */
  dialogue: z.string().default(""),
  /** Items sold, if a shopkeeper. */
  shop: z.array(z.object({ item: z.string(), price: z.number().int().min(0) })).default([]),
  region: z.string(),
  /** Landmark id to stand at; empty lets the generator choose. */
  at: z.string().default(""),
  /** Open world: faction id (S3). Attacking a faction member costs reputation with it. */
  faction: z.string().optional(),
  /**
   * Open world (L1 life): short lines the character calls out when the player walks by,
   * without stopping play. The first whose conditions hold is said; one with no
   * conditions is the everyday greeting. Never an instruction the player needs.
   */
  barks: z.array(z.object({ if: z.array(Cond).max(2).default([]), text: Text(100) })).max(6).optional(),
});
export type Npc = z.infer<typeof Npc>;

export const Item = z.object({
  id: Id,
  name: Text(40),
  kind: enumOf(ITEM_KINDS),
  look: LookRef,
  desc: Text(140).default(""),
  /** What it grants: ability id, weapon id, upgrade id, depending on kind. */
  ref: z.string().default(""),
  /** Amount: heal percent for heal/consumable, value for currency. */
  n: z.number().default(0),
});
export type Item = z.infer<typeof Item>;

export const Upgrade = z.object({
  id: Id,
  name: Text(40),
  desc: Text(120),
  stat: enumOf(UPGRADE_STATS),
  /** Percent for multiplicative stats, flat amount for counts. */
  amount: z.number(),
  maxStacks: z.number().int().min(1).max(10).default(5),
});
export type Upgrade = z.infer<typeof Upgrade>;

/** An explicitly authored interactable. Generators also place objects from beats. */
export const WorldObject = z.object({
  id: Id,
  type: enumOf(OBJECT_TYPES),
  name: Text(40).default(""),
  look: LookRef.optional(),
  region: z.string(),
  at: z.string().default(""),
  gate: Gate.optional(),
  /** Item given (chest, pickup, breakable). */
  item: z.string().default(""),
  /** Flag toggled (switch, plate, torch). */
  flag: z.string().default(""),
  /** Sign text, or portal destination region id. */
  text: Text(240).default(""),
  hidden: z.boolean().default(false),
});
export type WorldObject = z.infer<typeof WorldObject>;

/* ------------------------------------------------------------------- world */

export const Landmark = z.object({
  id: Id,
  name: Text(40),
  /** What it is, for prop selection: "ruined watchtower", "market square". */
  tags: Text(120),
  /** Open world: what kind of point of interest this is (map icon, services). Ignored outside top_open regions. */
  poi: enumOf(POI_KINDS).optional(),
  /** Open world: the landmark is a building with a small generated interior behind its door. */
  interior: z.boolean().optional(),
});
export type Landmark = z.infer<typeof Landmark>;

export const BeatRef = z.object({
  beat: enumOf(BEATS),
  /** Meaning depends on the beat: ability, npc, landmark, item or object id. */
  ref: z.string().default(""),
});
export type BeatRef = z.infer<typeof BeatRef>;

export const Connection = z.object({
  to: z.string(),
  gate: Gate.optional(),
});
export type Connection = z.infer<typeof Connection>;

/**
 * How a top_open region is laid out as a district of the open world (W1).
 * Absent on other layouts. Tiers and small counts only; sizes come from OPEN in tuning.ts.
 */
export const District = z.object({
  style: enumOf(DISTRICT_STYLES),
  /** How built-up: 1 sparse, 5 packed. Streets and buildings in towns, trees and rocks in the wilds. */
  density: Tier.default(3),
  /** Ambient traffic and pedestrians, 0 none to 5 busy. */
  traffic: z.number().int().min(0).max(5).default(0),
  peds: z.number().int().min(0).max(5).default(0),
  water: z.enum(["none", "river", "lake", "coast"]).default("none"),
  /** No hostile ambient spawns and no night spawns here (towns, the home clearing). */
  safe: z.boolean().default(false),
  /** Faction id that holds this district (gang turf, raider land). */
  turf: z.string().default(""),
});
export type District = z.infer<typeof District>;

export const Region = z.object({
  id: Id,
  name: Text(40),
  biome: enumOf(BIOMES),
  layout: enumOf(LAYOUTS),
  size: z.enum(["S", "M", "L"]).default("M"),
  /** 1 (tutorial) to 10 (finale). Drives enemy stats, density and hazard timing. */
  difficulty: z.number().int().min(1).max(10),
  palette: z.string(),
  lighting: enumOf(LIGHTING).default("day"),
  weather: enumOf(WEATHER).default("none"),
  /** Ordered pacing beats the generator turns into geometry. */
  beats: z.array(BeatRef).min(1).max(16),
  /** Enemy mix for this region. Weight is relative frequency. */
  enemies: z.array(z.object({
    enemy: z.string(),
    weight: z.number().min(0.1).max(10).default(1),
    /** Open world ambient spawns: only by day, only at night, or always. */
    when: z.enum(["any", "day", "night"]).optional(),
  })).default([]),
  boss: z.string().default(""),
  landmarks: z.array(Landmark).default([]),
  connections: z.array(Connection).default([]),
  /** Wave survival settings when beats include `waves`. */
  waves: z.object({ count: z.number().int().min(1).max(30), seconds: z.number().min(5).max(120) }).optional(),
  /** Shown as a banner on first entry. */
  intro: Text(80).default(""),
  /** Present on top_open regions: how this district of the open world is laid out. */
  district: District.optional(),
});
export type Region = z.infer<typeof Region>;

/* ------------------------------------------------------------------ quests */

export const Objective = z.object({
  type: enumOf(OBJECTIVES),
  ref: z.string().default(""),
  to: z.string().default(""),
  n: z.number().int().min(1).default(1),
});
export type Objective = z.infer<typeof Objective>;

/** Something that fails a mission stage (S5). */
export const MissionFailRef = z.object({
  kind: enumOf(MISSION_FAILS),
  ref: z.string().default(""),
  n: z.number().int().default(0),
});
export type MissionFailRef = z.infer<typeof MissionFailRef>;

export const QuestStage = z.object({
  /** Tracker text: "Find the lighthouse key". */
  text: Text(80),
  objective: Objective,
  /** Actions run when the stage completes. */
  then: z.array(Action).default([]),
  /**
   * Open world: actions run when the stage begins, and again when it is retried after a
   * failure (spawn the target, give the getaway car). Must be safe to run twice.
   */
  begin: z.array(Action).optional(),
  /** Open world: stage timer tier, 0 none, 1 generous to 5 tight. Seconds come from the route length (MISSION in tuning.ts). */
  timer: z.number().int().min(0).max(5).optional(),
  /** Open world: what fails this stage. A failed stage can be retried from its start. */
  fail: z.array(MissionFailRef).max(3).optional(),
});
export type QuestStage = z.infer<typeof QuestStage>;

/**
 * Open world mission metadata (S5). A quest with `mission` is offered on the map by its
 * giver once its requirements hold, instead of starting from dialogue or rules.
 */
export const Mission = z.object({
  kind: z.enum(MISSION_KINDS).default("story"),
  /** NPC id who offers it. Their map marker shows while the mission is available. */
  giver: z.string().default(""),
  /** Landmark id that offers it when there is no giver (a race start, a notice board). */
  at: z.string().default(""),
  /** All must hold before the mission is offered (usually quest gates on earlier missions). */
  requires: z.array(Gate).max(3).default([]),
  /** Money reward tier 0-5, paid on completion (ECONOMY.reward in tuning.ts). */
  reward: z.number().int().min(0).max(5).default(0),
  /** Reputation changes on completion, in tiers -3..3. */
  rep: z.array(z.object({ faction: z.string(), n: z.number().int().min(-3).max(3) })).max(3).default([]),
  /** Activities can be replayed after completion. */
  repeat: z.boolean().default(false),
  /** M1 story: the act this mission belongs to, 1-based (spec.open.story.acts). Absent = no acts. */
  act: z.number().int().min(1).max(5).optional(),
});
export type Mission = z.infer<typeof Mission>;

export const Quest = z.object({
  id: Id,
  title: Text(50),
  desc: Text(200).default(""),
  /** Main quests form the path to the win condition. */
  main: z.boolean().default(false),
  /** Starts automatically at game start. Otherwise started by dialogue or a rule. */
  auto: z.boolean().default(false),
  /**
   * At most `QUEST_STAGES_MAX`. Models still write at most eight (the authoring schemas); the rest is
   * room for stages compile adds (pipeline compile/questioning.ts: question every suspect and find
   * every clue before the accusation). Raised from 8: every stored game still parses.
   */
  stages: z.array(QuestStage).min(1).max(QUEST_STAGES_MAX),
  rewards: z.array(Action).default([]),
  /** Quest started when this one completes. */
  next: z.string().default(""),
  /** Open world: offered on the map by a giver (see Mission). */
  mission: Mission.optional(),
});
export type Quest = z.infer<typeof Quest>;

/* ---------------------------------------------------------------- dialogue */

export const DialogueChoice = z.object({
  text: Text(80),
  /** Node id, or "end". */
  next: z.string(),
  if: z.array(Cond).default([]),
  do: z.array(Action).default([]),
});
export type DialogueChoice = z.infer<typeof DialogueChoice>;

export const DialogueNode = z.object({
  id: Id,
  /** npc id, "player" or "narrator". */
  who: z.string(),
  text: Text(280),
  emote: z.enum(EMOTES).default("neutral"),
  /** Node id or "end". Ignored when choices are present. */
  next: z.string().default("end"),
  choices: z.array(DialogueChoice).max(4).default([]),
  do: z.array(Action).default([]),
});
export type DialogueNode = z.infer<typeof DialogueNode>;

export const Dialogue = z.object({
  id: Id,
  /**
   * Entry points, checked in order; the first whose conditions hold is used.
   * This is how a character says different things as the story advances.
   * The last entry should have no conditions.
   */
  starts: z.array(z.object({ node: z.string(), if: z.array(Cond).default([]) })).min(1),
  nodes: z.array(DialogueNode).min(1).max(40),
});
export type Dialogue = z.infer<typeof Dialogue>;

/* --------------------------------------------------------- custom behaviour */

/**
 * The escape hatch: a small state machine attached to an enemy or object.
 * Interpreted by the sim, so it is sandboxed and deterministic by construction.
 * A behaviour that throws, stalls or breaks a playtest is dropped, and the
 * entity falls back to its archetype.
 */
export const BehaviorStep = z.object({
  do: z.enum([
    "move_toward_player", "move_away_from_player", "move_home", "stop", "face_player",
    "shoot_at_player", "shoot_ring", "explode", "spawn_minion", "say", "set_flag", "clear_flag",
    "heal_self", "become_invulnerable", "become_vulnerable", "hide", "show", "light_on", "light_off",
    "give_item", "emit_sparks", "play_tell",
  ]),
  n: z.number().default(0),
  ref: z.string().default(""),
  text: Text(120).default(""),
});
export const BehaviorTransition = z.object({
  to: z.string(),
  when: z.enum([
    "player_near", "player_far", "timer", "hp_below", "hit", "flag_set", "flag_clear",
    "player_attacking", "always", "minions_dead", "in_light", "in_dark",
  ]),
  n: z.number().default(0),
  ref: z.string().default(""),
});
export const Behavior = z.object({
  id: Id,
  states: z.array(z.object({
    id: Id,
    enter: z.array(BehaviorStep).default([]),
    /** Runs every `every` seconds while in the state. */
    tick: z.array(BehaviorStep).default([]),
    every: z.number().min(0.1).max(30).default(1),
    transitions: z.array(BehaviorTransition).default([]),
  })).min(1).max(8),
});
export type Behavior = z.infer<typeof Behavior>;

/* -------------------------------------------------------------- open world */

/** A vehicle or mount (S2). Stats are tiers; VEHICLE in tuning.ts turns them into numbers. */
export const Vehicle = z.object({
  id: Id,
  name: Text(40),
  kind: enumOf(VEHICLE_KINDS),
  look: LookRef,
  speed: Tier.default(3),
  /** How sharply it turns and how little it slides. */
  handling: Tier.default(3),
  toughness: Tier.default(3),
  seats: z.number().int().min(1).max(4).default(2),
  /** Weapon id fired by the attack button while driving (a mounted gun, a ram spike); "" for none. */
  weapon: z.string().default(""),
  /** Law vehicles: lights and siren while pursuing. */
  siren: z.boolean().default(false),
  /** How common it is in ambient traffic, 0 never to 5 everywhere. */
  traffic: z.number().int().min(0).max(5).default(0),
  /** Region ids where it appears parked or in traffic; empty means every district it can move in. */
  regions: z.array(z.string()).default([]),
  /** Price tier at a garage, 0 = not for sale. */
  price: z.number().int().min(0).max(5).default(0),
});
export type Vehicle = z.infer<typeof Vehicle>;

/** A faction (S3). Enemy and NPC `faction` fields point here. */
export const Faction = z.object({
  id: Id,
  name: Text(40),
  kind: enumOf(FACTION_KINDS),
  /** Map and name-tag colour. */
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/).default("#8a8a8a"),
  /** Enemy ids that belong to it, weakest first. */
  members: z.array(z.string()).max(6).default([]),
  vehicles: z.array(z.string()).max(4).default([]),
  /** Region ids it holds. */
  turf: z.array(z.string()).default([]),
  /** Starting attitude toward the player. Reputation moves it (FACTION in tuning.ts). */
  attitude: z.enum(["hostile", "neutral", "friendly"]).default("neutral"),
  /** Law only: who answers each wanted level, lowest first. */
  ranks: z.array(z.object({
    stars: z.number().int().min(1).max(5),
    enemy: z.string(),
    vehicle: z.string().default(""),
  })).max(5).default([]),
  /** Faction ids it fights on sight. */
  rivals: z.array(z.string()).default([]),
});
export type Faction = z.infer<typeof Faction>;

/** An ambient pedestrian look (S2). Pedestrians wander, flee from violence and are never needed for progress. */
export const Ped = z.object({
  id: Id,
  name: Text(40).default(""),
  look: LookRef,
  /** Region ids where they walk; empty means every district with pedestrians. */
  regions: z.array(z.string()).default([]),
  /** L1 life: what they say when spoken to; one is picked each time. Small talk about the place, never an instruction. */
  lines: z.array(Text(100)).max(6).optional(),
  /** L1 life: what they do when threatened or when a fight starts near them. Default "flee". */
  nerve: z.enum(["flee", "fight", "call"]).optional(),
});
export type Ped = z.infer<typeof Ped>;

/** A block of the open world (S4): trees, rock, ore, soil, and everything the player places. */
export const Block = z.object({
  id: Id,
  name: Text(40),
  kind: enumOf(BLOCK_KINDS),
  look: LookRef,
  /** Tool kind that mines it fastest; "hand" when anything does. */
  tool: enumOf(TOOL_KINDS).default("hand"),
  /** Lowest tool tier that can mine it at all, 0 = by hand. */
  tier: z.number().int().min(0).max(5).default(0),
  /** How many hits it takes, as a tier (BLOCKS.hits in tuning.ts). */
  hardness: Tier.default(2),
  /** Items given when it is mined. */
  drops: z.array(z.object({ item: z.string(), n: z.number().int().min(1).max(8).default(1) })).max(3).default([]),
  /** Item id that places this block; "" when it cannot be placed. */
  item: z.string().default(""),
  /** Region ids where it occurs naturally. */
  regions: z.array(z.string()).default([]),
  /** How much of it the generator places in those regions, 0 none (placed only) to 5 plentiful. */
  abundance: z.number().int().min(0).max(5).default(0),
  /** Blocks movement and shots. Plants, torches and floors are not solid. */
  solid: z.boolean().default(true),
  /** Emits light (and keeps night spawns away). */
  light: z.boolean().default(false),
  /**
   * Placing this block also creates an object of this type on its tile (bed, storage,
   * door, torch, safehouse), which behaves as that object and is removed when the block
   * is mined.
   */
  object: enumOf(OBJECT_TYPES).optional(),
  /** V1 crops: how long the block takes to grow after planting, 1 quick to 5 slow (NEEDS.grow). Only for kind crop. */
  grow: z.number().int().min(1).max(5).optional(),
});
export type Block = z.infer<typeof Block>;

/** A crafting recipe (S4). Counts are small content numbers, like objective counts. */
export const Recipe = z.object({
  id: Id,
  item: z.string(),
  n: z.number().int().min(1).max(8).default(1),
  inputs: z.array(z.object({ item: z.string(), n: z.number().int().min(1).max(12) })).min(1).max(4),
  /** Block id of the station it needs nearby (a block of kind station), "" to craft anywhere. */
  station: z.string().default(""),
  /** Known from the start; otherwise learned through unlock_recipe or a blueprint item. */
  known: z.boolean().default(true),
});
export type Recipe = z.infer<typeof Recipe>;

/* ---------------------------------------- fleshing out open worlds (docs/FLESHOUT.md) */

/** L1 life: a named character who can follow and fight beside the player. */
export const Companion = z.object({
  /** NPC id. Their look, name and bible come from the NPC. */
  npc: z.string(),
  role: enumOf(COMPANION_ROLES).default("fighter"),
  /** Weapon id they fight with; "" = bare hands. */
  weapon: z.string().default(""),
  /** Quest id after which they can be asked to come along in conversation; "" = only the recruit action brings them. */
  after: z.string().default(""),
});
export type Companion = z.infer<typeof Companion>;

/** C1 city depth: repeatable paid work. */
export const SideJob = z.object({
  id: Id,
  name: Text(40),
  kind: enumOf(JOB_KINDS),
  /** Vehicle id the job is done in (taxi, courier); "" = on foot or in anything. */
  vehicle: z.string().default(""),
  /** Landmark id where it starts (poi kind job); "" = it starts from the job's vehicle anywhere. */
  at: z.string().default(""),
  /** Faction id: vigilante works for it; rampage and bounty target it. */
  faction: z.string().default(""),
  /** Enemy id of the targets (vigilante, bounty, rampage) or creature id (hunt). */
  target: z.string().default(""),
  /** Item id carried or asked for (courier, supply, hunt). */
  item: z.string().default(""),
  /** Pay per fare, delivery or target, as a tier (JOBS.pay). */
  pay: Tier.default(2),
  /** Region ids it runs in; empty = everywhere. */
  regions: z.array(z.string()).default([]),
});
export type SideJob = z.infer<typeof SideJob>;

/** C1 city depth: a place the player can buy. */
export const Property = z.object({
  id: Id,
  name: Text(40),
  /** Landmark id of the place (poi kind property). */
  at: z.string(),
  /** Price as a tier (PROPERTY.price). */
  price: Tier.default(3),
  /** Money it pays each day once owned, as a tier 0-5 (0 = none). */
  income: z.number().int().min(0).max(5).default(0),
  /** Owning it makes it a safehouse: saves, heals, respawn point. */
  safehouse: z.boolean().default(true),
  /** Vehicle id parked outside when bought; "" for none. */
  vehicle: z.string().default(""),
});
export type Property = z.infer<typeof Property>;

/** V1 survival depth: an animal. */
export const Creature = z.object({
  id: Id,
  name: Text(40),
  kind: enumOf(CREATURE_KINDS),
  look: LookRef,
  /** Region ids where it lives; empty = every district without streets. */
  regions: z.array(z.string()).default([]),
  /** How many roam, 1 rare to 5 common (CREATURES.perChunk). */
  abundance: Tier.default(2),
  /** Toughness as a tier (the enemy health scale). */
  hp: Tier.default(1),
  /** Items given when it is brought down (or caught, for fish). */
  drops: z.array(z.object({ item: z.string(), n: z.number().int().min(1).max(8).default(1) })).max(3).default([]),
  /** Item id it is tamed with (herd, pet, steed); "" = cannot be tamed. */
  food: z.string().default(""),
  /** Herd: item it gives once a day when tame; "" for none. */
  gives: z.string().default(""),
  /** Steed: the vehicle id (kind mount) it becomes when tamed. */
  vehicle: z.string().default(""),
  /** Pet: how hard it bites when it fights for the player, as a tier 0-5 (0 = does not fight). */
  bite: z.number().int().min(0).max(5).default(0),
  /** Out only at night. */
  night: z.boolean().default(false),
});
export type Creature = z.infer<typeof Creature>;

/** M1 story: one act of the story. Missions name their act; the act begins when its first mission is offered. */
export const Act = z.object({
  title: Text(40),
  /** One plain sentence shown when the act begins: what changed and what the player is after now. */
  intro: Text(160).default(""),
});
export type Act = z.infer<typeof Act>;

/** M1 story: an ending. The first whose conditions hold is shown on winning, unless set_ending chose one. */
export const Ending = z.object({
  id: Id,
  title: Text(50),
  /** Says what happened, plainly (the writing-endings skill). */
  text: Text(240),
  /** All must hold. The last ending should have none so one always applies. */
  if: z.array(Cond).max(3).default([]),
});
export type Ending = z.infer<typeof Ending>;

/**
 * Open world settings. Present only on open-world games: its absence is what keeps
 * every existing game exactly as it was. See docs/OPENWORLD.md.
 */
export const OpenWorld = z.object({
  family: enumOf(OPEN_FAMILIES),
  /** World size; tiles per side in OPEN.size (tuning.ts). */
  size: z.enum(["S", "M", "L"]).default("M"),
  /** Landmark id of the first safehouse or home base: respawn and save point until another is found. */
  home: z.string().default(""),
  clock: z.object({
    /** Length of a day and night, 1 short to 5 long (CLOCK.dayLength). */
    dayLength: Tier.default(3),
    /** Hour of day when play starts, 0-23. */
    startHour: z.number().int().min(0).max(23).default(9),
    /** Night danger, 0 calm to 5 deadly: night-only spawns and how many. */
    nights: z.number().int().min(0).max(5).default(0),
    /** A bed or safehouse can skip the night. */
    sleep: z.boolean().default(true),
  }).default({ dayLength: 3, startHour: 9, nights: 0, sleep: true }),
  wanted: z.object({
    /** Law faction id; "" turns the wanted system off. */
    faction: z.string().default(""),
    /** Highest wanted level, 1-5 stars. */
    max: z.number().int().min(1).max(5).default(5),
    /** How quickly crimes raise it, 1 forgiving to 5 strict. */
    heat: Tier.default(3),
  }).default({ faction: "", max: 5, heat: 3 }),
  /** Weapons picked up join a weapon wheel and guns use ammo (S3), instead of replacing the primary. */
  arsenal: z.boolean().default(false),
  /** Vehicle id the player owns at the start, parked at home; "" for none. */
  startVehicle: z.string().default(""),
  /** Money lost on falling, as a tier 0-5 (ECONOMY.deathCost). */
  deathCost: z.number().int().min(0).max(5).default(1),
  /** "explore": the map reveals as the player travels. "full": the whole map is known from the start. */
  map: z.enum(["explore", "full"]).default("explore"),
  /**
   * How the districts sit. "land" (and absent, which every game made before it has):
   * one continuous ground. "islands": each district is its own island, a channel of
   * water (open sky when a district is `sky_islands`) runs between every pair and
   * round the edge, and every connection crosses it on a bridge. No default, so a
   * game without it parses and builds exactly as before.
   */
  layout: z.enum(["land", "islands"]).optional(),
  /*
   * Fleshing out (docs/FLESHOUT.md). Every block below is optional and absent in games
   * made before it, which therefore build and play exactly as they did. Numbers are tiers;
   * the tables named in the comments turn them into counts and seconds.
   */
  /** X1 exploration: buildings to go into, roofs to climb, things hidden off the roads. */
  explore: z.object({
    /** How many ordinary buildings can be entered and searched, 0 none to 5 most of them (EXPLORE.interiors). */
    interiors: z.number().int().min(0).max(5).default(0),
    /** How many buildings have a way up to a walkable roof, 0 none to 5 most (EXPLORE.roofs). Needs the climb ability. */
    roofs: z.number().int().min(0).max(5).default(0),
    /** Hidden stashes off the roads, on roofs and inside buildings, 0 none to 5 many (EXPLORE.secrets). */
    secrets: z.number().int().min(0).max(5).default(0),
    /** Item id (kind collectible) hidden around the world and counted in the HUD; "" = none. */
    collectible: z.string().default(""),
    /** Item ids that searched buildings and stashes may hold, most common first. Empty = money only. */
    loot: z.array(z.string()).max(8).default([]),
  }).optional(),
  /** L1 life: people who react, things that happen, friends who come along. */
  life: z.object({
    /** Bystanders can be spoken to and answer with their lines. */
    talk: z.boolean().default(true),
    /** Bystanders can be held up for money. A crime the law reacts to. */
    rob: z.boolean().default(false),
    /** How often street events happen, 0 never to 5 often (LIFE.eventEvery). */
    events: z.number().int().min(0).max(5).default(0),
    /** Which street events may happen. */
    eventKinds: z.array(enumOf(WORLD_EVENTS)).max(9).default([]),
    companions: z.array(Companion).max(4).default([]),
  }).optional(),
  /** V1 survival depth: needs that drain over time, 0 = off, 1 gentle to 5 harsh (NEEDS). */
  needs: z.object({
    hunger: z.number().int().min(0).max(5).default(0),
    /** Cold at night and in snow, away from fire and shelter. */
    warmth: z.number().int().min(0).max(5).default(0),
  }).optional(),
  /** M1 story: acts and endings. */
  story: z.object({
    acts: z.array(Act).max(5).default([]),
    endings: z.array(Ending).max(4).default([]),
    /** NPC id of the main opponent, who may call and taunt the player; "" for none. */
    rival: z.string().default(""),
  }).optional(),
});
export type OpenWorld = z.infer<typeof OpenWorld>;

/* -------------------------------------------------------------------- game */

export const ChecklistItem = z.object({
  id: Id,
  /** The requirement in plain words, from the design brief. */
  text: Text(160),
  /** A machine check against the finished spec. */
  check: z.enum([
    "has_ability", "min_regions", "min_enemies", "has_boss", "boss_min_phases", "min_npcs",
    "has_objective", "min_quests", "has_choice", "has_shop", "has_upgrades", "uses_archetype",
    "uses_layout", "uses_weapon_kind", "has_item_kind", "min_dialogue_nodes", "has_waves", "fact_per_region", "makes_item", "text_per_item", "has_animals", "manual",
  ]),
  ref: z.string().default(""),
  n: z.number().default(0),
});
export type ChecklistItem = z.infer<typeof ChecklistItem>;

/**
 * The current generator version (meta.gen). 2: a top arena places the pylons a defend stage names in the
 * arena (#69 d), and wave and defend attackers go for a defend target nearer than the player (#69 c).
 */
export const GEN_VERSION = 3;
/** The first generator version with the defended-pylon placement in a top arena (#69 d). */
export const GEN_ARENA_PYLONS = 2;
/** The first generator version whose wave and defend attackers go for a defend target nearer than the player (#69 c). */
export const GEN_SIEGE = 2;
export const GEN_ONE_COPY = 3;
export const GEN_OPEN_SECRETS = 3;
export const GEN_PEOPLE_SEEN = 3;
export const GEN_PEOPLE_AT = 3;
export const GEN_SECRET_HOLLOW = 3;
export const GEN_OWN_GATES = 3;
export const GEN_OWN_SPOT = 3;
export const GEN_SHUT_ROOMS = 3;
export const GEN_OWN_SHAFT = 3;
export const GEN_PATH_WIDTH = 3;
export const GEN_PUZZLE_OUTSIDE = 3;
export const GEN_OWN_STAIRS = 3;
export const GEN_ROOM_PEOPLE = 3;
export const GEN_FIGHT_PLACES = 3;
export const GEN_ONE_COPY_SIDE = 3;
export const GEN_PAID_MOVES = 3;
export const GEN_CLEAR_WALKS = 3;

/**
 * The current simulation version (meta.sim), the twin of GEN_VERSION for the rules a game is played by.
 * Absent means 1: the rules every game stored before it was verified with. A rule that would change how a
 * stored game plays is switched on by this number, never by a global switch, so a published game keeps
 * playing exactly as the bots verified it. 2: the boss body rule (a boss's body hurts only while a body
 * attack strikes, after its tell; SIM_BOSS_BODY). 3: a land vehicle the player drives is never slower than
 * VEHICLE.minOverSprint times the sprint (SIM_DRIVE_FLOOR), a boss is calm through a phase change
 * (SIM_BOSS_CALM), the vehicle the guide's step points at takes the Interact press (SIM_STEP_VEHICLE), a given
 * vehicle parks clear of doorways (SIM_DOOR_CLEAR), and an open-world escape is passed only alive and free
 * (SIM_ESCAPE_ALIVE).
 */
export const SIM_VERSION = 4;
/** The first simulation version whose boss body hurts only while a body attack strikes (@gen/sim boss/helpers.ts bodyRule). */
export const SIM_BOSS_BODY = 2;
/**
 * The first simulation version whose escape stage passes only when the player loses the law alive and free
 * (#211): a knockout or an arrest during an open-world escape fails the stage, and its retry puts back the stars
 * it began with (@gen/sim open/missions/escape.ts escapeAlive). SIM_VERSION stays as it is until the lead raises it.
 */
export const SIM_ESCAPE_ALIVE = 3;
/**
 * Three rules built in the feedback round and held back because a stored game played differently with them: a
 * game plays by each from the version its constant names, and a game stored at an earlier version plays as it was
 * verified.
 * SIM_DRIVE_FLOOR: a land vehicle the player drives tops out at least VEHICLE.minOverSprint times the sprint speed.
 * SIM_DOOR_CLEAR: a vehicle a mission or a job gives is parked VEHICLE.doorClear tiles clear of doorways.
 * SIM_BOSS_CALM: a boss's body does no contact damage during a phase change (the body rule of version 2 already
 * gives this; the constant keeps the rule its own name where the machine applies it).
 */
export const SIM_DRIVE_FLOOR = 3;
/**
 * Doorway parking was held a version back while a stored city game lost a stealth escort with it. The cause was
 * the bot (it walked into a patrol the changed timing put on its line; docs/feedback/streams/c-wave4.md section 3),
 * and the bot now waits a patrol out (verify dynamic/open/lookout.ts), so the rule is part of version 3.
 */
export const SIM_DOOR_CLEAR = 3;
export const SIM_BOSS_CALM = 3;
/** The first simulation version in which the vehicle the guide's step points at takes the Interact press over a person standing nearer (#162). */
export const SIM_STEP_VEHICLE = 3;
/**
 * The first simulation version with the defend rules of #69: a pylon a defend stage guards is as sturdy as its
 * region's difficulty tier says (DEFEND_TARGET_HP), and wave and defend attackers head for a guarded target until
 * the player is within their reach (sim logic/defend.ts siegeTarget).
 */
export const SIM_DEFEND = 3;
/**
 * The first simulation version that signals `room_cleared` when the player clears a room that shut its doors
 * (@gen/sim rooms.ts; regional games only). A signal runs a quest pass in its tick, so a stored game played at
 * an older version never gets it (#221: a roguelite's choice of upgrades after every cleared room).
 */
export const SIM_ROOM_CLEARED = 3;
export const SIM_GUARD_VIEW = 4;
export const SIM_PLATE_BLOCK = 4;
export const SIM_GUIDE_REACH = 4;
export const SIM_BOSS_ROOM = 4;
export const SIM_ALTAR_AGAIN = 4;
export const SIM_ACTIVATE_FRESH = 4;
export const SIM_SWITCH_STAYS = 4;
export const SIM_DEFEAT_LEFT = 4;
export const SIM_PICKUP_GATE = 4;
export const SIM_FOES_POSTED = 4;
export const SIM_STEP_PRESS = 4;
export const SIM_SENT_REACH = 4;
export const SIM_SENT_CAP = 4;
export const SIM_PRESS_ENDS = 4;
export const SIM_HAZARD_EASE = 4;

export const GameSpec = z.object({
  version: z.literal(SPEC_VERSION),
  meta: z.object({
    title: Text(60),
    tagline: Text(120),
    /** Two or three sentences shown on the title screen and share page. */
    synopsis: Text(400),
    seed: z.number().int().min(0),
    view: z.enum(["side", "top"]),
    /** "3d" renders the top-view simulation with the third-person 3D renderer. */
    render: z.enum(["2d", "3d"]).default("2d"),
    tone: Text(80),
    /** Intended length of one playthrough. */
    minutes: z.number().min(2).max(60),
    difficulty: z.enum(["relaxed", "standard", "tough"]).default("standard"),
    /**
     * Generator version the world is built with (GEN_VERSION). The browser rebuilds the world from
     * (spec, seed), so a generator change that would move things in a stored game is switched on by
     * this number: absent means 1, the generator every game stored before it was built with. The
     * pipeline writes it only when a newer feature applies, so other specs are unchanged.
     */
    gen: z.number().int().min(1).optional(),
    /**
     * Simulation version the game is played with (SIM_VERSION). A sim rule that would change how a stored
     * game plays is switched on by this number: absent means 1, the rules every game stored before it was
     * verified with. The pipeline writes the current version into every new game it compiles; a revision or
     * a reverify keeps the stored game's version (absent stays absent).
     */
    sim: z.number().int().min(1).optional(),
    /**
     * The creator confirmed they are 18 or older for a prompt with mature themes, so the
     * game may depict them plainly. Four limits hold regardless (docs/OPENWORLD.md).
     */
    mature: z.boolean().optional(),
    /** Which mature themes the game contains, shown as a content notice to players. */
    themes: z.array(z.enum(MATURE_THEMES)).optional(),
    /**
     * F1: the camera a 3D open world starts in (CAMERA_MODES). Absent = overhead. The
     * player can switch in the pause menu; the choice is theirs, the spec only sets the default.
     */
    camera: enumOf(CAMERA_MODES).optional(),
    /**
     * #220: a run-based regional game (one life) with a small fixed set of run worlds, every one played
     * by the bots before the game ships. Run r is built and played from runSeed(meta.seed, r % runs)
     * (runs.ts); run 0 is meta.seed's world, so absent (one world, every stored game) plays as before.
     * After a fall, "Play again" starts the next run world.
     */
    runs: z.number().int().min(2).max(RUNS_MAX).optional(),
  }),
  /** The design brief's core, kept for repair prompts and the share page. */
  brief: z.object({
    loop: Text(300),
    fantasy: Text(200),
    twist: Text(200),
    checklist: z.array(ChecklistItem).max(16),
  }),
  look: Look,
  player: Player,
  weapons: z.array(Weapon).default([]),
  enemies: z.array(Enemy).default([]),
  bosses: z.array(Boss).default([]),
  npcs: z.array(Npc).default([]),
  items: z.array(Item).default([]),
  upgrades: z.array(Upgrade).default([]),
  objects: z.array(WorldObject).default([]),
  regions: z.array(Region).min(1).max(8),
  /** Region the player starts in. */
  start: z.string(),
  quests: z.array(Quest).default([]),
  dialogues: z.array(Dialogue).default([]),
  rules: z.array(Rule).default([]),
  behaviors: z.array(Behavior).default([]),
  /**
   * Open world tables. Absent in every other game. Fields added to existing schemas for
   * the open world are optional rather than defaulted so stored games and code that builds
   * specs keep their exact shape; read them through openTables() or with `?? default`.
   */
  vehicles: z.array(Vehicle).optional(),
  factions: z.array(Faction).optional(),
  peds: z.array(Ped).optional(),
  blocks: z.array(Block).optional(),
  recipes: z.array(Recipe).optional(),
  /** C1 city depth (docs/FLESHOUT.md): repeatable side jobs and places to buy. */
  jobs: z.array(SideJob).max(8).optional(),
  properties: z.array(Property).max(8).optional(),
  /** V1 survival depth: animals. */
  creatures: z.array(Creature).max(10).optional(),
  /** Present only on open-world games. */
  open: OpenWorld.optional(),
  /**
   * The creator's bindings where they differ from the defaults of the game's kind
   * (controls.ts). Absent in every game made before controls could be edited. A value that
   * does not parse is read as absent, so it can never stop a stored game from loading; the
   * player fits what is here to the action table before using it.
   */
  controls: ControlsSpec.optional().catch(undefined),
  progression: z.object({
    /** Item id used as money, if any. */
    currency: z.string().default(""),
    /** Experience and level-up drafts (roguelite / survivor style). */
    xp: z.boolean().default(false),
    /** Upgrade ids offered on level up, three at a time. */
    draft: z.array(z.string()).default([]),
  }).default({ currency: "", xp: false, draft: [] }),
  win: z.object({
    /** "quest": main quest chain done. "boss": boss ref defeated. "flag": flag ref set. "survive": n seconds. */
    kind: z.enum(["quest", "boss", "flag", "survive"]),
    ref: z.string().default(""),
    n: z.number().default(0),
    text: Text(240),
  }),
  lose: z.object({
    /** "respawn": dying returns to the last checkpoint. "permadeath": dying ends the run. */
    death: z.enum(["respawn", "permadeath"]).default("respawn"),
    /** Optional overall time limit in seconds (0 = none). */
    timeLimit: z.number().min(0).default(0),
    text: Text(240),
  }),
  text: z.object({
    /**
     * The player's goal in one plain sentence, shown on the title screen, at the start
     * of play and in the pause menu: "Climb the mountain, defeat the ice giant Gorvald
     * and relight the Great Beacon." States what to achieve, never mood.
     */
    goal: Text(200).default(""),
    /** Opening lines shown before play starts. */
    intro: z.array(Text(200)).max(4).default([]),
    /** Flavoured tutorial hints keyed by what they teach: "move", "jump", "attack", "dash", "interact", or an ability id. */
    hints: z.array(z.object({ about: z.string(), text: Text(120) })).default([]),
  }),
});
export type GameSpec = z.infer<typeof GameSpec>;

/** Parse and apply defaults. Throws ZodError with paths on failure. */
export function parseSpec(json: unknown): GameSpec {
  return GameSpec.parse(json);
}

/** True for open-world games. Every open-world code path is behind this check. */
export const isOpenWorld = (spec: Pick<GameSpec, "open">): boolean => !!spec.open;

/** The open-world tables with their empty defaults. */
export function openTables(spec: Pick<GameSpec, "vehicles" | "factions" | "peds" | "blocks" | "recipes">): {
  vehicles: Vehicle[];
  factions: Faction[];
  peds: Ped[];
  blocks: Block[];
  recipes: Recipe[];
} {
  return {
    vehicles: spec.vehicles ?? [],
    factions: spec.factions ?? [],
    peds: spec.peds ?? [],
    blocks: spec.blocks ?? [],
    recipes: spec.recipes ?? [],
  };
}

/** The tables and settings added by docs/FLESHOUT.md, with their empty defaults. */
export function fleshTables(spec: Pick<GameSpec, "jobs" | "properties" | "creatures" | "open">): {
  jobs: SideJob[];
  properties: Property[];
  creatures: Creature[];
  companions: Companion[];
  acts: Act[];
  endings: Ending[];
} {
  return {
    jobs: spec.jobs ?? [],
    properties: spec.properties ?? [],
    creatures: spec.creatures ?? [],
    companions: spec.open?.life?.companions ?? [],
    acts: spec.open?.story?.acts ?? [],
    endings: spec.open?.story?.endings ?? [],
  };
}
