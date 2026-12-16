/**
 * Genre recipes: the starting shape for each kind of game this runtime makes.
 *
 * Intake picks a genre; the design brief starts from its recipe and the pattern
 * cards it links, then bends both to the prompt. Every vocabulary id here is
 * typed against @gen/spec and checked by tests against the recipe's view (and,
 * for region plans, against the layout's view).
 */
import type {
  AbilityId, AimMode, BeatId, BlockKind, BossMovement, BossPattern, DistrictStyle, EnemyArchetype, FactionKind, LayoutId,
  LightingId, MissionKind, MusicMood, ObjectiveType, OpenFamily, PoiKind, ToolKind, UpgradeStat, VehicleKind, WeaponKind,
  WeatherId,
} from "@gen/spec";
import { GENRES, type GenreId } from "./genre_ids";

export { GENRES, type GenreId } from "./genre_ids";

export interface RegionPlan {
  /** What this region does in the game: "tutorial stage", "dungeon", "finale arena". */
  role: string;
  layout: LayoutId;
  size: "S" | "M" | "L";
  difficulty: number;
  beats: BeatId[];
}

export interface EnemyMix {
  name: string;
  /** Archetypes, highest weight first. */
  archetypes: EnemyArchetype[];
  why: string;
}

/**
 * The open-world part of a recipe (docs/OPENWORLD.md). Present only on the
 * open-world genres; its ids may be open-world vocabulary that is not enabled
 * yet (validated with `open` in vocab_check).
 */
export interface OpenRecipe {
  family: OpenFamily;
  /** District count and how to lay them out. */
  districts: string;
  styles: DistrictStyle[];
  /** Point-of-interest kinds a world of this family usually has. */
  pois: PoiKind[];
  vehicles: VehicleKind[];
  factions: FactionKind[];
  /** Block kinds and tool kinds of the survival ladder (survival and both). */
  blocks: BlockKind[];
  tools: ToolKind[];
  /** Story missions in order: kind, then what it asks and what it opens. */
  missions: { kind: MissionKind; shape: string }[];
  /** Side activities worth offering. */
  activities: string[];
  /** Day and night, wanted level and money in one or two sentences. */
  systems: string;
}

export interface GenreRecipe {
  id: GenreId;
  name: string;
  view: "side" | "top" | "any";
  /** The experience in two or three sentences. */
  summary: string;
  player: {
    /** Abilities at the start. */
    start: AbilityId[];
    /** Abilities granted during play, in order. */
    earned: AbilityId[];
    weapons: WeaponKind[];
    aim: AimMode;
    hp: number;
    speed: number;
    /** Side view only. */
    jump?: number;
    note: string;
  };
  regions: {
    count: [number, number];
    note: string;
    /** Example plan, in play order. */
    plan: RegionPlan[];
  };
  enemyMixes: EnemyMix[];
  boss: {
    movement: BossMovement[];
    /** Patterns per phase, first phase first. */
    phases: BossPattern[][];
    note: string;
  };
  progression: {
    abilityItems: boolean;
    xp: boolean;
    shop: boolean;
    currency: boolean;
    /** Upgrade stats worth offering, for drafts, shops or quest rewards. */
    upgrades: UpgradeStat[];
    note: string;
  };
  quests: {
    objectives: ObjectiveType[];
    shapes: string[];
  };
  minutes: [number, number];
  difficulty: "relaxed" | "standard" | "tough";
  death: "respawn" | "permadeath";
  health: "hearts" | "bar";
  music: { title: MusicMood; explore: MusicMood; combat: MusicMood; boss: MusicMood };
  lighting: LightingId[];
  weather: WeatherId[];
  pitfalls: string[];
  /** Pattern card tags to retrieve with. */
  tags: string[];
  /** Pattern cards that matter most for this genre. */
  cards: string[];
  /** Open-world genres only. */
  open?: OpenRecipe;
}

