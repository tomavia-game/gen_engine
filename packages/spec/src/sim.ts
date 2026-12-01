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
} as const;

/** UI-originated commands. At most one per tick. */
export type UiCommand =
  | { type: "start" }
  | { type: "dialogue_advance" }
  | { type: "dialogue_choice"; index: number }
  | { type: "pick_upgrade"; index: number }
  | { type: "shop_buy"; item: string }
  | { type: "close" }
  | { type: "respawn" };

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
}

export const NO_INPUT: InputFrame = { moveX: 0, moveY: 0, aimX: 0, aimY: 0, buttons: 0 };

/* ------------------------------------------------------------- read models */

export type EntityKind = "player" | "enemy" | "boss" | "npc" | "object" | "pickup" | "projectile" | "zone";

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
}

export type SimMode =
  | "title" | "intro" | "playing" | "dialogue" | "levelup" | "shop" | "transition" | "dead" | "won" | "lost";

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
  wave: { n: number; of: number; remaining: number; nextIn: number } | null;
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
}

/* ------------------------------------------------------------------ events */

/** Things that happened this tick. Renderers, audio and UI react to these. */
export type SimEvent =
  | { t: "hit"; target: number; source: number; dmg: number; x: number; y: number; crit: boolean; element: string; killed: boolean }
  | { t: "player_hurt"; dmg: number; x: number; y: number }
  | { t: "blocked"; target: number; x: number; y: number }
  | { t: "death"; id: number; kind: EntityKind; ref: string; x: number; y: number }
  | { t: "spawn"; id: number; kind: EntityKind; ref: string; x: number; y: number }
  | { t: "move_fx"; fx: "jump" | "double_jump" | "land" | "dash" | "wall_jump" | "step" | "ground_pound" | "splash" | "bounce"; id: number; x: number; y: number }
  | { t: "attack"; id: number; weapon: string; kind: string; x: number; y: number; dir: number; combo: number }
  | { t: "shoot"; id: number; variant: string; x: number; y: number; dir: number }
  | { t: "tell"; id: number; pattern: string; x: number; y: number }
  | { t: "explosion"; x: number; y: number; r: number; element: string }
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
  | { t: "end"; result: "won" | "lost"; text: string };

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
}

export type CreateSim = (options: SimOptions) => Sim;
