/**
 * The simulation contract.
 *
 * @gen/sim implements `Sim`. Renderers, bots and the UI only ever see these
 * types, so the simulation can run headless in Node at many times real speed
 * and the renderer can be swapped (2D Pixi, 3D three.js) without touching rules.
 *
 * Determinism: given the same spec, world, seed and input sequence, a Sim must
 * produce the same states and events. No Date, no Math.random, no DOM.
 */
import type { GameSpec } from "./spec";
import type { BuiltWorld } from "./world";

export const TICK_HZ = 60;
export const DT = 1 / TICK_HZ;

/* ------------------------------------------------------------------- input */

export const Button = {
  Jump: 1 << 0,
  Attack: 1 << 1,
  Secondary: 1 << 2,
  Special: 1 << 3,
  Dash: 1 << 4,
  Interact: 1 << 5,
  /** Use the quick-slot consumable. */
  Item: 1 << 6,
  /** Open world: next and previous weapon in the arsenal, or block in build mode. Holding Next opens the weapon wheel in the HUD. */
  Next: 1 << 7,
  Prev: 1 << 8,
  /** Open world: reload the current gun. */
  Reload: 1 << 9,
  /** Open world (M1 stealth): held to sneak when the player has the sneak ability. */
  Sneak: 1 << 10,
} as const;

/** Full-screen menus of an open world. While one is open the sim is in mode "menu" and the world is frozen. */
export type OpenMenu = "map" | "inventory" | "craft" | "weapons";

/** UI-originated commands. At most one per tick. */
export type UiCommand =
  | { type: "start" }
  | { type: "dialogue_advance" }
  | { type: "dialogue_choice"; index: number }
  | { type: "pick_upgrade"; index: number }
  | { type: "shop_buy"; item: string }
  | { type: "close" }
  | { type: "respawn" }
  // Open world (docs/OPENWORLD.md). Ignored by games without spec.open.
  /** Open a menu, or close it with "". */
  | { type: "menu"; menu: OpenMenu | "" }
  | { type: "select_weapon"; weapon: string }
  | { type: "craft"; recipe: string; n: number }
  /** Enter build mode holding a block item, or leave it with "". */
  | { type: "build"; item: string }
  /** Set the map waypoint (world tiles in the open area), or clear it with clear: true. */
  | { type: "waypoint"; x: number; y: number; clear?: boolean }
  /** Answer the mission offer card. */
  | { type: "accept" }
  | { type: "decline" }
  /** After a failed mission stage: try the stage again, or give the mission up for now. */
  | { type: "retry" }
  | { type: "abandon" }
  /** Storage box: move n of an item in (positive) or out (negative). */
  | { type: "storage"; item: string; n: number }
  // Fleshing out open worlds (docs/FLESHOUT.md). The comment names the work package that handles each.
  /**
   * L1 life: do something with the bystander, companion or animal in `state.open.nearby`.
   * `act` is one of the ids that view lists ("talk", "rob", "follow", "wait", "dismiss", "feed", "trade").
   */
  | { type: "act"; act: string }
  /** K1 clarity: make this available or active mission the one the guide and the beacon point at; "" returns to the story. */
  | { type: "track"; quest: string }
  /** C1 city depth: start side job `job`, or stop the running one with "". */
  | { type: "job"; job: string }
  /** C1: buy the property the player is standing at. */
  | { type: "buy_property"; property: string }
  /** C1: sell n of an item to the open shop. */
  | { type: "shop_sell"; item: string; n: number }
  /** V1 survival depth: eat one of a food item from the inventory. */
  | { type: "eat"; item: string }
  /** M1 story: put away the call on screen. */
  | { type: "call_dismiss" };

export interface InputFrame {
  /** Movement, each -1..1. In top view y is down-screen. */
  moveX: number;
  moveY: number;
  /** Aim direction (need not be normalised); 0,0 means "use facing". */
  aimX: number;
  aimY: number;
  /** Bitmask of Button values currently held. The sim derives presses and releases. */
  buttons: number;
  ui?: UiCommand;
  /**
   * Open world: the world point under the pointer, or the build target chosen by the
   * input layer, in tiles. Build mode places at this cell; ranged weapons aim at it
   * when aimX/aimY are zero. Absent means "the cell in front of the player".
   */
  cursor?: { x: number; y: number };
  /**
   * Open world, chase and first-person cameras (F1): the heading the camera faces, in
   * radians (0 = +x, increasing toward +y, the same convention as EntityView.dir). When
   * present the player faces and aims along it whatever the movement direction, so
   * movement strafes, and "use" prefers what is in front. Movement stays in world space:
   * the input layer rotates the stick or keys by the camera before filling moveX/moveY.
   * Absent for the overhead camera, bots and recorded inputs, which behave as before.
   */
  look?: number;
}

export const NO_INPUT: InputFrame = { moveX: 0, moveY: 0, aimX: 0, aimY: 0, buttons: 0 };

/* ------------------------------------------------------------- read models */