export const GENRE_RECIPES: readonly GenreRecipe[] = [
  /* ----------------------------------------------------- action platformer */
  {
    id: "action_platformer",
    name: "Action platformer",
    view: "side",
    summary:
      "Run, jump and fight through a handful of distinct stages toward a boss. Movement is the joy, combat punctuates it, and each stage is built around one idea. Short, bright and readable.",
    player: {
      start: ["wall_jump"],
      earned: ["dash", "double_jump"],
      weapons: ["melee_swing", "ranged_shot"],
      aim: "facing",
      hp: 3,
      speed: 3,
      jump: 3,
      note: "A three-hit melee_swing primary (speed 4) and a weak ranged secondary. Grant dash in region one's treasure so it opens region two.",
    },
    regions: {
      count: [3, 5],
      note: "Alternate horizontal and vertical stages; end on an arena.",
      plan: [
        { role: "opening stage", layout: "side_linear", size: "M", difficulty: 2, beats: ["intro", "npc", "platforming", "gauntlet", "secret", "rest", "treasure", "teach", "exit"] },
        { role: "climb", layout: "side_vertical", size: "M", difficulty: 4, beats: ["intro", "vertical", "hazards", "rest", "moving_platforms", "miniboss", "treasure", "exit"] },
        { role: "fortress", layout: "side_linear", size: "M", difficulty: 6, beats: ["intro", "gauntlet", "hazards", "secret", "rest", "platforming", "ambush", "key_door", "exit"] },
        { role: "boss summit", layout: "side_arena", size: "S", difficulty: 7, beats: ["rest", "boss", "landmark"] },
      ],
    },
    enemyMixes: [
      { name: "opening", archetypes: ["walker", "flyer"], why: "A slow ground threat to learn attacking and a wave-moving flyer that makes jumps interesting." },
      { name: "middle", archetypes: ["walker", "shooter", "charger"], why: "Presser, zoner and a charger whose tell teaches the dash." },
      { name: "late", archetypes: ["brute", "flyer", "lobber", "shielded"], why: "A heavy, an air threat and lobbed area denial; shielded rewards the stomp or dash behind." },
    ],
    boss: {
      movement: ["stalk", "hover"],
      phases: [["sweep_melee", "fan", "charge"], ["slam", "rain", "summon", "dash_combo"]],
      note: "Each phase has one attack to jump (slam, spikes), one to dash (charge, dash_combo) and one to read (rain, fan).",
    },
    progression: {
      abilityItems: true, xp: false, shop: false, currency: false,
      upgrades: ["max_hp", "damage"],
      note: "Abilities are the progression. A collectible side quest can grant max_hp.",
    },
    quests: { objectives: ["talk", "reach", "collect", "defeat", "activate"], shapes: ["Main: talk, reach, collect key, defeat boss, activate the goal.", "Side: collect five collectibles for an upgrade."] },
    minutes: [8, 15],
    difficulty: "standard",
    death: "respawn",
    health: "hearts",
    music: { title: "melancholy", explore: "adventurous", combat: "tense", boss: "epic" },
    lighting: ["day", "dusk", "night"],
    weather: ["leaves", "snow", "embers"],
    pitfalls: [
      "Every stage the same beat list.",
      "Granting an ability in the last region where it cannot be used.",
      "Shooters at the top of long climbs.",
    ],
    tags: ["movement", "platforming", "teach_test_twist", "boss", "abilities"],
    cards: ["jumps_inside_the_envelope", "one_idea_per_stage", "dash_as_the_core_verb", "teach_test_twist", "side_boss_asks_jump_questions", "region_identity", "level_one_teaches_silently"],
  },

  /* -------------------------------------------------- precision platformer */
  {
    id: "precision_platformer",
    name: "Precision platformer",
    view: "side",
    summary:
      "Tight, demanding jumps in short rooms with instant retries. Few or no enemies; hazards and movement are the challenge. The thrill is mastery and the relief of a checkpoint.",
    player: {
      start: ["wall_jump", "dash"],
      earned: ["double_jump"],
      weapons: ["none"],
      aim: "facing",
      hp: 1,
      speed: 4,
      jump: 3,
      note: "No weapon, or a weak melee_swing for breaking crates. Low hp is fine because checkpoints are frequent; never lower speed or jump to raise difficulty.",
    },
    regions: {
      count: [3, 5],
      note: "Many short segments, each with a rest. Each region introduces one hazard or object.",
      plan: [
        { role: "first steps", layout: "side_linear", size: "S", difficulty: 2, beats: ["intro", "teach", "platforming", "rest", "hazards", "secret", "exit"] },
        { role: "moving parts", layout: "side_linear", size: "M", difficulty: 4, beats: ["intro", "moving_platforms", "rest", "hazards", "moving_platforms", "rest", "secret", "platforming", "exit"] },
        { role: "the climb", layout: "side_vertical", size: "M", difficulty: 6, beats: ["intro", "vertical", "rest", "hazards", "vertical", "rest", "secret", "vertical", "landmark"] },
        { role: "gauntlet finale", layout: "side_linear", size: "M", difficulty: 8, beats: ["intro", "platforming", "rest", "moving_platforms", "rest", "hazards", "rest", "landmark"] },
      ],
    },
    enemyMixes: [
      { name: "obstacles", archetypes: ["turret", "flyer"], why: "Rhythmic hazards to read, not fights. Keep flyers slow and few." },
    ],
    boss: {
      movement: ["patrol", "hover"],
      phases: [["spikes", "charge"], ["laser_sweep", "wall", "spikes"]],
      note: "Optional. If used, a chase-like boss whose attacks are dodged by movement alone.",
    },
    progression: {
      abilityItems: true, xp: false, shop: false, currency: false,
      upgrades: ["dash_cooldown"],
      note: "Collectibles in secrets are the optional challenge layer; they can unlock an extra ending line.",
    },
    quests: { objectives: ["reach", "collect"], shapes: ["Main: reach the summit landmark.", "Side: collect the hidden collectibles."] },
    minutes: [6, 15],
    difficulty: "tough",
    death: "respawn",
    health: "hearts",
    music: { title: "melancholy", explore: "adventurous", combat: "tense", boss: "frantic" },
    lighting: ["day", "dusk", "night"],
    weather: ["snow", "petals", "dust"],
    pitfalls: [
      "Long stretches without a rest beat.",
      "Enemies with knockback over pits.",
      "Required jumps at the edge of the envelope.",
    ],
    tags: ["movement", "platforming", "difficulty", "hazards"],
    cards: ["jumps_inside_the_envelope", "checkpoints_respect_time", "wall_jump_climbs", "turret_rhythm_lanes", "one_idea_per_stage", "vertical_payoff"],
  },

  /* --------------------------------------------------------- metroidvania */
  {
    id: "metroidvania_lite",
    name: "Metroidvania-lite",
    view: "side",
    summary:
      "A connected world of chambers where new abilities open paths you saw earlier. Exploration, backtracking with shortcuts, and a sense of a place that grows as you grow.",
    player: {
      start: ["dash"],
      earned: ["wall_jump", "double_jump", "ground_pound"],
      weapons: ["melee_swing", "ranged_charge"],
      aim: "facing",
      hp: 3,
      speed: 3,
      jump: 3,
      note: "Each earned ability opens a gate and answers an enemy (ground_pound for brutes and shields, double_jump for slams).",
    },
    regions: {
      count: [3, 6],
      note: "A hub with spokes; each spoke holds one ability and a miniboss; the finale is gated by all of them.",
      plan: [
        { role: "hub", layout: "side_hub", size: "L", difficulty: 2, beats: ["intro", "npc", "platforming", "secret", "rest", "landmark", "treasure", "teach", "exit"] },
        { role: "spoke one", layout: "side_hub", size: "M", difficulty: 4, beats: ["intro", "gauntlet", "vertical", "rest", "miniboss", "treasure", "teach", "secret", "exit"] },
        { role: "spoke two", layout: "side_vertical", size: "M", difficulty: 5, beats: ["intro", "vertical", "hazards", "rest", "ambush", "treasure", "teach", "secret", "exit"] },
        { role: "deep core", layout: "side_hub", size: "M", difficulty: 7, beats: ["intro", "gauntlet", "key_door", "hazards", "rest", "secret", "exit"] },
        { role: "throne", layout: "side_arena", size: "S", difficulty: 8, beats: ["rest", "boss"] },
      ],
    },
    enemyMixes: [
      { name: "hub", archetypes: ["walker", "flyer", "hopper"], why: "Gentle, readable, good for learning the space." },
      { name: "spokes", archetypes: ["chaser", "shooter", "ambusher", "shielded"], why: "Each spoke adds one new question; ambushers suit dark corners, shielded tests the new ability." },
      { name: "core", archetypes: ["brute", "teleporter", "lobber", "spawner"], why: "Late disruptors once everything else is mastered." },
    ],
    boss: {
      movement: ["stalk", "patrol", "hover"],
      phases: [["sweep_melee", "aimed_burst", "charge"], ["leap", "spikes", "summon"], ["dash_combo", "slam", "laser_sweep", "enrage"]],
      note: "The final boss uses one attack per spoke, dodged with that spoke's ability.",
    },
    progression: {
      abilityItems: true, xp: false, shop: true, currency: true,
      upgrades: ["max_hp", "damage", "dash_cooldown", "armor"],
      note: "Upgrade items hidden behind ability gates; a hub shop for heals and one weapon.",
    },
    quests: { objectives: ["reach", "defeat", "collect", "talk", "activate"], shapes: ["Main: find each ability, defeat each miniboss, open the throne.", "Side: an NPC who moves through the world and comments on what you found."] },
    minutes: [15, 30],
    difficulty: "standard",
    death: "respawn",
    health: "hearts",
    music: { title: "mysterious", explore: "mysterious", combat: "tense", boss: "epic" },
    lighting: ["dusk", "dark", "night", "eerie"],
    weather: ["spores", "dust", "fog"],
    pitfalls: [
      "Gates with nothing worth having behind them.",
      "Abilities that only open their one gate.",
      "No shortcuts, so backtracking is a slog.",
    ],
    tags: ["gating", "backtracking", "abilities", "secrets", "exploration"],
    cards: ["see_the_gate_before_the_key", "hub_and_spokes", "shortcuts_unlock_backwards", "ability_is_also_a_weapon", "secrets_reward_curiosity", "final_boss_callbacks", "npcs_change_with_progress"],
  },

  /* ----------------------------------------------------------- run and gun */
  {
    id: "run_and_gun",
    name: "Run and gun",
    view: "side",
    summary:
      "Charge forward shooting everything, through stages that throw enemies on a rhythm and end in spectacular bosses. Momentum, power spikes and big set pieces.",
    player: {
      start: ["dash", "double_jump"],
      earned: [],
      weapons: ["ranged_shot", "thrown_bomb", "ranged_charge"],
      aim: "facing",
      hp: 2,
      speed: 4,
      jump: 3,
      note: "Fast ranged_shot primary (speed 4). Weapon items mid-stage are the progression: a spread shot, a piercing shot.",
    },
    regions: {
      count: [3, 4],
      note: "Every region ends in a miniboss or boss.",
      plan: [
        { role: "assault", layout: "side_linear", size: "M", difficulty: 2, beats: ["intro", "gauntlet", "hazards", "treasure", "gauntlet", "rest", "miniboss", "exit"] },
        { role: "factory", layout: "side_linear", size: "M", difficulty: 5, beats: ["intro", "gauntlet", "moving_platforms", "ambush", "rest", "treasure", "gauntlet", "miniboss", "exit"] },
        { role: "climb", layout: "side_vertical", size: "M", difficulty: 6, beats: ["intro", "vertical", "gauntlet", "rest", "hazards", "vertical", "exit"] },
        { role: "final machine", layout: "side_arena", size: "S", difficulty: 8, beats: ["rest", "boss"] },
      ],
    },
    enemyMixes: [
      { name: "infantry", archetypes: ["walker", "chaser", "flyer"], why: "Fodder that flows in steadily for the shooting rhythm." },
      { name: "emplacements", archetypes: ["walker", "turret", "lobber", "exploder"], why: "Fixed guns and lobbed shells force movement; exploders punish standing still." },
      { name: "elite", archetypes: ["chaser", "brute", "sniper", "flyer"], why: "A tough brute and a sniper's laser sight add priority decisions mid-charge." },
    ],
    boss: {
      movement: ["stationary", "patrol"],
      phases: [["fan", "aimed_burst", "summon"], ["rain", "laser_sweep", "spikes"], ["wall", "spiral", "charge", "enrage"]],
      note: "Big machines or beasts; stationary bosses fill the arena with patterns, patrol bosses sweep it.",
    },
    progression: {
      abilityItems: false, xp: false, shop: false, currency: false,
      upgrades: ["attack_speed", "projectile_count"],
      note: "Weapon items in treasure beats halfway through each stage.",
    },
    quests: { objectives: ["reach", "defeat"], shapes: ["Main: defeat each stage's boss.", "Optional: rescue n captives (collect) for a better ending."] },
    minutes: [6, 12],
    difficulty: "tough",
    death: "respawn",
    health: "hearts",
    music: { title: "tense", explore: "adventurous", combat: "frantic", boss: "epic" },
    lighting: ["day", "dusk", "interior"],
    weather: ["embers", "storm", "dust"],
    pitfalls: ["Puzzles and long dialogue stalling momentum.", "Weapon pickups right before exits.", "Too many ranged enemies at once."],
    tags: ["run_and_gun", "combat", "weapons", "boss"],
    cards: ["run_and_gun_forward_pressure", "guns_with_personality", "enemy_roles_triangle", "flyers_own_the_air", "fairness_is_readability", "movement_shapes_the_arena"],
  },

  /* ------------------------------------------------ top-down action adventure */
  {
    id: "top_down_adventure",
    name: "Top-down action adventure",
    view: "top",
    summary:
      "A town, an overworld and a dungeon or two: talk to people, explore for secrets, find the tool that opens the next place, and beat the boss below. The classic adventure loop.",
    player: {
      start: ["dash"],
      earned: ["light", "swim"],
      weapons: ["melee_swing", "boomerang", "thrown_bomb"],
      aim: "facing",
      hp: 3,
      speed: 3,
      note: "Two-hit melee_swing primary; a boomerang or thrown_bomb found in the first dungeon. twin_stick aim suits a ranged-heavy hero.",
    },
    regions: {
      count: [3, 6],
      note: "Town, overworld, dungeon; repeat overworld and dungeon for longer games.",
      plan: [
        { role: "home town", layout: "top_town", size: "S", difficulty: 1, beats: ["intro", "npc", "shop", "npc", "rest", "exit"] },
        { role: "wilds", layout: "top_overworld", size: "L", difficulty: 3, beats: ["intro", "ambush", "npc", "secret", "landmark", "rest", "miniboss", "treasure", "exit"] },
        { role: "first dungeon", layout: "top_dungeon", size: "M", difficulty: 5, beats: ["intro", "combat_room", "puzzle", "treasure", "key_door", "combat_room", "treasure", "rest", "boss"] },
        { role: "far shore", layout: "top_overworld", size: "M", difficulty: 6, beats: ["intro", "npc", "combat_room", "secret", "landmark", "rest", "exit"] },
        { role: "final dungeon", layout: "top_dungeon", size: "M", difficulty: 8, beats: ["intro", "combat_room", "maze", "puzzle", "key_door", "miniboss", "treasure", "rest", "boss"] },
      ],
    },
    enemyMixes: [
      { name: "wilds", archetypes: ["hopper", "ambusher", "flyer"], why: "Readable hops, a foreshadowed ambush, and an air threat." },
      { name: "dungeon", archetypes: ["chaser", "shooter", "spawner", "brute"], why: "Presser, zoner, a priority target and a heavy elite." },
      { name: "late", archetypes: ["shielded", "lobber", "teleporter", "guard"], why: "Shields test the dungeon tool; teleporters arrive late." },
    ],
    boss: {
      movement: ["hover", "stalk", "orbit"],
      phases: [["fan", "ring", "summon"], ["spiral", "leap", "rain"], ["wall", "teleport_strike", "ring", "enrage"]],
      note: "Each dungeon boss tests that dungeon's treasure; a shield_phase whose pylons need the new tool is ideal.",
    },
    progression: {
      abilityItems: true, xp: false, shop: true, currency: true,
      upgrades: ["max_hp", "damage", "armor"],
      note: "Dungeon treasures are tools; shop sells heals and one weapon; side quests give max_hp.",
    },
    quests: { objectives: ["talk", "deliver", "reach", "collect", "defeat", "choice"], shapes: ["Main: talk, reach the wilds, find the dungeon key, defeat the boss, return.", "Side: a delivery errand that reveals a character.", "Side: a choice that echoes in the ending."] },
    minutes: [12, 25],
    difficulty: "standard",
    death: "respawn",
    health: "hearts",
    music: { title: "adventurous", explore: "adventurous", combat: "tense", boss: "epic" },
    lighting: ["day", "dusk", "dark"],
    weather: ["leaves", "fireflies", "fog", "dust"],
    pitfalls: ["Overworlds that are just corridors.", "A dungeon treasure never needed in its own dungeon.", "Town NPCs with no wants."],
    tags: ["dungeon", "exploration", "quests", "town", "boss"],
    cards: ["dungeon_lock_and_key_loop", "dungeon_treasure_is_the_answer", "town_with_a_heartbeat", "overworld_density", "errand_with_a_story", "top_down_roll_rhythm", "boss_exams_the_region"],
  },

  /* --------------------------------------------------------- dungeon crawler */
  {
    id: "dungeon_crawler",
    name: "Dungeon crawler",
    view: "top",
    summary:
      "Descend through linked dungeons of locked doors, keys, puzzles and fights, by torchlight. The pleasure is mapping the place in your head and opening it up room by room.",
    player: {
      start: ["dash", "light"],
      earned: ["shield_block"],
      weapons: ["melee_swing", "thrown_bomb", "ranged_shot"],
      aim: "facing",
      hp: 3,
      speed: 3,
      note: "Melee primary, bombs or a bow as the dungeon tool.",
    },
    regions: {
      count: [2, 4],
      note: "Each floor a top_dungeon with its own keys, treasure and boss or miniboss.",
      plan: [
        { role: "upper halls", layout: "top_dungeon", size: "M", difficulty: 3, beats: ["intro", "combat_room", "puzzle", "treasure", "key_door", "combat_room", "secret", "rest", "miniboss", "exit"] },
        { role: "flooded crypts", layout: "top_dungeon", size: "M", difficulty: 5, beats: ["intro", "maze", "combat_room", "treasure", "key_door", "npc", "puzzle", "rest", "boss", "exit"] },
        { role: "the deep", layout: "top_dungeon", size: "L", difficulty: 8, beats: ["intro", "combat_room", "puzzle", "key_door", "choice", "combat_room", "shop", "treasure", "miniboss", "rest", "boss"] },
      ],
    },
    enemyMixes: [
      { name: "halls", archetypes: ["chaser", "hopper", "shooter"], why: "Clean archetypes to learn in small rooms." },
      { name: "crypts", archetypes: ["ambusher", "spawner", "lobber", "shielded"], why: "Darkness hides ambushers; the spawner is the room's priority." },
      { name: "deep", archetypes: ["brute", "healer", "teleporter", "guard"], why: "A heavy protected by a healer; guards hold treasure rooms." },
    ],
    boss: {
      movement: ["stalk", "stationary"],
      phases: [["sweep_melee", "aimed_burst", "summon"], ["shield_phase", "ring"], ["slam", "bomb_lob", "dash_combo", "enrage"]],
      note: "Shield phases with pylons fit dungeons well; use the floor's tool to reach them.",
    },
    progression: {
      abilityItems: true, xp: false, shop: true, currency: true,
      upgrades: ["max_hp", "damage", "armor", "luck"],
      note: "Gold from breakables and enemies; a shop on the deepest floor; upgrade items in secrets.",
    },
    quests: { objectives: ["collect", "activate", "defeat", "reach"], shapes: ["Main: find the floor key, light the torches, defeat the warden, descend.", "Side: recover lost items for a trapped ghost (deliver)."] },
    minutes: [12, 25],
    difficulty: "standard",
    death: "respawn",
    health: "hearts",
    music: { title: "mysterious", explore: "eerie", combat: "tense", boss: "epic" },
    lighting: ["dark", "interior", "eerie"],
    weather: ["dust", "spores", "none"],
    pitfalls: ["Every room a fight.", "Keys right in front of their doors.", "Dark floors without the light ability."],
    tags: ["dungeon", "keys", "puzzle", "lighting", "gating"],
    cards: ["dungeon_lock_and_key_loop", "room_variety_menu", "puzzle_room_grammar", "light_in_the_dark", "priority_targets", "shield_phase_breather"],
  },

  /* ---------------------------------------------------- roguelite chambers */
  {
    id: "roguelite_chambers",
    name: "Roguelite chambers",
    view: "top",
    summary:
      "A run through chained combat chambers, choosing an upgrade on each level-up, building toward a style. Death ends the run and the next starts from the beginning in the same rooms; runs are short so the next one starts with a grin.",
    player: {
      start: ["dash"],
      earned: [],
      weapons: ["melee_swing", "ranged_shot", "thrown_bomb"],
      aim: "twin_stick",
      hp: 3,
      speed: 4,
      note: "A satisfying primary and a special on a cooldown. Everything else comes from the draft.",
    },
    regions: {
      count: [3, 4],
      note: "One top_chambers region per biome; the last ends in the boss.",
      plan: [
        { role: "floor one", layout: "top_chambers", size: "M", difficulty: 2, beats: ["intro", "combat_room", "treasure", "combat_room", "choice", "combat_room", "rest", "miniboss", "exit"] },
        { role: "floor two", layout: "top_chambers", size: "M", difficulty: 5, beats: ["intro", "combat_room", "choice", "combat_room", "shop", "combat_room", "treasure", "rest", "miniboss", "exit"] },
        { role: "floor three", layout: "top_chambers", size: "M", difficulty: 8, beats: ["intro", "combat_room", "choice", "combat_room", "treasure", "combat_room", "shop", "rest", "boss"] },
      ],
    },
    enemyMixes: [
      { name: "floor one", archetypes: ["chaser", "hopper"], why: "Two simple types so a fresh run warms up fast." },
      { name: "floor two", archetypes: ["chaser", "lobber", "spawner", "shooter"], why: "A zoner and a priority target change the question." },
      { name: "floor three", archetypes: ["brute", "swarm", "teleporter", "exploder", "orbiter"], why: "Heavy among light, plus disruptors that test the finished build." },
    ],
    boss: {
      movement: ["stalk", "orbit", "hover"],
      phases: [["charge", "fan", "sweep_melee"], ["ring", "summon", "leap"], ["dash_combo", "spiral", "enrage"]],
      note: "One run boss with three phases; each floor's miniboss is a tough version of that floor's new archetype.",
    },
    progression: {
      abilityItems: false, xp: true, shop: true, currency: true,
      upgrades: ["damage", "attack_speed", "projectile_count", "pierce", "area", "crit", "lifesteal", "dash_cooldown", "max_hp", "luck"],
      note: "XP drafts of three from families that combine; currency for heals and a weapon in shops.",
    },
    quests: { objectives: ["defeat", "clear", "reach"], shapes: ["Main: defeat the boss at the bottom.", "Optional: clear a floor without healing (flag via rule) for a bonus line."] },
    minutes: [8, 15],
    difficulty: "standard",
    death: "permadeath",
    health: "bar",
    music: { title: "tense", explore: "tense", combat: "frantic", boss: "epic" },
    lighting: ["interior", "dusk", "eerie"],
    weather: ["embers", "dust", "none"],
    pitfalls: ["Flat stat upgrades from one family.", "Permadeath on a long run.", "Full heals after every chamber."],
    tags: ["roguelite", "draft", "structure", "risk_reward"],
    cards: ["chamber_run_rhythm", "draft_for_synergy", "run_variety_from_mix", "heal_economy_in_runs", "risky_shortcut_choice", "top_down_roll_rhythm"],
  },

  /* --------------------------------------------------------- survivor arena */
  {
    id: "survivor_arena",
    name: "Survivor arena",
    view: "any",
    summary:
      "Survive escalating hordes in an open arena while your weapons fire on their own. Level up, pick upgrades, and grow from fragile to a screen-filling storm. Movement is your only input and your whole defence.",
    player: {
      start: [],
      earned: ["magnet"],
      weapons: ["auto_shot", "orbit", "aura"],
      aim: "auto",
      hp: 3,
      speed: 3,
      note: "Automatic weapons only. A second automatic weapon arrives mid-run as a weapon item or wave reward.",
    },
    regions: {
      count: [1, 2],
      note: "One big arena (top_arena, or side_arena in side view); optionally a second for the finale.",
      plan: [
        { role: "the arena (top)", layout: "top_arena", size: "L", difficulty: 3, beats: ["intro", "waves", "boss"] },
        { role: "the arena (side)", layout: "side_arena", size: "L", difficulty: 3, beats: ["intro", "waves", "boss"] },
      ],
    },
    enemyMixes: [
      { name: "horde", archetypes: ["swarm", "chaser", "walker"], why: "Masses of weak units that the build mows down." },
      { name: "escalation", archetypes: ["swarm", "exploder", "shooter", "brute", "spawner"], why: "Introduced wave by wave with rules: exploders keep you moving, a brute elite at the midpoint." },
    ],
    boss: {
      movement: ["stalk", "orbit"],
      phases: [["charge", "summon", "ring"], ["slam", "charge", "enrage"]],
      note: "Patterns readable inside a crowd; summon swarms.",
    },
    progression: {
      abilityItems: false, xp: true, shop: false, currency: false,
      upgrades: ["projectile_count", "area", "attack_speed", "damage", "pickup_range", "move_speed", "max_hp", "regen", "lifesteal", "xp_gain", "pierce", "crit"],
      note: "Ten or more upgrades in the draft; the build is the game. Experience comes from each defeated enemy, never from an item; magnet and pickup_range only with heal drops.",
    },
    quests: { objectives: ["survive", "defeat"], shapes: ["Main: survive n waves, then defeat the boss."] },
    minutes: [8, 15],
    difficulty: "standard",
    death: "permadeath",
    health: "bar",
    music: { title: "tense", explore: "frantic", combat: "frantic", boss: "epic" },
    lighting: ["night", "dusk", "eerie"],
    weather: ["embers", "spores", "none"],
    pitfalls: ["Manual aim.", "A mix that never changes.", "Granting magnet at the start.", "Magnet or pickup_range with no heal drops: experience is not a pickup.", "An item said to give experience or fill a level bar."],
    tags: ["survivor", "waves", "draft", "progression"],
    cards: ["survivor_power_curve", "wave_escalation_script", "greed_and_pickup_pull", "survivor_elite_interrupts", "draft_for_synergy", "brute_and_swarm"],
  },

  /* ------------------------------------------------------ twin-stick shooter */
  {
    id: "twin_stick_shooter",
    name: "Twin-stick shooter",
    view: "top",
    summary:
      "Move with one hand, aim with the other: kite, circle and blast through rooms of enemies with distinct preferred ranges. Dodge rolls through bullet patterns and guns that each change how you play.",
    player: {
      start: ["dash"],
      earned: [],
      weapons: ["ranged_shot", "ranged_charge", "thrown_bomb"],
      aim: "twin_stick",
      hp: 3,
      speed: 4,
      note: "ranged_shot primary (speed 4); new guns as weapon items in treasure and shops.",
    },
    regions: {
      count: [2, 4],
      note: "Arenas and chamber chains; end with a bullet-pattern boss.",
      plan: [
        { role: "outskirts", layout: "top_chambers", size: "M", difficulty: 2, beats: ["intro", "combat_room", "treasure", "combat_room", "waves", "rest", "exit"] },
        { role: "complex", layout: "top_dungeon", size: "M", difficulty: 5, beats: ["intro", "combat_room", "key_door", "combat_room", "shop", "treasure", "miniboss", "exit"] },
        { role: "core", layout: "top_arena", size: "M", difficulty: 7, beats: ["intro", "waves", "rest", "boss"] },
      ],
    },
    enemyMixes: [
      { name: "close and far", archetypes: ["chaser", "shooter", "exploder"], why: "Different preferred ranges keep the player adjusting distance." },
      { name: "pattern", archetypes: ["orbiter", "turret", "hopper", "sniper"], why: "Circling and fixed patterns to thread through; one sniper to break line of sight." },
    ],
    boss: {
      movement: ["hover", "stationary", "orbit"],
      phases: [["fan", "aimed_burst"], ["ring", "wall", "summon"], ["spiral", "aimed_burst", "laser_sweep"]],
      note: "Density, not damage: pattern power 2 to 3.",
    },
    progression: {
      abilityItems: false, xp: false, shop: true, currency: true,
      upgrades: ["damage", "attack_speed", "projectile_count", "pierce", "dash_cooldown", "max_hp"],
      note: "Guns are the progression; currency buys guns and heals. Can switch on xp drafts for a run-based variant.",
    },
    quests: { objectives: ["clear", "defeat", "survive"], shapes: ["Main: clear each sector and defeat the core."] },
    minutes: [8, 15],
    difficulty: "standard",
    death: "respawn",
    health: "hearts",
    music: { title: "mechanical", explore: "tense", combat: "frantic", boss: "epic" },
    lighting: ["night", "interior", "dark"],
    weather: ["none", "dust", "storm"],
    pitfalls: ["All-melee or all-ranged enemies.", "Guns that differ only in damage.", "High-power dense patterns."],
    tags: ["twin_stick", "weapons", "bullet_patterns", "combat"],
    cards: ["twin_stick_spacing", "guns_with_personality", "bullet_bosses_top_down", "snipers_and_cover", "enemy_roles_triangle", "fairness_is_readability"],
  },

  /* --------------------------------------------------------------- boss rush */
  {
    id: "boss_rush",
    name: "Boss rush",
    view: "any",
    summary:
      "A sequence of handcrafted duels, each boss a different dance. Short breathers between, an upgrade after each win, and a finale that remixes them all.",
    player: {
      start: ["dash"],
      earned: [],
      weapons: ["melee_swing", "ranged_shot", "ranged_charge"],
      aim: "facing",
      hp: 3,
      speed: 4,
      note: "In top view twin_stick aim is good; in side view add double_jump to the start.",
    },
    regions: {
      count: [3, 6],
      note: "A small hub (optional) and one arena per boss, connected by boss gates.",
      plan: [
        { role: "antechamber (top)", layout: "top_town", size: "S", difficulty: 1, beats: ["intro", "npc", "rest", "exit"] },
        { role: "duelist arena (top)", layout: "top_arena", size: "S", difficulty: 3, beats: ["rest", "boss", "exit"] },
        { role: "bullet artist arena (top)", layout: "top_arena", size: "M", difficulty: 5, beats: ["rest", "boss", "exit"] },
        { role: "finale (top)", layout: "top_arena", size: "M", difficulty: 8, beats: ["rest", "boss"] },
        { role: "antechamber (side)", layout: "side_hub", size: "S", difficulty: 1, beats: ["intro", "npc", "rest", "exit"] },
        { role: "duelist arena (side)", layout: "side_arena", size: "S", difficulty: 3, beats: ["rest", "boss", "exit"] },
        { role: "giant arena (side)", layout: "side_arena", size: "M", difficulty: 5, beats: ["rest", "boss", "exit"] },
        { role: "finale (side)", layout: "side_arena", size: "M", difficulty: 8, beats: ["rest", "boss"] },
      ],
    },
    enemyMixes: [
      { name: "adds", archetypes: ["swarm", "walker", "flyer"], why: "Only as boss summons: weak, quick to kill, sometimes dropping heals." },
    ],
    boss: {
      movement: ["stalk", "stationary", "hover", "flee", "orbit", "patrol"],
      phases: [["sweep_melee", "dash_combo", "teleport_strike"], ["ring", "spiral", "wall", "summon"], ["slam", "spikes", "rain", "shield_phase"], ["charge", "laser_sweep", "aimed_burst", "enrage"]],
      note: "These rows are signature sets, one per boss (duelist, bullet artist, giant, commander); the finale takes one from each.",
    },
    progression: {
      abilityItems: false, xp: false, shop: false, currency: false,
      upgrades: ["max_hp", "damage", "attack_speed", "dash_cooldown", "armor"],
      note: "A grant_upgrade rule on each boss_defeated, or a short draft after each win.",
    },
    quests: { objectives: ["defeat"], shapes: ["Main: defeat each boss in turn."] },
    minutes: [8, 15],
    difficulty: "tough",
    death: "respawn",
    health: "bar",
    music: { title: "tense", explore: "mysterious", combat: "tense", boss: "epic" },
    lighting: ["dusk", "night", "interior"],
    weather: ["embers", "storm", "petals"],
    pitfalls: ["Bosses that all move and attack alike.", "No rest before each fight.", "A finale of all-new attacks."],
    tags: ["boss", "phases", "structure", "variety"],
    cards: ["boss_rush_variety", "boss_three_act_phases", "commit_and_punish_windows", "movement_shapes_the_arena", "boss_voice_in_three_lines", "checkpoints_respect_time"],
  },

  /* --------------------------------------------------------- story adventure */
  {
    id: "story_adventure",
    name: "Story adventure",
    view: "any",
    summary:
      "Characters, conversations and one choice that matters, carried by light exploration and a little combat. The player remembers people and a turn in the story more than any fight.",
    player: {
      start: ["dash"],
      earned: ["light"],
      weapons: ["melee_swing", "none"],
      aim: "facing",
      hp: 3,
      speed: 3,
      note: "Light combat or none. Top view suits towns and errands; side view suits a journey.",
    },
    regions: {
      count: [3, 5],
      note: "A home, a road, a place of mystery, and a return.",
      plan: [
        { role: "home (top)", layout: "top_town", size: "S", difficulty: 1, beats: ["intro", "npc", "npc", "shop", "rest", "exit"] },
        { role: "the road (top)", layout: "top_overworld", size: "M", difficulty: 3, beats: ["intro", "npc", "ambush", "landmark", "secret", "rest", "npc", "exit"] },
        { role: "the mystery (top)", layout: "top_dungeon", size: "M", difficulty: 5, beats: ["intro", "puzzle", "npc", "combat_room", "treasure", "rest", "boss"] },
        { role: "the journey (side)", layout: "side_linear", size: "M", difficulty: 3, beats: ["intro", "npc", "platforming", "landmark", "rest", "npc", "exit"] },
      ],
    },
    enemyMixes: [
      { name: "light threat", archetypes: ["hopper", "ambusher", "flyer"], why: "Enough danger to make the road feel like a journey, never a grind." },
    ],
    boss: {
      movement: ["hover", "stalk"],
      phases: [["fan", "summon"], ["ring", "leap", "rain"], ["wall", "teleport_strike"]],
      note: "A boss with a voice; a choice earlier can weaken it or offer a peaceful ending.",
    },
    progression: {
      abilityItems: true, xp: false, shop: true, currency: true,
      upgrades: ["max_hp"],
      note: "Progress is story state: flags, people helped, items delivered.",
    },
    quests: { objectives: ["talk", "deliver", "reach", "choice", "defeat"], shapes: ["Main: an errand chain that turns halfway.", "Side: two small errands that reveal characters.", "Choice: one dialogue decision echoed in the boss fight and ending.", "Mystery: each suspect states a claim; a clue found elsewhere says who to show it to; in that suspect's conversation a start that needs the clue plays their admission and sets a caught flag; the final choice reads the caught flags."] },
    minutes: [10, 20],
    difficulty: "relaxed",
    death: "respawn",
    health: "hearts",
    music: { title: "melancholy", explore: "cozy", combat: "tense", boss: "epic" },
    lighting: ["dusk", "night", "day"],
    weather: ["fireflies", "fog", "rain", "petals"],
    pitfalls: ["Lore dumps.", "Choices that change nothing.", "Deliveries to the next house over."],
    tags: ["quests", "dialogue", "choices", "story", "endings"],
    cards: ["errand_with_a_story", "quest_chain_that_turns", "voice_in_few_words", "choice_with_visible_consequence", "npcs_change_with_progress", "ending_world_reacts", "bookend_opening_and_ending"],
  },

  /* -------------------------------------------------------- cosy exploration */
  {
    id: "cozy_exploration",
    name: "Cosy exploration",
    view: "any",
    summary:
      "A gentle place to wander, help people, collect small treasures and reach a lovely goal. No fail state to speak of; the joy is discovery, kindness and a soft sense of progress.",
    player: {
      start: ["sprint"],
      earned: ["swim", "magnet"],
      weapons: ["none"],
      aim: "facing",
      hp: 3,
      speed: 4,
      note: "No weapon. In side view swap sprint for glide and earn double_jump.",
    },
    regions: {
      count: [2, 4],
      note: "A village and the wild around it, then the place you have been looking at the whole time.",
      plan: [
        { role: "village (top)", layout: "top_town", size: "M", difficulty: 1, beats: ["intro", "npc", "npc", "shop", "landmark", "rest", "exit"] },
        { role: "meadows (top)", layout: "top_overworld", size: "L", difficulty: 1, beats: ["intro", "npc", "secret", "puzzle", "landmark", "treasure", "npc", "secret", "exit"] },
        { role: "the hill (side)", layout: "side_vertical", size: "M", difficulty: 2, beats: ["intro", "npc", "vertical", "secret", "rest", "platforming", "landmark"] },
      ],
    },
    enemyMixes: [
      { name: "critters", archetypes: ["walker", "hopper"], why: "Optional, harmless-feeling wildlife at power 1, or no enemies at all." },
    ],
    boss: {
      movement: ["stationary"],
      phases: [["summon"]],
      note: "Usually no boss. The finale is a landmark and a conversation.",
    },
    progression: {
      abilityItems: true, xp: false, shop: true, currency: true,
      upgrades: ["move_speed", "pickup_range"],
      note: "Collectibles count toward an items gate on the final region; a shop sells comfort items.",
    },
    quests: { objectives: ["talk", "deliver", "collect", "reach"], shapes: ["Main: reach the summit (gated by n collectibles).", "Side: three small favours for villagers, each paying a collectible."] },
    minutes: [8, 20],
    difficulty: "relaxed",
    death: "respawn",
    health: "hearts",
    music: { title: "cozy", explore: "serene", combat: "playful", boss: "triumphant" },
    lighting: ["day", "dusk"],
    weather: ["petals", "fireflies", "leaves"],
    pitfalls: ["Empty regions with nothing to find.", "No clear destination.", "Sudden hard combat."],
    tags: ["cozy", "exploration", "collectibles", "quests"],
    cards: ["relaxed_games_still_have_texture", "summit_as_the_goal", "errand_with_a_story", "collectible_sets", "overworld_density", "landmarks_pull_the_player"],
  },

  /* ------------------------------------------------------------ stealth puzzle */
  {
    id: "stealth_puzzle",
    name: "Stealth and puzzle adventure",
    view: "top",
    summary:
      "Slip past guards and solve rooms of switches, plates and blocks. Reading patrols and patterns is the challenge; fights are a last resort. The satisfaction is a plan that works.",
    player: {
      start: ["dash", "sprint"],
      earned: ["light"],
      weapons: ["none", "thrown_bomb"],
      aim: "facing",
      hp: 2,
      speed: 3,
      note: "No weapon, or a bomb kept for distractions and breaking walls. dash to escape when spotted.",
    },
    regions: {
      count: [2, 4],
      note: "Puzzle rooms alternate with guarded routes; each region adds one object rule.",
      plan: [
        { role: "grounds", layout: "top_overworld", size: "M", difficulty: 2, beats: ["intro", "puzzle", "maze", "secret", "rest", "key_door", "exit"] },
        { role: "halls", layout: "top_dungeon", size: "M", difficulty: 4, beats: ["intro", "puzzle", "maze", "treasure", "hazards", "rest", "puzzle", "key_door", "exit"] },
        { role: "vault", layout: "top_dungeon", size: "M", difficulty: 6, beats: ["intro", "hazards", "puzzle", "maze", "rest", "puzzle", "treasure", "landmark"] },
      ],
    },
    enemyMixes: [
      { name: "watchers", archetypes: ["guard", "turret", "sniper"], why: "Posts, rhythms and sight lines: things to read and route around, not chase you." },
    ],
    boss: {
      movement: ["patrol", "stationary"],
      phases: [["laser_sweep", "spikes"], ["shield_phase", "laser_sweep", "wall"]],
      note: "Optional; a security-system boss whose shield is broken by puzzle pylons.",
    },
    progression: {
      abilityItems: true, xp: false, shop: false, currency: false,
      upgrades: ["move_speed", "dash_cooldown"],
      note: "New abilities change what routes exist.",
    },
    quests: { objectives: ["collect", "reach", "activate"], shapes: ["Main: collect the three pieces, reach the vault.", "Side: activate every switch for a secret."] },
    minutes: [8, 15],
    difficulty: "standard",
    death: "respawn",
    health: "hearts",
    music: { title: "mysterious", explore: "mysterious", combat: "tense", boss: "mechanical" },
    lighting: ["night", "dark", "interior"],
    weather: ["fog", "rain", "none"],
    pitfalls: ["Requiring every guard to be defeated.", "Puzzles with many objects and no clear goal.", "Pressure added to a puzzle on first sight."],
    tags: ["stealth", "puzzle", "lighting", "tension"],
    cards: ["shadows_and_patrols", "puzzle_room_grammar", "puzzle_under_pressure", "guard_posts", "turret_rhythm_lanes", "light_in_the_dark"],
  },

  /* ------------------------------------------------------------ collectathon */
  {
    id: "collectathon",
    name: "Collectathon",
    view: "side",
    summary:
      "Bright stages crammed with things to find: trails of pickups, hidden nooks and a counted set that opens the way forward. Movement is generous and every corner hides something.",
    player: {
      start: ["double_jump", "stomp"],
      earned: ["glide", "swim", "magnet"],
      weapons: ["melee_spin"],
      aim: "facing",
      hp: 3,
      speed: 4,
      jump: 4,
      note: "A spin attack for breaking things; stomp for bouncing. Top view variant: sprint and swim with a melee_spin.",
    },
    regions: {
      count: [3, 5],
      note: "A hub world opening into themed stages via items gates.",
      plan: [
        { role: "hub", layout: "side_hub", size: "M", difficulty: 1, beats: ["intro", "npc", "platforming", "secret", "shop", "landmark", "exit"] },
        { role: "garden stage", layout: "side_linear", size: "M", difficulty: 2, beats: ["intro", "platforming", "secret", "treasure", "gauntlet", "secret", "rest", "platforming", "exit"] },
        { role: "sky stage", layout: "side_vertical", size: "M", difficulty: 4, beats: ["intro", "teach", "vertical", "secret", "moving_platforms", "treasure", "secret", "landmark"] },
        { role: "finale", layout: "side_arena", size: "S", difficulty: 5, beats: ["rest", "boss", "landmark"] },
      ],
    },
    enemyMixes: [
      { name: "bouncy", archetypes: ["walker", "hopper", "flyer"], why: "Enemies you can land on: obstacles and springboards at once." },
    ],
    boss: {
      movement: ["hover", "patrol"],
      phases: [["slam", "summon"], ["leap", "bomb_lob", "spikes"]],
      note: "A playful boss with stompable moments.",
    },
    progression: {
      abilityItems: true, xp: false, shop: true, currency: true,
      upgrades: ["max_hp", "move_speed", "pickup_range"],
      note: "One collectible set gates stages; currency trails buy small upgrades.",
    },
    quests: { objectives: ["collect", "talk", "reach"], shapes: ["Main: collect n of the set to open each stage.", "Side: hub characters ask for specific finds."] },
    minutes: [10, 20],
    difficulty: "relaxed",
    death: "respawn",
    health: "hearts",
    music: { title: "playful", explore: "playful", combat: "adventurous", boss: "epic" },
    lighting: ["day", "dusk"],
    weather: ["petals", "leaves", "bubbles"],
    pitfalls: ["Hundreds of meaningless pickups.", "Needing every collectible to finish.", "Collectibles placed only on the main path."],
    tags: ["collectibles", "exploration", "secrets", "movement"],
    cards: ["collectible_sets", "breadcrumb_trails", "collect_n_to_open", "bounce_chains", "secrets_reward_curiosity", "glide_and_wide_skies"],
  },

  /* ---------------------------------------------------------- city sandbox */
  {
    id: "city_sandbox",
    name: "City sandbox",
    view: "top",
    summary:
      "One seamless city of four to six districts to walk, drive and fight through. Givers on the map offer five or six story missions that each open something new, ending in a finale; between them the city is a toy box of traffic, a wanted level with a clear way out, rival gangs, guns, money and repeatable activities.",
    player: {
      start: ["sprint", "hotwire"],
      earned: [],
      weapons: ["melee_swing", "ranged_shot", "ranged_auto", "thrown_bomb"],
      aim: "twin_stick",
      hp: 3,
      speed: 3,
      note: "Fists or a club as the melee fallback, a sidearm from the first story mission, heavier guns bought at an armory. hotwire from the start so traffic is a resource.",
    },
    regions: {
      count: [5, 7],
      note: "Four to six top_open districts joined into one city, plus one or two special regions (an interior or a tower) for the finale. The start district holds the safehouse and the first giver; one district is sealed until a story mission opens it.",
      plan: [
        { role: "home district (old streets, safehouse, first giver)", layout: "top_open", size: "M", difficulty: 2, beats: ["intro", "npc", "shop", "landmark", "npc"] },
        { role: "waterfront (a gang's turf, a race start)", layout: "top_open", size: "M", difficulty: 3, beats: ["landmark", "npc", "landmark"] },
        { role: "downtown (the law's station, the rival gang)", layout: "top_open", size: "L", difficulty: 4, beats: ["landmark", "landmark", "landmark"] },
        { role: "quiet suburbs (a witness, a side job)", layout: "top_open", size: "M", difficulty: 3, beats: ["npc", "landmark"] },
        { role: "sealed industrial district (opened by a story mission)", layout: "top_open", size: "M", difficulty: 6, beats: ["landmark", "landmark"] },
        { role: "the finale building", layout: "top_dungeon", size: "S", difficulty: 8, beats: ["intro", "combat_room", "rest", "combat_room", "boss"] },
      ],
    },
    enemyMixes: [
      { name: "law ranks", archetypes: ["chaser", "shooter", "shielded", "sniper"], why: "One rank per wanted star: foot officers, then gunners, riot shields and marksmen. Each is an ordinary archetype with its tells." },
      { name: "street gang", archetypes: ["chaser", "charger", "shooter"], why: "Neutral until provoked: brawlers, a bruiser with a telegraphed rush and a gunner." },
      { name: "finale guards", archetypes: ["shielded", "shooter", "guard"], why: "Hold posts in the finale building so the boss floor is earned." },
    ],
    boss: {
      movement: ["patrol", "stalk"],
      phases: [["aimed_burst", "summon", "sweep_melee"], ["fan", "dash_combo", "shield_phase"], ["laser_sweep", "aimed_burst", "enrage"]],
      note: "The rival gang's leader at the top of their building. Summons and shields use the gang's own members, so the fight pays off the city's factions.",
    },
    progression: {
      abilityItems: false, xp: false, shop: true, currency: true,
      upgrades: ["max_hp", "armor"],
      note: "Money is the progression: story rewards and activities pay for guns, ammo and a faster car. Story missions give the first gun and open districts.",
    },
    quests: {
      objectives: ["steal", "escape", "chase", "escort", "destroy", "race", "drive", "deliver", "defeat", "reach", "talk"],
      shapes: [
        "Story: steal a vehicle and bring it home; pick up cargo, escape the law, deliver; chase a runner; escort a witness; destroy targets under a timer; the finale boss.",
        "Activities: a race, timed deliveries, a turf fight, each repeatable for money.",
      ],
    },
    minutes: [30, 45],
    difficulty: "standard",
    death: "respawn",
    health: "bar",
    music: { title: "tense", explore: "mechanical", combat: "frantic", boss: "epic" },
    lighting: ["dusk", "night", "day"],
    weather: ["rain", "none", "fog"],
    pitfalls: [
      "Missions that all use the same objective type.",
      "A first mission far from home, or one that teaches driving, the wanted level and guns at once.",
      "A wanted level with no visible way to lose it.",
      "Gangs that are hostile everywhere, so the city has no safe streets.",
    ],
    tags: ["open_world", "missions", "vehicles", "wanted", "factions", "economy"],
    cards: ["first_mission_next_door", "story_mission_opens_a_place", "heat_with_a_way_out", "vehicles_match_distance", "rival_gangs_as_a_choice", "activities_pay_into_purchases", "finale_uses_every_system"],
    open: {
      family: "city",
      districts: "Four to six districts in contrasting styles; the home district in the middle of the map; one district sealed by a flag gate that a story mission sets.",
      styles: ["oldtown", "harbor", "downtown", "residential", "industrial", "park"],
      pois: ["safehouse", "garage", "armory", "hangout", "station", "clinic", "race_start", "tower", "dock"],
      vehicles: ["bike", "car", "fast_car", "heavy", "boat"],
      factions: ["law", "gang", "gang"],
      blocks: [],
      tools: [],
      missions: [
        { kind: "story", shape: "Next door to home: steal a parked vehicle and bring it to the giver (teaches driving and one wanted star). Reward: the first gun." },
        { kind: "story", shape: "Pick up cargo, escape a two-star pursuit, deliver it. Reward: a gang's goodwill." },
        { kind: "story", shape: "Chase a fleeing car and wreck it before it reaches its landmark, then bring back what it carried." },
        { kind: "story", shape: "A quiet one: escort a witness on foot to a safe landmark. Reward: the flag that opens the sealed district." },
        { kind: "story", shape: "Destroy targets in the sealed district under a timer, then escape. Reward: the flag that opens the finale building." },
        { kind: "finale", shape: "Enter the finale building and defeat the boss." },
      ],
      activities: ["A race from a race start through checkpoints (timer).", "Timed deliveries across two districts.", "A turf fight against the rival gang's members."],
      systems: "Wanted level up to five stars answered by the law's ranks; money from missions and activities buys guns and a fast car; a dusk start and a day-night clock; death costs a little money.",
    },
  },

  /* ------------------------------------------------------ survival sandbox */
  {
    id: "survival_sandbox",
    name: "Survival sandbox",
    view: "top",
    summary:
      "A wild valley to gather, craft and build in. Wood, then stone, then iron: each tool tier is a key that breaks the seal on the next district. Home is a clearing with a bed and stations; nights send creatures that light keeps away. Five or six missions from a guide walk the ladder to a crafted key and a final boss.",
    player: {
      start: ["dash"],
      earned: [],
      weapons: ["melee_swing", "ranged_shot"],
      aim: "facing",
      hp: 3,
      speed: 3,
      note: "Fists that also chop and mine; a crafted sword later. Tools are items of kind tool, used automatically on blocks.",
    },
    regions: {
      count: [5, 7],
      note: "Four to six top_open districts: a safe home meadow, a gentle side district, highlands with rock and coal, then districts sealed by seal blocks that only the next tool tier breaks; a boss arena behind a crafted key.",
      plan: [
        { role: "home meadow (the guide, trees, plants)", layout: "top_open", size: "M", difficulty: 1, beats: ["intro", "npc", "landmark"] },
        { role: "side wilds (fibre, berries, night creatures)", layout: "top_open", size: "S", difficulty: 2, beats: ["landmark"] },
        { role: "highlands (rock and coal, the first seal)", layout: "top_open", size: "M", difficulty: 3, beats: ["landmark", "landmark"] },
        { role: "sealed deep district (iron)", layout: "top_open", size: "S", difficulty: 4, beats: ["npc"] },
        { role: "sealed far district (the rare ore, the lair door)", layout: "top_open", size: "M", difficulty: 6, beats: ["landmark"] },
        { role: "boss arena behind the crafted key", layout: "top_arena", size: "S", difficulty: 8, beats: ["intro", "boss"] },
      ],
    },
    enemyMixes: [
      { name: "night creatures", archetypes: ["chaser", "flyer"], why: "Weak, many, only at night and kept away by light: pressure with an answer." },
      { name: "wild guardians", archetypes: ["charger", "ambusher"], why: "Day threats near the ores that matter, so mining has risk." },
      { name: "far district", archetypes: ["chaser", "lobber", "guard"], why: "Tougher mixes in the last district before the boss." },
    ],
    boss: {
      movement: ["stalk"],
      phases: [["slam", "sweep_melee", "summon"], ["rain", "charge", "ring"], ["spikes", "leap", "enrage"]],
      note: "The thing that took the valley's light. Summons the night creatures the player has been fighting.",
    },
    progression: {
      abilityItems: false, xp: false, shop: false, currency: false,
      upgrades: ["max_hp"],
      note: "Tools are the progression: three tiers of pick and axe, each crafted from what the tier below can mine. A side mission unlocks an optional weapon recipe.",
    },
    quests: {
      objectives: ["gather", "craft", "build", "reach", "defeat", "talk", "collect"],
      shapes: [
        "Story: gather wood, craft planks and a workbench, place it, make a wooden pick; build a shelter and a bed; mine stone, make a stone pick and a furnace; break the seal, smelt iron, make an anvil and an iron pick; mine the rare ore and craft the key; open the lair and defeat the boss.",
        "Side: place torches around home for an optional recipe.",
      ],
    },
    minutes: [35, 45],
    difficulty: "standard",
    death: "respawn",
    health: "hearts",
    music: { title: "serene", explore: "serene", combat: "tense", boss: "epic" },
    lighting: ["day", "dusk", "dark"],
    weather: ["petals", "fog", "embers", "none"],
    pitfalls: [
      "Recipe counts that turn a tier into an hour of gathering.",
      "A tool tier with nothing new to mine.",
      "Nights so dangerous the player cannot leave home before having a bed.",
      "A station that a recipe needs but nothing crafts.",
    ],
    tags: ["open_world", "missions", "crafting", "survival", "base", "night"],
    cards: ["first_mission_next_door", "tool_tier_is_the_key", "home_is_the_anchor", "night_pressure_light_answer", "story_mission_opens_a_place", "finale_uses_every_system"],
    open: {
      family: "survival",
      districts: "Four to six districts: home in the start district, a gentle side district, then one district per tool tier, each sealed by a seal block of that tier; a boss arena behind a key gate.",
      styles: ["wilds", "highlands", "shore", "wasteland", "farmland"],
      pois: ["home", "landmark", "ruin", "cave", "camp", "tower", "lair"],
      vehicles: [],
      factions: [],
      blocks: ["tree", "plant", "rock", "ore", "built", "station", "light", "seal"],
      tools: ["hand", "axe", "pick"],
      missions: [
        { kind: "story", shape: "At home: gather logs, craft planks and a workbench, place it, craft the first pick." },
        { kind: "story", shape: "Before the first night: place walls and a bed at home." },
        { kind: "story", shape: "Gather stone with the first pick, craft the second pick and a furnace." },
        { kind: "story", shape: "Break the first seal, gather the metal ore, smelt it, craft an anvil and the third pick." },
        { kind: "story", shape: "Break the second seal, gather the rare ore, craft the key." },
        { kind: "finale", shape: "Open the lair with the key and defeat the boss." },
      ],
      activities: ["Place torches around home for an optional weapon recipe."],
      systems: "A short day and dangerous nights (nights tier 2 or 3) with night-only creatures; a bed skips the night and saves; no money and no law.",
    },
  },

  /* -------------------------------------------------------- open adventure */
  {
    id: "open_adventure",
    name: "Open adventure",
    view: "top",
    summary:
      "The open-world core with any theme: a seamless land of districts and named places, givers with missions on the map, a mount or a boat for distance, day and night, and a final goal. A fantasy kingdom on horseback, a pirate archipelago, a colony with hover-bikes.",
    player: {
      start: ["sprint"],
      earned: [],
      weapons: ["melee_swing", "ranged_shot", "boomerang"],
      aim: "facing",
      hp: 3,
      speed: 3,
      note: "A melee primary and a ranged secondary found on a story mission. A mount or boat as the starting vehicle when the world is large.",
    },
    regions: {
      count: [5, 7],
      note: "Four to six top_open districts with strong identities (a town, farmland, a forest, highlands, a shore), one sealed by a quest or boss gate, and a special region for the finale (a dungeon or arena).",
      plan: [
        { role: "home town (giver, shop, inn)", layout: "top_open", size: "M", difficulty: 2, beats: ["intro", "npc", "shop", "landmark"] },
        { role: "farmland or meadow (a second giver)", layout: "top_open", size: "M", difficulty: 3, beats: ["npc", "landmark"] },
        { role: "wild forest or shore (camps, ruins)", layout: "top_open", size: "M", difficulty: 4, beats: ["landmark", "landmark"] },
        { role: "sealed highlands (opened by a story mission)", layout: "top_open", size: "M", difficulty: 6, beats: ["landmark", "landmark"] },
        { role: "finale dungeon", layout: "top_dungeon", size: "S", difficulty: 8, beats: ["intro", "combat_room", "key_door", "rest", "boss"] },
      ],
    },
    enemyMixes: [
      { name: "roads", archetypes: ["chaser", "shooter"], why: "Raiders on the roads between towns, in groups." },
      { name: "wilds", archetypes: ["charger", "flyer", "ambusher"], why: "Creatures of the wild districts, more at night." },
      { name: "finale", archetypes: ["guard", "brute", "lobber"], why: "Hold the finale dungeon." },
    ],
    boss: {
      movement: ["stalk", "hover"],
      phases: [["charge", "fan", "sweep_melee"], ["leap", "rain", "summon"]],
      note: "The threat the whole land has been talking about, fought in the finale region.",
    },
    progression: {
      abilityItems: true, xp: false, shop: true, currency: true,
      upgrades: ["max_hp", "damage"],
      note: "Story missions give a weapon, an ability item or a mount and open a district; activities pay money for gear.",
    },
    quests: {
      objectives: ["talk", "reach", "escort", "deliver", "defeat", "collect", "race", "drive", "destroy"],
      shapes: [
        "Story: meet the giver next door; deliver or escort to the next town; clear a camp; ride to a far landmark; open the sealed district; the finale.",
        "Activities: a mounted race, a delivery round, clearing a raider camp.",
      ],
    },
    minutes: [30, 45],
    difficulty: "standard",
    death: "respawn",
    health: "hearts",
    music: { title: "adventurous", explore: "adventurous", combat: "tense", boss: "epic" },
    lighting: ["day", "dusk", "night"],
    weather: ["none", "leaves", "rain", "fog"],
    pitfalls: [
      "An empty world: districts with nothing named in them.",
      "Long rides with nothing on the way.",
      "Missions that never leave the start district.",
    ],
    tags: ["open_world", "missions", "vehicles", "exploration", "economy"],
    cards: ["first_mission_next_door", "story_mission_opens_a_place", "districts_with_identity", "vehicles_match_distance", "activities_pay_into_purchases", "finale_uses_every_system"],
    open: {
      family: "core",
      districts: "Four to six districts in contrasting styles and biomes; the home town in the start district; one district sealed by a quest or boss gate per act.",
      styles: ["village", "farmland", "wilds", "highlands", "shore", "oldtown"],
      pois: ["safehouse", "shop", "hangout", "camp", "ruin", "tower", "dock", "lair", "landmark"],
      vehicles: ["mount", "boat", "cart", "hover"],
      factions: ["raiders", "guild"],
      blocks: [],
      tools: [],
      missions: [
        { kind: "story", shape: "Next door: talk to the giver and fetch something from a landmark in the home district." },
        { kind: "story", shape: "Ride the starting mount to the next town and deliver a message." },
        { kind: "story", shape: "Clear a raider camp in the wilds. Reward: a weapon." },
        { kind: "story", shape: "A quiet one: escort a traveller to a landmark. Reward: the gate to the sealed district opens." },
        { kind: "story", shape: "In the sealed district: find the way into the finale region." },
        { kind: "finale", shape: "Defeat the boss in the finale region." },
      ],
      activities: ["A mounted race.", "A delivery round between towns.", "Clear a raider camp again for money."],
      systems: "Day and night with mild nights; money from missions buys gear; no wanted level unless the theme has a law.",
    },
  },
];

