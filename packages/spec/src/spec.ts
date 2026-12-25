import { RUNS_MAX } from "./runs";
import { z } from "zod";
import { ControlsSpec } from "./controls";
import { FeelSpec } from "./feel";
import { HudSpec } from "./hud";
import { TextStyle } from "./textStyle";
import { Signature } from "./signature";
import { ENDING_TONES, Shape } from "./shape";
import { GUIDANCE, NpcMemory, Scar } from "./living";
import { ArtSpec } from "./drawing";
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

export const LookRef = z.object({
  tags: Text(160),
  asset: z.string().optional(),
  hue: z.number().min(-180).max(180).optional(),
  tint: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
  scale: z.number().min(0.4).max(4).optional(),
});
export type LookRef = z.infer<typeof LookRef>;

export const Look = z.object({
  treatment: enumOf(TREATMENTS),
  uiTheme: enumOf(UI_THEMES),
  sfxKit: enumOf(SFX_KITS),
  health: z.enum(["hearts", "bar"]),
  music: z.object({
    title: enumOf(MUSIC_MOODS),
    explore: enumOf(MUSIC_MOODS),
    combat: enumOf(MUSIC_MOODS),
    boss: enumOf(MUSIC_MOODS),
  }),
  titleCard: z.string().optional(),
  gore: z.boolean().optional(),
  art: ArtSpec.optional().catch(undefined),
});
export type Look = z.infer<typeof Look>;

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

export const Weapon = z.object({
  id: Id,
  name: Text(40),
  kind: enumOf(WEAPON_KINDS),
  look: LookRef.optional(),
  damage: Tier,
  speed: Tier,
  range: Tier,
  knockback: Tier.default(2),
  element: enumOf(ELEMENTS).default("none"),
  count: z.number().int().min(1).max(7).default(1),
  spread: z.number().min(0).max(360).default(0),
  pierce: z.number().int().min(0).max(5).default(0),
  bounce: z.number().int().min(0).max(3).default(0),
  homing: z.boolean().default(false),
  arc: z.boolean().default(false),
  ammo: z.string().optional(),
  mag: Tier.optional(),
});
export type Weapon = z.infer<typeof Weapon>;

export const Player = z.object({
  name: Text(40),
  look: LookRef,
  hp: Tier.default(3),
  speed: Tier.default(3),
  jump: Tier.default(3),
  aim: enumOf(AIM_MODES).default("facing"),
  abilities: z.array(enumOf(ABILITIES)).default([]),
  primary: z.string().default(""),
  secondary: z.string().default(""),
  special: z.string().default(""),
  items: z.array(z.object({ item: z.string(), n: z.number().int().min(1) })).default([]),
});
export type Player = z.infer<typeof Player>;

export const Drop = z.object({ item: z.string(), chance: z.number().min(0).max(1) });

export const Enemy = z.object({
  id: Id,
  name: Text(40),
  archetype: enumOf(ENEMY_ARCHETYPES),
  look: LookRef,
  toughness: Tier,
  speed: Tier,
  power: Tier,
  aggression: Tier.default(3),
  element: enumOf(ELEMENTS).default("none"),
  flying: z.boolean().default(false),
  minion: z.string().default(""),
  drops: z.array(Drop).default([]),
  behavior: z.string().default(""),
  faction: z.string().optional(),
});
export type Enemy = z.infer<typeof Enemy>;

export const BossAttack = z.object({
  pattern: enumOf(BOSS_PATTERNS),
  power: Tier.default(3),
  speed: Tier.default(3),
  element: enumOf(ELEMENTS).default("none"),
  minion: z.string().default(""),
});
export type BossAttack = z.infer<typeof BossAttack>;

export const BossPhase = z.object({
  untilHpPct: z.number().min(0).max(99),
  attacks: z.array(BossAttack).min(1).max(6),
  bark: Text(120).default(""),
});
export type BossPhase = z.infer<typeof BossPhase>;