export type EntityKind = "player" | "enemy" | "boss" | "npc" | "object" | "pickup" | "projectile" | "zone"
  /** Open world: a car, boat or mount (ref = vehicle id). `dir` is its heading. */
  | "vehicle"
  /** Open world: an ambient pedestrian (ref = ped id). */
  | "ped"
  /** Open world (V1): an animal (ref = creature id). */
  | "creature";

/** Animation state the renderer maps to frames or procedural motion. */
export type Anim =
  | "idle" | "move" | "jump" | "fall" | "dash" | "wall" | "climb" | "attack" | "cast"
  | "tell" | "hurt" | "stun" | "dead" | "hidden" | "open" | "closed" | "on" | "off" | "spawn";

export const Flag = {
  Invulnerable: 1 << 0,
  Grounded: 1 << 1,
  Burning: 1 << 2,
  Chilled: 1 << 3,
  Poisoned: 1 << 4,
  Stunned: 1 << 5,
  Shielded: 1 << 6,
  Hidden: 1 << 7,
  Flying: 1 << 8,
  /** Hostile to the player. */
  Hostile: 1 << 9,
  /** The player can interact with it right now (show a prompt). */
  Interactable: 1 << 10,
  Elite: 1 << 11,
  Enraged: 1 << 12,
  /** Vehicle: someone is driving it. Player: is in a vehicle (renderers draw the vehicle, not the walker). */
  Driving: 1 << 13,
  /** Vehicle: lights and siren on. */
  Siren: 1 << 14,
  /** Enemy or vehicle: pursuing the player because of the wanted level. */
  Pursuing: 1 << 15,
  /** Enemy: belongs to a faction that is not hostile right now (no red outline, no health bar). */
  Neutral: 1 << 16,
  /** Vehicle: belongs to the player. */
  Owned: 1 << 17,
  /** Vehicle: burning and about to explode; get out. */
  Wrecking: 1 << 18,
  // Fleshing out open worlds (docs/FLESHOUT.md)
  /** L1/V1: fights for the player: a companion or a tamed pet. Never a target for the player's attacks. */
  Ally: 1 << 19,
  /** V1: a tamed animal. */
  Tame: 1 << 20,
  /** M1: the player is sneaking. */
  Sneaking: 1 << 21,
  /** X1: on a rooftop or ledge above the street (EntityView.level says which). */
  Raised: 1 << 22,
  /** Vehicle: a burnt wreck left by the blast (destruction.ts): solid, never entered or driven again. */
  Wrecked: 1 << 23,
  /**
   * Open world: a person with a mission to offer now (the job marker). Renderers draw the "!" over a person of
   * an open world only with this flag (issue #156); elsewhere the "!" still follows Interactable.
   */
  Offering: 1 << 24,
} as const;

/**
 * A warning the renderer must draw so attacks are readable: where damage will
 * land and how soon. Fairness depends on these being visible.
 */
export interface Telegraph {
  shape: "circle" | "line" | "cone" | "rect" | "ring";
  x: number;
  y: number;
  /** circle/ring: radius. line/rect: length. cone: radius. */
  r: number;
  /** line/rect: width. ring: thickness. cone: half-angle in radians. */
  w: number;
  /** Direction in radians for line, cone and rect. */
  dir: number;
  /** 0..1 progress toward the hit. */
  t: number;
}

export interface EntityView {
  id: number;
  kind: EntityKind;
  /** Spec id this instance comes from (enemy id, item id, object id) or an object type. */
  ref: string;
  x: number;
  y: number;
  /** Height above the ground (top view and 3D): jumps, lobbed projectiles, hovering. */
  z: number;
  vx: number;
  vy: number;
  /** Collider size in tiles. */
  w: number;
  h: number;
  /** -1 or 1 horizontally. */
  facing: number;
  /** Aim or travel direction in radians. */
  dir: number;
  anim: Anim;
  /** Ticks spent in the current anim. */
  animT: number;
  hp: number;
  maxHp: number;
  flags: number;
  /** Ticks since last damaged; renderers flash while small. */
  hurtT: number;
  scale: number;
  telegraphs: Telegraph[];
  /** Visual subtype: projectile look key, zone type ("explosion", "pool_fire"), element. */
  variant: string;
  /** Light radius in tiles, 0 for none. */
  light: number;
  /**
   * Open world (L1): a short line this entity is saying right now, drawn over its head
   * for a moment (a greeting, a taunt, a plea). Absent or "" when silent.
   */
  say?: string;
  /**
   * Open world (X1): 0 or absent on the ground, 1 on a rooftop or ledge. `z` carries the
   * height to draw at; `level` is what the rules use (who can reach and see whom).
   */
  level?: number;
}