const BY_ID = new Map<string, GenreRecipe>(GENRE_RECIPES.map((r) => [r.id, r]));

/** The recipe for a genre id, or undefined for an unknown id. */
export function recipeFor(genreId: string): GenreRecipe | undefined {
  return BY_ID.get(genreId);
}

/** Recipes usable in a view ("any" recipes are usable in both). */
export function recipesForView(view: "side" | "top"): GenreRecipe[] {
  return GENRE_RECIPES.filter((r) => r.view === "any" || r.view === view);
}

/** A recipe as compact prompt text. Region plans for the other view are dropped. */
export function recipeForPrompt(r: GenreRecipe, view: "side" | "top"): string {
  const plans = r.regions.plan.filter((p) => p.layout.startsWith(view));
  const lines = [
    `## ${r.name}`,
    r.summary,
    `Player: start ${r.player.start.join(", ") || "no abilities"}; earn ${r.player.earned.join(", ") || "nothing"}; weapons ${r.player.weapons.join(", ")}; aim ${r.player.aim}; hp ${r.player.hp}, speed ${r.player.speed}. ${r.player.note}`,
    `Regions: ${r.regions.count[0]} to ${r.regions.count[1]}. ${r.regions.note}`,
    ...plans.map((p) => `- ${p.role}: ${p.layout} ${p.size} d${p.difficulty}: ${p.beats.join(" > ")}`),
    `Enemy mixes:`,
    ...r.enemyMixes.map((m) => `- ${m.name}: ${m.archetypes.join(", ")}. ${m.why}`),
    `Boss: movement ${r.boss.movement.join("/")}; ${r.boss.phases.map((ph, i) => `phase ${i + 1} ${ph.join(", ")}`).join("; ")}. ${r.boss.note}`,
    `Progression: ${r.progression.note} Upgrades: ${r.progression.upgrades.join(", ")}.`,
    `Quests: ${r.quests.shapes.join(" ")}`,
    `Length ${r.minutes[0]}-${r.minutes[1]} min, ${r.difficulty}, ${r.death}, health ${r.health}. Music: title ${r.music.title}, explore ${r.music.explore}, combat ${r.music.combat}, boss ${r.music.boss}.`,
    `Pitfalls: ${r.pitfalls.join(" ")}`,
    ...(r.open ? openRecipeLines(r.open) : []),
  ];
  return lines.join("\n");
}

function openRecipeLines(o: OpenRecipe): string[] {
  return [
    `Open world (${o.family}): ${o.districts}`,
    `District styles: ${o.styles.join(", ")}. Points of interest: ${o.pois.join(", ")}.`,
    o.vehicles.length ? `Vehicles: ${o.vehicles.join(", ")}.` : "",
    o.factions.length ? `Factions: ${o.factions.join(", ")}.` : "",
    o.blocks.length ? `Blocks: ${o.blocks.join(", ")}; tools: ${o.tools.join(", ")}.` : "",
    `Missions in order:`,
    ...o.missions.map((m, i) => `${i + 1}. ${m.kind}: ${m.shape}`),
    `Activities: ${o.activities.join(" ")}`,
    `Systems: ${o.systems}`,
  ].filter(Boolean);
}

// Keep the genre list and the recipes in lockstep.
if (GENRE_RECIPES.length !== GENRES.length) {
  throw new Error("@gen/design: every genre id needs exactly one recipe");
}