export const Boss = z.object({
  id: Id,
  name: Text(40),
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

export const Npc = z.object({
  id: Id,
  name: Text(40),
  role: Text(60),
  look: LookRef,
  bible: z.object({
    personality: Text(200),
    voice: Text(200),
    wants: Text(200),
  }),
  dialogue: z.string().default(""),
  shop: z.array(z.object({ item: z.string(), price: z.number().int().min(0) })).default([]),
  region: z.string(),
  at: z.string().default(""),
  faction: z.string().optional(),
  barks: z.array(z.object({ if: z.array(Cond).max(2).default([]), text: Text(100) })).max(6).optional(),
  memory: NpcMemory.optional(),
});
export type Npc = z.infer<typeof Npc>;

export const Item = z.object({
  id: Id,
  name: Text(40),
  kind: enumOf(ITEM_KINDS),
  look: LookRef,
  desc: Text(140).default(""),
  ref: z.string().default(""),
  n: z.number().default(0),
});
export type Item = z.infer<typeof Item>;

export const Upgrade = z.object({
  id: Id,
  name: Text(40),
  desc: Text(120),
  stat: enumOf(UPGRADE_STATS),
  amount: z.number(),
  maxStacks: z.number().int().min(1).max(10).default(5),
});
export type Upgrade = z.infer<typeof Upgrade>;

export const WorldObject = z.object({
  id: Id,
  type: enumOf(OBJECT_TYPES),
  name: Text(40).default(""),
  look: LookRef.optional(),
  region: z.string(),
  at: z.string().default(""),
  gate: Gate.optional(),
  item: z.string().default(""),
  flag: z.string().default(""),
  text: Text(240).default(""),
  hidden: z.boolean().default(false),
  owner: z.string().optional(),
});
export type WorldObject = z.infer<typeof WorldObject>;

export const Landmark = z.object({
  id: Id,
  name: Text(40),
  tags: Text(120),
  poi: enumOf(POI_KINDS).optional(),
  interior: z.boolean().optional(),
});
export type Landmark = z.infer<typeof Landmark>;

export const BeatRef = z.object({
  beat: enumOf(BEATS),
  ref: z.string().default(""),
});
export type BeatRef = z.infer<typeof BeatRef>;

export const Connection = z.object({
  to: z.string(),
  gate: Gate.optional(),
});
export type Connection = z.infer<typeof Connection>;

export const District = z.object({
  style: enumOf(DISTRICT_STYLES),
  density: Tier.default(3),
  traffic: z.number().int().min(0).max(5).default(0),
  peds: z.number().int().min(0).max(5).default(0),
  water: z.enum(["none", "river", "lake", "coast"]).default("none"),
  safe: z.boolean().default(false),
  turf: z.string().default(""),
});
export type District = z.infer<typeof District>;

export const Region = z.object({
  id: Id,
  name: Text(40),
  biome: enumOf(BIOMES),
  layout: enumOf(LAYOUTS),
  size: z.enum(["S", "M", "L"]).default("M"),
  difficulty: z.number().int().min(1).max(10),
  palette: z.string(),
  lighting: enumOf(LIGHTING).default("day"),
  weather: enumOf(WEATHER).default("none"),
  beats: z.array(BeatRef).min(1).max(16),
  enemies: z.array(z.object({
    enemy: z.string(),
    weight: z.number().min(0.1).max(10).default(1),
    when: z.enum(["any", "day", "night"]).optional(),
  })).default([]),
  boss: z.string().default(""),
  landmarks: z.array(Landmark).default([]),
  connections: z.array(Connection).default([]),
  waves: z.object({ count: z.number().int().min(1).max(30), seconds: z.number().min(5).max(120) }).optional(),
  intro: Text(80).default(""),
  district: District.optional(),
});
export type Region = z.infer<typeof Region>;

export const Objective = z.object({
  type: enumOf(OBJECTIVES),
  ref: z.string().default(""),
  to: z.string().default(""),
  n: z.number().int().min(1).default(1),
});
export type Objective = z.infer<typeof Objective>;

export const MissionFailRef = z.object({
  kind: enumOf(MISSION_FAILS),
  ref: z.string().default(""),
  n: z.number().int().default(0),
});
export type MissionFailRef = z.infer<typeof MissionFailRef>;

export const QuestStage = z.object({
  text: Text(80),
  objective: Objective,
  then: z.array(Action).default([]),
  begin: z.array(Action).optional(),
  timer: z.number().int().min(0).max(5).optional(),
  fail: z.array(MissionFailRef).max(3).optional(),
});
export type QuestStage = z.infer<typeof QuestStage>;

export const Mission = z.object({
  kind: z.enum(MISSION_KINDS).default("story"),
  giver: z.string().default(""),
  at: z.string().default(""),
  requires: z.array(Gate).max(3).default([]),
  reward: z.number().int().min(0).max(5).default(0),
  rep: z.array(z.object({ faction: z.string(), n: z.number().int().min(-3).max(3) })).max(3).default([]),
  repeat: z.boolean().default(false),
  act: z.number().int().min(1).max(5).optional(),
});
export type Mission = z.infer<typeof Mission>;

export const Quest = z.object({
  id: Id,
  title: Text(50),
  desc: Text(200).default(""),
  main: z.boolean().default(false),
  auto: z.boolean().default(false),
  stages: z.array(QuestStage).min(1).max(QUEST_STAGES_MAX),
  rewards: z.array(Action).default([]),
  next: z.string().default(""),
  mission: Mission.optional(),
});
export type Quest = z.infer<typeof Quest>;

export const DialogueChoice = z.object({
  text: Text(80),
  next: z.string(),
  if: z.array(Cond).default([]),
  do: z.array(Action).default([]),
});
export type DialogueChoice = z.infer<typeof DialogueChoice>;

export const DialogueNode = z.object({
  id: Id,
  who: z.string(),
  text: Text(280),
  emote: z.enum(EMOTES).default("neutral"),
  next: z.string().default("end"),
  choices: z.array(DialogueChoice).max(4).default([]),
  do: z.array(Action).default([]),
});
export type DialogueNode = z.infer<typeof DialogueNode>;

export const Dialogue = z.object({
  id: Id,
  starts: z.array(z.object({ node: z.string(), if: z.array(Cond).default([]) })).min(1),
  nodes: z.array(DialogueNode).min(1).max(40),
});
export type Dialogue = z.infer<typeof Dialogue>;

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
    tick: z.array(BehaviorStep).default([]),
    every: z.number().min(0.1).max(30).default(1),
    transitions: z.array(BehaviorTransition).default([]),
  })).min(1).max(8),
});
export type Behavior = z.infer<typeof Behavior>;