/** Where the player should go for an objective. */
export interface ObjectiveTarget {
  /**
   * Area the point is in. This is always the player's current area: when the real
   * target is elsewhere, the point is the exit to take and `label` says where it leads.
   */
  area: string;
  x: number;
  y: number;
  /** Live entity to follow when the target moves (an NPC, an enemy, a boss). */
  entity?: number;
  /** What is there, in a few plain words: "Pell", "the Reading Room lantern", "the way to Icefall Ascent". */
  label: string;
}

export interface QuestView {
  id: string;
  title: string;
  state: "inactive" | "active" | "done";
  /** Zero-based current stage. */
  stage: number;
  /** The stage's short title as written in the spec. */
  text: string;
  progress: number;
  goal: number;
  main: boolean;
  /** Open world: the mission kind, when the quest is a mission. */
  kind?: "story" | "side" | "activity" | "finale";
  /** Open world: seconds left on the stage timer, -1 when there is none. */
  timeLeft?: number;
  /** Open world: the stage's fail conditions in plain words ("Keep Dana alive", "Do not wreck the van"). */
  fails?: string[];
  /**
   * Engine-written instruction for the current stage: what to do, to what, how many
   * and where, in plain words ("Bring 3 Lost Pages to Pell in the Drowned Stacks").
   * Composed in code from the objective and the world, so it is always explicit and
   * always true. This, not `text`, is what the tracker shows.
   */
  instruction: string;
  /** Where to go for the current stage, or null when there is no single place. */
  target: ObjectiveTarget | null;
}

/**
 * The single next thing to do on the main path. Unlike a quest's instruction, the
 * guide works back through whatever is in the way: if the stage needs a place behind
 * a locked gate, the guide says to get the key and where it is.
 */
export interface GuideView {
  /** Plain imperative sentence: "Open the chest in Glimmerdeep Caverns to get the Glacier Key." */
  instruction: string;
  /** Why this is the next step when it is not the quest stage itself: "The gate to Beacon Crown needs the Glacier Key." Empty otherwise. */
  reason: string;
  target: ObjectiveTarget | null;
  // K1 clarity (docs/FLESHOUT.md); absent in games and builds that do not fill them.
  /**
   * How to do it, when the instruction alone does not say: the control and the method
   * in one plain sentence with control tokens ("Hold {interact} beside a car to take it.").
   * Engine-written. "" or absent when the instruction is enough.
   */
  how?: string;
  /** Live count for the step, when it has one: 2 of 5 crates. */
  progress?: { n: number; of: number };
  /** What comes after this step, at most two short engine-written lines, so the player sees where it is heading. */
  after?: string[];
}

export interface DialogueView {
  id: string;
  who: string;
  name: string;
  text: string;
  emote: string;
  choices: { text: string; enabled: boolean }[];
}

export interface PlayerView {
  entity: number;
  hp: number;
  maxHp: number;
  abilities: string[];
  /** Item id to count. */
  inventory: Record<string, number>;
  weapons: { primary: string; secondary: string; special: string };
  /** 0..1 cooldown fill for each action; 1 means ready. */
  cooldowns: { attack: number; secondary: number; special: number; dash: number };
  level: number;
  xp: number;
  xpNext: number;
  upgrades: Record<string, number>;
  /** Quick-slot consumable item id, or "". */
  quickItem: string;
  /** Open world (C1): armour left, 0..1 of what the worn armour started with; absent or 0 when none is worn. */
  armor?: number;
}

export type SimMode =
  | "title" | "intro" | "playing" | "dialogue" | "levelup" | "shop" | "transition" | "dead" | "won" | "lost"
  /** Open world: a menu is open (state.open.menu); the world is frozen. */
  | "menu"
  /** Open world: the mission offer card is showing (state.open.offer); the world is frozen. */
  | "offer"
  /** Open world: a mission stage failed (state.open.failed); retry or abandon. */
  | "failed"
  /** Open world: sleeping through the night; the clock runs fast, input is ignored. */
  | "sleep";

export interface SimStats {
  ticks: number;
  deaths: number;
  kills: number;
  damageDealt: number;
  damageTaken: number;
  itemsCollected: number;
  secretsFound: number;
}

export interface SimState {
  tick: number;
  mode: SimMode;
  areaId: string;
  /** Room the player is in, or "". */
  roomId: string;
  entities: readonly EntityView[];
  player: PlayerView;
  quests: QuestView[];
  dialogue: DialogueView | null;
  /** Upgrade ids on offer while mode is "levelup". */
  draft: string[];
  shop: { npc: string; items: { item: string; price: number; affordable: boolean }[] } | null;
  boss: { ref: string; name: string; title: string; hp: number; maxHp: number; phase: number; phases: number } | null;
  /** Where the camera wants to look, and the bounds it must stay inside. */
  camera: { x: number; y: number; bounds: { x: number; y: number; w: number; h: number } | null };
  flags: Record<string, boolean>;
  vars: Record<string, number>;
  /**
   * Timed waves of the current region. `ids` (optional, additive) are the entity ids of the
   * wave's enemies still alive, so the HUD can mark the last few on screen or at its edge.
   */
  wave: { n: number; of: number; remaining: number; nextIn: number; ids?: number[] } | null;
  /**
   * #30: while the player is shut in a room until its foes are beaten (a sealed room or arena
   * lock), the entity ids of the foes still keeping it shut, so the HUD can mark the last few.
   * Absent otherwise (optional, additive).
   */
  sealFoes?: number[];
  lighting: string;
  weather: string;
  music: string;
  /** 1 normally; below 1 during slow motion. Hit-stop is expressed as 0. */
  timeScale: number;
  stats: SimStats;
  /** Seconds left when the game has a time limit, else -1. */
  timeLeft: number;
  /** What to do next, or null on the title and intro screens and after the game ends. */
  guide: GuideView | null;
  /** Present only in open-world games (spec.open). */
  open?: OpenView;
  /**
   * While the player is down (mode "dead", and the "lost" screen after a permadeath fall): what
   * knocked them down, where, and what to try next, written by the engine. The model's lose text
   * only for a fall to the boss it names or in that boss's region. Absent otherwise.
   */
  deathText?: string;
  /**
   * #134: the heading of the down card, written by the engine from the same cause as
   * `deathText`: "You fell" for a fall, "Knocked down" for anything else. Present exactly
   * when `deathText` is. Older builds leave it out; the HUD then says "Knocked down".
   */
  deathTitle?: string;
}

/* --------------------------------------------------------- open world views */

export interface ClockView {
  /** Hour of day, 0 to 24 with fractions. */
  hour: number;
  /** Day number, starting at 1. */
  day: number;
  phase: "dawn" | "day" | "dusk" | "night";
  /** Sun light 0 (midnight) to 1 (noon), for renderers. */
  sun: number;
}

export interface WantedView {
  /** Stars, 0 to max. */
  level: number;
  max: number;
  /** 0..1 heat toward the next star. */
  heat: number;
  /** Pursuers have lost sight of the player: stars flash and the search circle shows. */
  searching: boolean;
  /** Seconds unseen so far, and how many drop the next star (0..1 fill for the HUD). */
  escape: number;
  search: { x: number; y: number; r: number } | null;
}

export interface VehicleView {
  entity: number;
  ref: string;
  name: string;
  kind: string;
  hp: number;
  maxHp: number;
  /** Current and top speed in tiles per second. */
  speed: number;
  maxSpeed: number;
  owned: boolean;
  /** Mounted weapon id, or "". */
  weapon: string;
}

export interface ArsenalView {
  /** Weapon ids held, in wheel order. */
  weapons: string[];
  current: number;
  /** Rounds in the current magazine and its size; -1 for weapons without ammo. */
  mag: number;
  magMax: number;
  /** Reserve rounds by weapon id. */
  reserve: Record<string, number>;
  /** 0..1 reload progress, 1 when not reloading. */
  reload: number;
}

export interface BuildView {
  /** Block item in hand. */
  item: string;
  block: string;
  /** Target cell. */
  x: number;
  y: number;
  ok: boolean;
  /** Why it cannot be placed, in plain words, when ok is false. */
  why: string;
}

export interface RecipeView {
  id: string;
  item: string;
  n: number;
  /** All inputs are held. */
  can: boolean;
  /** Station block id needed, "" for none, and whether one is in reach. */
  station: string;
  near: boolean;
}

export interface MapMarker {
  id: string;
  /** What to draw: a POI kind, a mission kind, or one of target, waypoint, vehicle, enemy, enforcer, race, home, custom. */
  icon: string;
  /** Area the marker is in; markers in an interior show at its door on the world map. */
  area: string;
  x: number;
  y: number;
  label: string;
  /** Follow this entity when it moves. */
  entity?: number;
  /** Clamp to the minimap edge when off it (the current target and waypoint). */
  pin: boolean;
}

export interface MissionOfferView {
  quest: string;
  kind: "story" | "side" | "activity" | "finale";
  title: string;
  /** Who offers it, by name. */
  giver: string;
  /** The quest's description: what happens, in a sentence or two. */
  desc: string;
  /** Engine-written: the first step and where ("Steal the van parked at Pier 4"). */
  first: string;
  /** Money the mission pays, already in currency units, and the currency's item id. */
  reward: number;
  currency: string;
  /** Other rewards in plain words ("Wrench's respect", "Iron Pick recipe"). */
  extras: string[];
  /**
   * Seconds the first timed step allows, measured from where the player will start it (absent: no step is
   * timed). The clock does not run inside the giver's building; it starts once the player is outside.
   */
  timeLimit?: number;
  /** Engine-written: which step is timed and when its clock starts ("Step 1 is timed: 45 seconds, from when you step outside."). */
  timeText?: string;
  /** Engine-written: what fails the mission besides the time, in plain words ("Do not wreck the Cargo Van"). */
  fails?: string[];
}