export const Vehicle = z.object({
  id: Id,
  name: Text(40),
  kind: enumOf(VEHICLE_KINDS),
  look: LookRef,
  speed: Tier.default(3),
  handling: Tier.default(3),
  toughness: Tier.default(3),
  seats: z.number().int().min(1).max(4).default(2),
  weapon: z.string().default(""),
  siren: z.boolean().default(false),
  traffic: z.number().int().min(0).max(5).default(0),
  regions: z.array(z.string()).default([]),
  price: z.number().int().min(0).max(5).default(0),
});
export type Vehicle = z.infer<typeof Vehicle>;

export const Faction = z.object({
  id: Id,
  name: Text(40),
  kind: enumOf(FACTION_KINDS),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/).default("#8a8a8a"),
  members: z.array(z.string()).max(6).default([]),
  vehicles: z.array(z.string()).max(4).default([]),
  turf: z.array(z.string()).default([]),
  attitude: z.enum(["hostile", "neutral", "friendly"]).default("neutral"),
  ranks: z.array(z.object({
    stars: z.number().int().min(1).max(5),
    enemy: z.string(),
    vehicle: z.string().default(""),
  })).max(5).default([]),
  rivals: z.array(z.string()).default([]),
});
export type Faction = z.infer<typeof Faction>;

export const Ped = z.object({
  id: Id,
  name: Text(40).default(""),
  look: LookRef,
  regions: z.array(z.string()).default([]),
  lines: z.array(Text(100)).max(6).optional(),
  nerve: z.enum(["flee", "fight", "call"]).optional(),
});
export type Ped = z.infer<typeof Ped>;

export const Block = z.object({
  id: Id,
  name: Text(40),
  kind: enumOf(BLOCK_KINDS),
  look: LookRef,
  tool: enumOf(TOOL_KINDS).default("hand"),
  tier: z.number().int().min(0).max(5).default(0),
  hardness: Tier.default(2),
  drops: z.array(z.object({ item: z.string(), n: z.number().int().min(1).max(8).default(1) })).max(3).default([]),
  item: z.string().default(""),
  regions: z.array(z.string()).default([]),
  abundance: z.number().int().min(0).max(5).default(0),
  solid: z.boolean().default(true),
  light: z.boolean().default(false),
  object: enumOf(OBJECT_TYPES).optional(),
  grow: z.number().int().min(1).max(5).optional(),
});
export type Block = z.infer<typeof Block>;