export interface OpenView {
  /** Spec region id of the district under the player (the area's own region inside interiors). */
  region: string;
  clock: ClockView;
  /** Null when the game has no wanted system. */
  wanted: WantedView | null;
  /** The vehicle the player is in, or null on foot. */
  vehicle: VehicleView | null;
  /** Null unless spec.open.arsenal. */
  arsenal: ArsenalView | null;
  /** Null unless the player is in build mode. */
  build: BuildView | null;
  /** Known recipes; empty in games without recipes. */
  recipes: RecipeView[];
  /**
   * S4: contents of the storage box the player opened (shown with menu "inventory"), item id
   * to count; null or absent when no box is open. The `storage` UI command moves items.
   */
  storage?: Record<string, number> | null;
  menu: OpenMenu | null;
  markers: MapMarker[];
  waypoint: { x: number; y: number } | null;
  /**
   * Explored chunks of the open area as a bitset in base64 (bit i = chunk i, row-major).
   * The map draws unexplored chunks as fog.
   */
  explored: string;
  /**
   * Tiles changed from the built world in the current area (mining, building, breaking):
   * flat triples [cell index, tile, block index]. `rev` increases on every change so
   * renderers can rebuild only when it moves.
   */
  edits: { rev: number; cells: number[] };
  offer: MissionOfferView | null;
  /** While mode is "failed". */
  failed: { quest: string; title: string; why: string; canRetry: boolean } | null;
  /** Amount of the game's currency held (also in the inventory), for the HUD counter. */
  money: number;
  /** Reputation -100..100 by faction id. */
  rep: Record<string, number>;
  /*
   * Fleshing out (docs/FLESHOUT.md). Every field below is optional: a system that is not
   * in the game (or not built yet) leaves its field absent, and HUD code reads `?.`.
   */
  /** K1 clarity: the lesson on screen during the first minutes, or null. */
  tutorial?: TutorialView | null;
  /** K1 clarity: what there is to do right now besides the tracked step, nearest first (the free-roam list). */
  todo?: TodoView[];
  /** M1 story: the act the story is in, or null when the game has no acts. */
  act?: {
    n: number;
    of: number;
    title: string;
    /** The act's intro sentence (model-written, shown as written on the act banner). */
    intro?: string;
    /** Seconds the act banner has left on screen; 0 or absent when it is not showing. */
    banner?: number;
  } | null;
  /** M1 story: the phone or radio call on screen, or null. */
  call?: CallView | null;
  /** M1 stealth: null unless a stage with a spotted fail or a tail objective is active, or the player is sneaking. */
  stealth?: StealthView | null;
  /** L1 life: who is with the player. */
  companions?: CompanionView[];
  /** L1 life: the bystander, companion or animal the player is facing and what can be done with them, or null. */
  nearby?: NearbyView | null;
  /** L1 life: the street event in progress near the player, or null. */
  event?: WorldEventView | null;
  /** X1 exploration. */
  explore?: ExploreView | null;
  /** V1 survival depth: null when the game has no needs. */
  needs?: NeedsView | null;
  /** C1 city depth: the side job in progress, or null. */
  job?: JobView | null;
  /** C1 city depth: every property and whether it is owned. */
  properties?: PropertyView[];
}

/** K1: one lesson of the opening tutorial. Text is engine-written with control tokens like hints. */
export interface TutorialView {
  /** What it teaches: "move", "look", "interact", "map", "drive", "gather", "craft", ... */
  about: string;
  text: string;
  /** 1-based position in the lesson list, and its length. */
  step: number;
  of: number;
}

/** K1: something available to do. */
export interface TodoView {
  id: string;
  /** "story" | "side" | "activity" | "finale" | "job" | "property" | "event" | "secret" | "shop" */
  kind: string;
  title: string;
  /** Engine-written: who or what and where ("Talk to Rook at the Tin Anchor, Harbor Row"). */
  text: string;
  area: string;
  x: number;
  y: number;
  /** Path distance in tiles when known, else straight-line. */
  dist: number;
  /** The quest id to pass to the `track` command, when it can be tracked. */
  quest?: string;
  /** True for the mission the player chose with `track` (the guide and the beacon follow it). */
  tracked?: boolean;
}

/** M1: a call from a character. Does not stop play. */
export interface CallView {
  /** NPC id and display name. */
  from: string;
  name: string;
  text: string;
  /** Seconds left on screen. */
  t: number;
}

/** M1: how hidden the player is. */
export interface StealthView {
  /** The player is sneaking. */
  sneaking: boolean;
  /** 0 unseen .. 1 spotted: how far the most suspicious watcher's notice has filled. */
  notice: number;
  /** Tail objectives: -1 too close, 0 good, 1 falling behind. Absent otherwise. */
  tail?: number;
  /** Tail objectives: the target's entity (the NPC, or the vehicle it drives), the distance to it and the band to keep (tiles), and 0..1 of the lost timer. */
  target?: number;
  dist?: number;
  near?: number;
  far?: number;
  lost?: number;
  /** Watchers near the player whose sight matters now, for sight cones: where they look (radians), how far they see in a cone of how many degrees, and their notice 0..1. */
  watchers?: WatcherView[];
}

/** M1: one watcher's sight, for the sight cone the renderer draws. */
export interface WatcherView {
  entity: number;
  x: number;
  y: number;
  dir: number;
  range: number;
  cone: number;
  notice: number;
}

/** L1 */
export interface CompanionView {
  npc: string;
  name: string;
  entity: number;
  hp: number;
  maxHp: number;
  state: "follow" | "wait" | "fight" | "down" | "riding";
}

/** L1: what the interact prompt offers for a living thing. */
export interface NearbyView {
  entity: number;
  name: string;
  /** Acts in the order the prompt lists them; the first is what a plain press of interact does. Labels are engine-written. */
  acts: { id: string; label: string }[];
}

/** L1 */
export interface WorldEventView {
  kind: string;
  /** Engine-written: what is happening and what the player can do ("A thief is robbing someone. Stop him."). */
  text: string;
  x: number;
  y: number;
  /** Seconds until it ends on its own. */
  timeLeft: number;
}

/** X1 */
export interface ExploreView {
  /** 0 on the ground, 1 on a rooftop or ledge. */
  level: number;
  /** What the jump or interact button would do here: "" | "climb" | "drop" | "zip" | "vault" | "enter" | "search". */
  prompt: string;
  /** Hidden collectibles found and their total; total 0 when the game has none. */
  found: number;
  total: number;
  /** Stashes found and their total. */
  stashes: number;
  stashTotal: number;
  /**
   * X1 additions. `prompt` may also be "jump" (across to the next roof). `what` names what the
   * prompt acts on, engine-written ("the ladder", "the drainpipe", "the hidden stash"), "" for nothing.
   * `foundIds` lists the secrets already found (the 3D layer hides their glint).
   */
  what?: string;
  foundIds?: string[];
}

/**
 * V1: each 0 (empty) .. 1 (full); absent when that need is off. The view is also present
 * (with neither need) in games with animals, crops or fishing but no needs, for the
 * optional fields below.
 */
export interface NeedsView {
  hunger?: number;
  warmth?: number;
  /**
   * What the interact button does here now, engine-written with control tokens
   * ("{interact} Feed the Ridge Goat (1 of 2)"). `act` is feed, harvest, plant, cast,
   * reel, collect; `x, y` is the thing it acts on; `entity` the animal when there is one.
   */
  prompt?: { act: string; label: string; x: number; y: number; entity?: number } | null;
  /** The fishing line while it is out: where the bobber floats, and "wait" or "bite". */
  fishing?: { state: "wait" | "bite"; x: number; y: number } | null;
  /** Planted crops in the current area near the player: flat [x, y, stage, stages] per crop (tile coordinates). */
  crops?: number[];
}

/** C1 */
export interface JobView {
  job: string;
  name: string;
  kind: string;
  /** Engine-written current step ("Drive the fare to the Glass Arcade"). */
  instruction: string;
  target: ObjectiveTarget | null;
  /** Fares, deliveries or targets done this run, and money earned this run. */
  done: number;
  earned: number;
  /** Seconds left for the current step, -1 when untimed. */
  timeLeft: number;
  /** "offer": the player can start this job here (the prompt); "running": it is in progress. Absent = running. */
  state?: "offer" | "running";
  /** What the next fare, delivery or target pays, in currency units. */
  pay?: number;
}

/** C1 */
export interface PropertyView {
  id: string;
  name: string;
  owned: boolean;
  /** In currency units. */
  price: number;
  /** Per day, in currency units. */
  income: number;
  x: number;
  y: number;
  /** The player stands at its door: the buy prompt (not owned) or the visit (owned). */
  here?: boolean;
  /** Income waiting to be collected there, in currency units. */
  bank?: number;
  /** Owning it makes it a safehouse. */
  safehouse?: boolean;
}

/**
 * A browser save of an open-world game (or any game with spec.open.save). The runtime
 * writes it to local storage; the sim only produces and consumes `sim`.
 */
export interface SaveGame {
  v: 1;
  /** Game id and published version (or "draft") the save belongs to. */
  game: string;
  version: string;
  seed: number;
  /** Hash of the spec JSON, so a save is never loaded into a different game. */
  specHash: string;
  /** When it was written (runtime clock; the sim never reads clocks). */
  savedAt: number;
  /** Shown on the continue screen: "Day 3, Harbor Row, 4 of 6 story missions". */
  label: string;
  /** Sim.save() output. */
  sim: string;
}

/* ------------------------------------------------------------------ events */