export const Recipe = z.object({
  id: Id,
  item: z.string(),
  n: z.number().int().min(1).max(8).default(1),
  inputs: z.array(z.object({ item: z.string(), n: z.number().int().min(1).max(12) })).min(1).max(4),
  station: z.string().default(""),
  known: z.boolean().default(true),
});
export type Recipe = z.infer<typeof Recipe>;

export const Companion = z.object({
  npc: z.string(),
  role: enumOf(COMPANION_ROLES).default("fighter"),
  weapon: z.string().default(""),
  after: z.string().default(""),
});
export type Companion = z.infer<typeof Companion>;

export const SideJob = z.object({
  id: Id,
  name: Text(40),
  kind: enumOf(JOB_KINDS),
  vehicle: z.string().default(""),
  at: z.string().default(""),
  faction: z.string().default(""),
  target: z.string().default(""),
  item: z.string().default(""),
  pay: Tier.default(2),
  regions: z.array(z.string()).default([]),
});
export type SideJob = z.infer<typeof SideJob>;

export const Property = z.object({
  id: Id,
  name: Text(40),
  at: z.string(),
  price: Tier.default(3),
  income: z.number().int().min(0).max(5).default(0),
  safehouse: z.boolean().default(true),
  vehicle: z.string().default(""),
});
export type Property = z.infer<typeof Property>;

export const Creature = z.object({
  id: Id,
  name: Text(40),
  kind: enumOf(CREATURE_KINDS),
  look: LookRef,
  regions: z.array(z.string()).default([]),
  abundance: Tier.default(2),
  hp: Tier.default(1),
  drops: z.array(z.object({ item: z.string(), n: z.number().int().min(1).max(8).default(1) })).max(3).default([]),
  food: z.string().default(""),
  gives: z.string().default(""),
  vehicle: z.string().default(""),
  bite: z.number().int().min(0).max(5).default(0),
  night: z.boolean().default(false),
});
export type Creature = z.infer<typeof Creature>;

export const Act = z.object({
  title: Text(40),
  intro: Text(160).default(""),
});
export type Act = z.infer<typeof Act>;

export const Ending = z.object({
  id: Id,
  title: Text(50),
  text: Text(240),
  if: z.array(Cond).max(3).default([]),
  tone: z.enum(ENDING_TONES).optional(),
});
export type Ending = z.infer<typeof Ending>;

export const OpenWorld = z.object({
  family: enumOf(OPEN_FAMILIES),
  size: z.enum(["S", "M", "L"]).default("M"),
  home: z.string().default(""),
  clock: z.object({
    dayLength: Tier.default(3),
    startHour: z.number().int().min(0).max(23).default(9),
    nights: z.number().int().min(0).max(5).default(0),
    sleep: z.boolean().default(true),
  }).default({ dayLength: 3, startHour: 9, nights: 0, sleep: true }),
  wanted: z.object({
    faction: z.string().default(""),
    max: z.number().int().min(1).max(5).default(5),
    heat: Tier.default(3),
  }).default({ faction: "", max: 5, heat: 3 }),
  arsenal: z.boolean().default(false),
  startVehicle: z.string().default(""),
  deathCost: z.number().int().min(0).max(5).default(1),
  map: z.enum(["explore", "full"]).default("explore"),
  layout: z.enum(["land", "islands"]).optional(),
  explore: z.object({
    interiors: z.number().int().min(0).max(5).default(0),
    roofs: z.number().int().min(0).max(5).default(0),
    secrets: z.number().int().min(0).max(5).default(0),
    collectible: z.string().default(""),
    loot: z.array(z.string()).max(8).default([]),
  }).optional(),
  life: z.object({
    talk: z.boolean().default(true),
    rob: z.boolean().default(false),
    events: z.number().int().min(0).max(5).default(0),
    eventKinds: z.array(enumOf(WORLD_EVENTS)).max(9).default([]),
    companions: z.array(Companion).max(4).default([]),
  }).optional(),
  needs: z.object({
    hunger: z.number().int().min(0).max(5).default(0),
    warmth: z.number().int().min(0).max(5).default(0),
  }).optional(),
  story: z.object({
    acts: z.array(Act).max(5).default([]),
    endings: z.array(Ending).max(4).default([]),
    rival: z.string().default(""),
  }).optional(),
});
export type OpenWorld = z.infer<typeof OpenWorld>;