/** Things that happened this tick. Renderers, audio and UI react to these. */
export type SimEvent =
  | { t: "hit"; target: number; source: number; dmg: number; x: number; y: number; crit: boolean; element: string; killed: boolean }
  /** `src` (optional, added for verify's damage split): the entity that dealt the hit (a projectile's shooter), 0 for the world (hazards, falls, status ticks with no owner). */
  | { t: "player_hurt"; dmg: number; x: number; y: number; src?: number }
  | { t: "blocked"; target: number; x: number; y: number }
  | { t: "death"; id: number; kind: EntityKind; ref: string; x: number; y: number }
  | { t: "spawn"; id: number; kind: EntityKind; ref: string; x: number; y: number }
  | { t: "move_fx"; fx: "jump" | "double_jump" | "land" | "dash" | "wall_jump" | "step" | "ground_pound" | "splash" | "bounce"; id: number; x: number; y: number }
  | { t: "attack"; id: number; weapon: string; kind: string; x: number; y: number; dir: number; combo: number }
  | { t: "shoot"; id: number; variant: string; x: number; y: number; dir: number }
  | { t: "tell"; id: number; pattern: string; x: number; y: number }
  /** `source`: the entity that blew up (a vehicle), when there is one. `chain`: another blast set it off. */
  | { t: "explosion"; x: number; y: number; r: number; element: string; source?: number; chain?: boolean }
  | { t: "pickup"; item: string; n: number; x: number; y: number }
  | { t: "object"; id: number; ref: string; type: string; state: "open" | "close" | "on" | "off" | "break" | "use"; x: number; y: number }
  | { t: "checkpoint"; x: number; y: number }
  | { t: "quest"; quest: string; state: "started" | "advanced" | "done"; text: string }
  | { t: "toast"; text: string }
  | { t: "banner"; text: string; sub: string }
  /**
   * A tutorial hint. `text` is written by the engine and may contain control tokens in
   * braces ({move}, {jump}, {attack}, {secondary}, {special}, {dash}, {interact}, {item})
   * that the HUD replaces with the right key, button or touch control for the device in use.
   */
  | { t: "hint"; about: string; text: string }
  | { t: "dialogue"; state: "open" | "node" | "close"; id: string }
  | { t: "boss"; ref: string; state: "intro" | "phase" | "defeated"; phase: number; bark: string }
  | { t: "wave"; n: number; of: number; state: "start" | "cleared" }
  | { t: "ability"; ability: string }
  | { t: "levelup"; level: number }
  | { t: "upgrade"; id: string }
  | { t: "shake"; amount: number }
  | { t: "hitstop"; ticks: number }
  | { t: "flash"; color: string }
  | { t: "area"; from: string; to: string }
  | { t: "ambience"; lighting: string; weather: string; music: string }
  | { t: "respawn"; x: number; y: number }
  /** `title`: the ending's title when the story chose one (spec.open.story.endings), for the end screen. */
  | { t: "end"; result: "won" | "lost"; text: string; title?: string }
  // Open world events (docs/OPENWORLD.md). The comment names the work package that emits each.
  /** S2 */
  | { t: "vehicle"; id: number; ref: string; state: "enter" | "exit" | "wreck" | "horn" | "siren_on" | "siren_off" | "skid"; x: number; y: number }
  /** S2: a vehicle hit something; speed in tiles per second at impact. */
  /** `other`: the entity hit (0 or absent for a wall). `nx, ny`: unit direction from the vehicle toward what it hit. `dmg`: hit points lost. */
  | { t: "crash"; id: number; x: number; y: number; speed: number; other?: number; nx?: number; ny?: number; dmg?: number }
  /** A vehicle entered a new damage stage (destruction.ts): dented, smoking, burning, wreck, or gone. */
  | ({ t: "destruct" } & import("./destruction").DestructEvent)
  /** S3 */
  | { t: "wanted"; level: number; from: number }
  /** S3: a crime the law saw. */
  | { t: "crime"; crime: string; x: number; y: number }
  /** S3 */
  | { t: "weapon"; weapon: string; state: "switch" | "reload" | "reloaded" | "empty" | "pickup" }
  /** S3: money changed by n (negative when spent or lost). */
  | { t: "money"; n: number; total: number }
  /** S3 */
  | { t: "rep"; faction: string; value: number; attitude: "hostile" | "neutral" | "friendly" }
  /** S5 */
  | { t: "mission"; quest: string; state: "offered" | "started" | "passed" | "failed" | "retry" | "abandoned"; title: string; text: string; reward: number }
  /** S5: a race checkpoint passed, i of n (1-based). */
  | { t: "race"; quest: string; i: number; of: number; x: number; y: number }
  /** S1 */
  | { t: "clock"; phase: "dawn" | "day" | "dusk" | "night"; day: number }
  /** S1: a point of interest seen for the first time. */
  | { t: "discover"; poi: string; name: string; kind: string }
  /** S1: the game reached a save point; the runtime writes a SaveGame. */
  | { t: "save"; label: string }
  /** S4: tile index is y * area.w + x. */
  | { t: "block"; state: "hit" | "mined" | "placed"; block: string; x: number; y: number; progress: number }
  /** S4 */
  | { t: "craft"; recipe: string; item: string; n: number }
  // Fleshing out open worlds (docs/FLESHOUT.md). The comment names the work package that emits each.
  /** L1: an entity says a line out loud (a bark, a bystander's answer, a plea). */
  | { t: "say"; id: number; who: string; text: string }
  /** L1 */
  | { t: "world_event"; kind: string; state: "start" | "done" | "missed"; text: string; x: number; y: number }
  /** L1 */
  | { t: "companion"; npc: string; state: "joined" | "left" | "down" | "up" }
  /** M1 */
  | { t: "call"; from: string; name: string; text: string }
  /** M1: a story act begins. */
  | { t: "act"; n: number; title: string; text: string }
  /** M1 */
  | { t: "stealth"; state: "hidden" | "noticed" | "spotted" }
  /** X1 */
  | { t: "climb"; state: "up" | "down" | "zip" | "vault"; x: number; y: number }
  /** X1: a stash or collectible found. */
  | { t: "secret"; kind: string; found: number; total: number; x: number; y: number }
  /** X1: the player goes into or comes out of an ordinary building. */
  | { t: "building"; state: "enter" | "leave"; x: number; y: number }
  /** V1 */
  | { t: "need"; need: string; state: "low" | "empty" | "ok" }
  /** V1 */
  | { t: "eat"; item: string }
  /** V1 */
  | { t: "tame"; creature: string; name: string }
  /** V1: a crop reached its last stage. */
  | { t: "grown"; block: string; x: number; y: number }
  /** V1 */
  | { t: "fish"; state: "cast" | "bite" | "catch" | "miss"; item: string }
  /** C1 */
  | { t: "job"; job: string; state: "start" | "step" | "done" | "failed"; pay: number; text: string }
  /** C1 */
  | { t: "property"; property: string; state: "bought" | "income"; n: number }
  /** C1: the law caught the player instead of killing them. */
  | { t: "busted"; cost: number }
  /** C1 */
  | { t: "sell"; item: string; n: number; money: number }
  /** K1: a tutorial lesson was shown or completed. */
  | { t: "lesson"; about: string; state: "show" | "done" };