export const ChecklistItem = z.object({
  id: Id,
  text: Text(160),
  check: z.enum([
    "has_ability", "min_regions", "min_enemies", "has_boss", "boss_min_phases", "min_npcs",
    "has_objective", "min_quests", "has_choice", "has_shop", "has_upgrades", "uses_archetype",
    "uses_layout", "uses_weapon_kind", "has_item_kind", "min_dialogue_nodes", "has_waves", "fact_per_region", "makes_item", "text_per_item", "has_animals", "manual",
  ]),
  ref: z.string().default(""),
  n: z.number().default(0),
});
export type ChecklistItem = z.infer<typeof ChecklistItem>;

export const GEN_VERSION = 3;
export const GEN_ARENA_PYLONS = 2;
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

export const SIM_VERSION = 4;
export const SIM_BOSS_BODY = 2;
export const SIM_ESCAPE_ALIVE = 3;
export const SIM_DRIVE_FLOOR = 3;
export const SIM_DOOR_CLEAR = 3;
export const SIM_BOSS_CALM = 3;
export const SIM_STEP_VEHICLE = 3;
export const SIM_DEFEND = 3;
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
export const SIM_CLOCK_ANY_CAR = 4;
export const SIM_HAZARD_EASE = 4;

export const GameSpec = z.object({
  version: z.literal(SPEC_VERSION),
  meta: z.object({
    title: Text(60),
    tagline: Text(120),
    synopsis: Text(400),
    seed: z.number().int().min(0),
    view: z.enum(["side", "top"]),
    render: z.enum(["2d", "3d"]).default("2d"),
    tone: Text(80),
    minutes: z.number().min(2).max(60),
    difficulty: z.enum(["relaxed", "standard", "tough"]).default("standard"),
    gen: z.number().int().min(1).optional(),
    sim: z.number().int().min(1).optional(),
    mature: z.boolean().optional(),
    themes: z.array(z.enum(MATURE_THEMES)).optional(),
    camera: enumOf(CAMERA_MODES).optional(),
    runs: z.number().int().min(2).max(RUNS_MAX).optional(),
    hud: HudSpec.optional().catch(undefined),
    text: TextStyle.optional(),
    guidance: z.enum(GUIDANCE).optional(),
  }),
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
  start: z.string(),
  quests: z.array(Quest).default([]),
  dialogues: z.array(Dialogue).default([]),
  rules: z.array(Rule).default([]),
  behaviors: z.array(Behavior).default([]),
  vehicles: z.array(Vehicle).optional(),
  factions: z.array(Faction).optional(),
  peds: z.array(Ped).optional(),
  blocks: z.array(Block).optional(),
  recipes: z.array(Recipe).optional(),
  jobs: z.array(SideJob).max(8).optional(),
  properties: z.array(Property).max(8).optional(),
  creatures: z.array(Creature).max(10).optional(),
  open: OpenWorld.optional(),
  controls: ControlsSpec.optional().catch(undefined),
  feel: FeelSpec.optional().catch(undefined),
  signature: Signature.optional(),
  shape: Shape.optional(),
  scars: z.array(Scar).max(8).optional(),
  endings: z.array(Ending).min(2).max(5).optional(),
  progression: z.object({
    currency: z.string().default(""),
    xp: z.boolean().default(false),
    draft: z.array(z.string()).default([]),
  }).default({ currency: "", xp: false, draft: [] }),
  win: z.object({
    kind: z.enum(["quest", "boss", "flag", "survive"]),
    ref: z.string().default(""),
    n: z.number().default(0),
    text: Text(240),
  }),
  lose: z.object({
    death: z.enum(["respawn", "permadeath"]).default("respawn"),
    timeLimit: z.number().min(0).default(0),
    text: Text(240),
  }),
  text: z.object({
    goal: Text(200).default(""),
    intro: z.array(Text(200)).max(4).default([]),
    hints: z.array(z.object({ about: z.string(), text: Text(120) })).default([]),
  }),
});
export type GameSpec = z.infer<typeof GameSpec>;

export function parseSpec(json: unknown): GameSpec {
  return GameSpec.parse(json);
}

export const isOpenWorld = (spec: Pick<GameSpec, "open">): boolean => !!spec.open;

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