/* --------------------------------------------------------------------- sim */

export interface SimOptions {
  spec: GameSpec;
  world: BuiltWorld;
  seed: number;
  /** Skip title and intro and start in "playing". Bots and tests use this. */
  autostart?: boolean;
  /**
   * Multipliers found by auto-balance, applied on top of tier tables.
   * Keys: "enemy.hp", "enemy.damage", "boss.hp", "boss.damage", "player.damage", or "<id>.hp" etc.
   */
  balance?: Record<string, number>;
}

/** Test and verification hooks: put the game into a specific situation. */
export interface Injection {
  area?: string;
  anchor?: string;
  pos?: { x: number; y: number };
  hpPct?: number;
  flags?: Record<string, boolean>;
  vars?: Record<string, number>;
  items?: Record<string, number>;
  abilities?: string[];
  /** Quest id to stage index (use -1 for done). */
  quests?: Record<string, number>;
  /** Force a boss to a phase (0-based) at the health that begins it. */
  bossPhase?: { ref: string; phase: number };
  /** Remove all enemies in the current area. */
  clearEnemies?: boolean;
  /** Player takes no damage. */
  godMode?: boolean;
  // Open world
  /** Clock hour 0-24. */
  hour?: number;
  wanted?: number;
  /** Put the player in a new vehicle of this id, owned. */
  vehicle?: string;
  rep?: Record<string, number>;
  recipes?: string[];
  /** Reveal the whole map. */
  explore?: boolean;
  /**
   * Seal block ids whose walls in the open area are already broken through (a playthrough
   * mined them on the way): every tile of those blocks is cleared.
   */
  seals?: string[];
  // Fleshing out open worlds (docs/FLESHOUT.md)
  /** Needs by id ("hunger", "warmth") set to 0..1. */
  needs?: Record<string, number>;
  /** NPC ids made companions. */
  companions?: string[];
  /** Property ids owned. */
  properties?: string[];
  /** Start this street event near the player. */
  worldEvent?: string;
  /** Story act (1-based). */
  act?: number;
  /** Skip the opening tutorial (bots that do not need it set this). */
  noTutorial?: boolean;
  /** Fail the running stage of this mission now, as a fail condition would (playtests drill Retry with it). */
  failQuest?: string;
}

export interface Sim {
  readonly spec: GameSpec;
  readonly world: BuiltWorld;
  /** Live state. Treat as read-only; it is updated in place each step. */
  readonly state: SimState;
  /** Advance exactly one tick. */
  step(input: InputFrame): void;
  /** Events since the last call. */
  drainEvents(): SimEvent[];
  inject(injection: Injection): void;
  /** Serialise for checkpoints and tests. */
  save(): string;
  load(saved: string): void;
  /** Collision queries for bots and tools. */
  solidAt(x: number, y: number): boolean;
  /** Open world: block id at a tile of the current area after edits, "" for none. */
  blockAt?(x: number, y: number): string;
}

export type CreateSim = (options: SimOptions) => Sim;
