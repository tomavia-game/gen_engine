import type { GameSpec } from "./spec";
import type { BuiltWorld } from "./world";
import type { FeelFx, FeelView } from "./feel";
import type { PowerView, StuffView } from "./signature";
import type { EndingView, ShapeView, TallyId } from "./shape";
import type { RegardView, ScarView } from "./living";

export const TICK_HZ = 60;
export const DT = 1 / TICK_HZ;

export const Button = {
  Jump: 1 << 0,
  Attack: 1 << 1,
  Secondary: 1 << 2,
  Special: 1 << 3,
  Dash: 1 << 4,
  Interact: 1 << 5,
  Item: 1 << 6,
  Next: 1 << 7,
  Prev: 1 << 8,
  Reload: 1 << 9,
  Sneak: 1 << 10,
  Power: 1 << 11,
} as const;

export type OpenMenu = "map" | "inventory" | "craft" | "weapons";

export type UiCommand =
  | { type: "start" }
  | { type: "dialogue_advance" }
  | { type: "dialogue_choice"; index: number }
  | { type: "pick_upgrade"; index: number }
  | { type: "shop_buy"; item: string }
  | { type: "close" }
  | { type: "respawn" }
  | { type: "menu"; menu: OpenMenu | "" }
  | { type: "select_weapon"; weapon: string }
  | { type: "craft"; recipe: string; n: number }
  | { type: "build"; item: string }
  | { type: "waypoint"; x: number; y: number; clear?: boolean }
  | { type: "accept" }
  | { type: "decline" }
  | { type: "retry" }
  | { type: "abandon" }
  | { type: "storage"; item: string; n: number }
  | { type: "act"; act: string }
  | { type: "track"; quest: string }
  | { type: "job"; job: string }
  | { type: "buy_property"; property: string }
  | { type: "shop_sell"; item: string; n: number }
  | { type: "eat"; item: string }
  | { type: "call_dismiss" }
  | { type: "approach"; id: string }
  | { type: "accuse"; npc: string }
  | { type: "raise"; pad: string; build: string }
  | { type: "begin_round" };

export interface InputFrame {
  moveX: number;
  moveY: number;
  aimX: number;
  aimY: number;
  buttons: number;
  ui?: UiCommand;
  cursor?: { x: number; y: number };
  look?: number;
}

export const NO_INPUT: InputFrame = { moveX: 0, moveY: 0, aimX: 0, aimY: 0, buttons: 0 };

export type EntityKind = "player" | "enemy" | "boss" | "npc" | "object" | "pickup" | "projectile" | "zone"
  | "vehicle"
  | "ped"
  | "creature";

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
  Hostile: 1 << 9,
  Interactable: 1 << 10,
  Elite: 1 << 11,
  Enraged: 1 << 12,
  Driving: 1 << 13,
  Siren: 1 << 14,
  Pursuing: 1 << 15,
  Neutral: 1 << 16,
  Owned: 1 << 17,
  Wrecking: 1 << 18,
  Ally: 1 << 19,
  Tame: 1 << 20,
  Sneaking: 1 << 21,
  Raised: 1 << 22,
  Wrecked: 1 << 23,
  Flipped: 1 << 24,
  Stopped: 1 << 25,
} as const;

export interface Telegraph {
  shape: "circle" | "line" | "cone" | "rect" | "ring";
  x: number;
  y: number;
  r: number;
  w: number;
  dir: number;
  t: number;
}

export interface GuardSight {
  dir: number;
  half: number;
  range: number;
  near: number;
  alert: boolean;
  rays: number[];
}

export interface EntityView {
  id: number;
  kind: EntityKind;
  ref: string;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  facing: number;
  dir: number;
  anim: Anim;
  animT: number;
  hp: number;
  maxHp: number;
  flags: number;
  hurtT: number;
  scale: number;
  telegraphs: Telegraph[];
  variant: string;
  light: number;
  say?: string;
  level?: number;
  sight?: GuardSight;
}

export interface ObjectiveTarget {
  area: string;
  x: number;
  y: number;
  entity?: number;
  label: string;
}

export interface QuestView {
  id: string;
  title: string;
  state: "inactive" | "active" | "done";
  stage: number;
  text: string;
  progress: number;
  goal: number;
  main: boolean;
  kind?: "story" | "side" | "activity" | "finale";
  timeLeft?: number;
  fails?: string[];
  instruction: string;
  brief?: string;
  target: ObjectiveTarget | null;
}

export interface GuideView {
  instruction: string;
  brief?: string;
  reason: string;
  target: ObjectiveTarget | null;
  how?: string;
  progress?: { n: number; of: number };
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
  inventory: Record<string, number>;
  weapons: { primary: string; secondary: string; special: string };
  cooldowns: { attack: number; secondary: number; special: number; dash: number };
  level: number;
  xp: number;
  xpNext: number;
  upgrades: Record<string, number>;
  quickItem: string;
  armor?: number;
}

export type SimMode =
  | "title" | "intro" | "playing" | "dialogue" | "levelup" | "shop" | "transition" | "dead" | "won" | "lost"
  | "menu"
  | "offer"
  | "failed"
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
  roomId: string;
  entities: readonly EntityView[];
  player: PlayerView;
  quests: QuestView[];
  dialogue: DialogueView | null;
  draft: string[];
  shop: { npc: string; items: { item: string; price: number; affordable: boolean }[] } | null;
  boss: { ref: string; name: string; title: string; hp: number; maxHp: number; phase: number; phases: number } | null;
  camera: { x: number; y: number; bounds: { x: number; y: number; w: number; h: number } | null };
  flags: Record<string, boolean>;
  vars: Record<string, number>;
  wave: { n: number; of: number; remaining: number; nextIn: number; ids?: number[] } | null;
  sealFoes?: number[];
  lighting: string;
  weather: string;
  music: string;
  timeScale: number;
  stats: SimStats;
  timeLeft: number;
  guide: GuideView | null;
  open?: OpenView;
  deathText?: string;
  deathTitle?: string;
  feel?: FeelView;
  power?: PowerView;
  stuff?: StuffView;
  shape?: ShapeView;
  tally?: Partial<Record<TallyId, number>>;
  regard?: RegardView[];
  scars?: ScarView[];
  ending?: EndingView;
}

export interface ClockView {
  hour: number;
  day: number;
  phase: "dawn" | "day" | "dusk" | "night";
  sun: number;
}

export interface WantedView {
  level: number;
  max: number;
  heat: number;
  searching: boolean;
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
  speed: number;
  maxSpeed: number;
  owned: boolean;
  weapon: string;
}

export interface ArsenalView {
  weapons: string[];
  current: number;
  mag: number;
  magMax: number;
  reserve: Record<string, number>;
  reload: number;
}

export interface BuildView {
  item: string;
  block: string;
  x: number;
  y: number;
  ok: boolean;
  why: string;
}

export interface RecipeView {
  id: string;
  item: string;
  n: number;
  can: boolean;
  station: string;
  near: boolean;
}

export interface MapMarker {
  id: string;
  icon: string;
  area: string;
  x: number;
  y: number;
  label: string;
  entity?: number;
  pin: boolean;
}

export interface MissionOfferView {
  quest: string;
  kind: "story" | "side" | "activity" | "finale";
  title: string;
  giver: string;
  desc: string;
  first: string;
  reward: number;
  currency: string;
  extras: string[];
  timeLimit?: number;
  timeText?: string;
  fails?: string[];
}

export interface OpenView {
  region: string;
  clock: ClockView;
  wanted: WantedView | null;
  vehicle: VehicleView | null;
  arsenal: ArsenalView | null;
  build: BuildView | null;
  recipes: RecipeView[];
  storage?: Record<string, number> | null;
  menu: OpenMenu | null;
  markers: MapMarker[];
  waypoint: { x: number; y: number } | null;
  explored: string;
  edits: { rev: number; cells: number[] };
  offer: MissionOfferView | null;
  failed: { quest: string; title: string; why: string; canRetry: boolean } | null;
  money: number;
  rep: Record<string, number>;
  tutorial?: TutorialView | null;
  todo?: TodoView[];
  act?: {
    n: number;
    of: number;
    title: string;
    intro?: string;
    banner?: number;
  } | null;
  call?: CallView | null;
  stealth?: StealthView | null;
  companions?: CompanionView[];
  nearby?: NearbyView | null;
  event?: WorldEventView | null;
  explore?: ExploreView | null;
  needs?: NeedsView | null;
  job?: JobView | null;
  properties?: PropertyView[];
}

export interface TutorialView {
  about: string;
  text: string;
  step: number;
  of: number;
}

export interface TodoView {
  id: string;
  kind: string;
  title: string;
  text: string;
  area: string;
  x: number;
  y: number;
  dist: number;
  quest?: string;
  tracked?: boolean;
}

export interface CallView {
  from: string;
  name: string;
  text: string;
  t: number;
}

export interface StealthView {
  sneaking: boolean;
  notice: number;
  tail?: number;
  target?: number;
  dist?: number;
  near?: number;
  far?: number;
  lost?: number;
  watchers?: WatcherView[];
}

export interface WatcherView {
  entity: number;
  x: number;
  y: number;
  dir: number;
  range: number;
  cone: number;
  notice: number;
}

export interface CompanionView {
  npc: string;
  name: string;
  entity: number;
  hp: number;
  maxHp: number;
  state: "follow" | "wait" | "fight" | "down" | "riding";
}

export interface NearbyView {
  entity: number;
  name: string;
  acts: { id: string; label: string }[];
}

export interface WorldEventView {
  kind: string;
  text: string;
  x: number;
  y: number;
  timeLeft: number;
}

export interface ExploreView {
  level: number;
  prompt: string;
  found: number;
  total: number;
  stashes: number;
  stashTotal: number;
  what?: string;
  foundIds?: string[];
}

export interface NeedsView {
  hunger?: number;
  warmth?: number;
  prompt?: { act: string; label: string; x: number; y: number; entity?: number } | null;
  fishing?: { state: "wait" | "bite"; x: number; y: number } | null;
  crops?: number[];
}

export interface JobView {
  job: string;
  name: string;
  kind: string;
  instruction: string;
  target: ObjectiveTarget | null;
  done: number;
  earned: number;
  timeLeft: number;
  state?: "offer" | "running";
  pay?: number;
}

export interface PropertyView {
  id: string;
  name: string;
  owned: boolean;
  price: number;
  income: number;
  x: number;
  y: number;
  here?: boolean;
  bank?: number;
  safehouse?: boolean;
}

export interface SaveGame {
  v: 1;
  game: string;
  version: string;
  seed: number;
  specHash: string;
  savedAt: number;
  label: string;
  sim: string;
}

export type SimEvent =
  | { t: "hit"; target: number; source: number; dmg: number; x: number; y: number; crit: boolean; element: string; killed: boolean }
  | { t: "player_hurt"; dmg: number; x: number; y: number; src?: number }
  | { t: "blocked"; target: number; x: number; y: number }
  | { t: "death"; id: number; kind: EntityKind; ref: string; x: number; y: number }
  | { t: "spawn"; id: number; kind: EntityKind; ref: string; x: number; y: number }
  | { t: "move_fx"; fx: "jump" | "double_jump" | "land" | "dash" | "wall_jump" | "step" | "ground_pound" | "splash" | "bounce"; id: number; x: number; y: number }
  | { t: "attack"; id: number; weapon: string; kind: string; x: number; y: number; dir: number; combo: number }
  | { t: "shoot"; id: number; variant: string; x: number; y: number; dir: number }
  | { t: "tell"; id: number; pattern: string; x: number; y: number }
  | { t: "explosion"; x: number; y: number; r: number; element: string; source?: number; chain?: boolean }
  | { t: "pickup"; item: string; n: number; x: number; y: number }
  | { t: "object"; id: number; ref: string; type: string; state: "open" | "close" | "on" | "off" | "break" | "use"; x: number; y: number }
  | { t: "checkpoint"; x: number; y: number }
  | { t: "quest"; quest: string; state: "started" | "advanced" | "done"; text: string }
  | { t: "toast"; text: string }
  | { t: "banner"; text: string; sub: string }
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
  | { t: "end"; result: "won" | "lost"; text: string; title?: string }
  | { t: "vehicle"; id: number; ref: string; state: "enter" | "exit" | "wreck" | "horn" | "siren_on" | "siren_off" | "skid"; x: number; y: number }
  | { t: "crash"; id: number; x: number; y: number; speed: number; other?: number; nx?: number; ny?: number; dmg?: number }
  | ({ t: "destruct" } & import("./destruction").DestructEvent)
  | { t: "wanted"; level: number; from: number }
  | { t: "crime"; crime: string; x: number; y: number }
  | { t: "weapon"; weapon: string; state: "switch" | "reload" | "reloaded" | "empty" | "pickup" }
  | { t: "money"; n: number; total: number }
  | { t: "rep"; faction: string; value: number; attitude: "hostile" | "neutral" | "friendly" }
  | { t: "mission"; quest: string; state: "offered" | "started" | "passed" | "failed" | "retry" | "abandoned"; title: string; text: string; reward: number }
  | { t: "race"; quest: string; i: number; of: number; x: number; y: number }
  | { t: "clock"; phase: "dawn" | "day" | "dusk" | "night"; day: number }
  | { t: "discover"; poi: string; name: string; kind: string }
  | { t: "save"; label: string }
  | { t: "block"; state: "hit" | "mined" | "placed"; block: string; x: number; y: number; progress: number }
  | { t: "craft"; recipe: string; item: string; n: number }
  | { t: "say"; id: number; who: string; text: string }
  | { t: "world_event"; kind: string; state: "start" | "done" | "missed"; text: string; x: number; y: number }
  | { t: "companion"; npc: string; state: "joined" | "left" | "down" | "up" }
  | { t: "call"; from: string; name: string; text: string }
  | { t: "act"; n: number; title: string; text: string }
  | { t: "stealth"; state: "hidden" | "noticed" | "spotted" }
  | { t: "climb"; state: "up" | "down" | "zip" | "vault"; x: number; y: number }
  | { t: "secret"; kind: string; found: number; total: number; x: number; y: number }
  | { t: "building"; state: "enter" | "leave"; x: number; y: number }
  | { t: "need"; need: string; state: "low" | "empty" | "ok" }
  | { t: "eat"; item: string }
  | { t: "tame"; creature: string; name: string }
  | { t: "grown"; block: string; x: number; y: number }
  | { t: "power"; power: string; state: "on" | "off" | "use" | "empty" | "ready" | "beat"; x: number; y: number }
  | { t: "stuff"; what: "ignite" | "douse" | "freeze" | "melt" | "charge" | "socket" | "collapse" | "smoke"; x: number; y: number; n: number }
  | { t: "scar"; id: string; region: string; kind: string; text: string }
  | { t: "remember"; npc: string; name: string; n: number; because: string }
  | { t: "shape"; what: "intel" | "approach" | "trouble" | "moment" | "saved" | "round" | "clue" | "accused" | "raised" | "razed" | "heart"; id: string; text: string }
  | { t: "fish"; state: "cast" | "bite" | "catch" | "miss"; item: string }
  | { t: "job"; job: string; state: "start" | "step" | "done" | "failed"; pay: number; text: string }
  | { t: "property"; property: string; state: "bought" | "income"; n: number }
  | { t: "busted"; cost: number }
  | { t: "sell"; item: string; n: number; money: number }
  | { t: "lesson"; about: string; state: "show" | "done" }
  | { t: "feel"; fx: FeelFx; id: number; x: number; y: number; n?: number };

export interface SimOptions {
  spec: GameSpec;
  world: BuiltWorld;
  seed: number;
  autostart?: boolean;
  balance?: Record<string, number>;
}

export interface Injection {
  area?: string;
  anchor?: string;
  pos?: { x: number; y: number };
  hpPct?: number;
  flags?: Record<string, boolean>;
  vars?: Record<string, number>;
  items?: Record<string, number>;
  abilities?: string[];
  quests?: Record<string, number>;
  bossPhase?: { ref: string; phase: number };
  clearEnemies?: boolean;
  godMode?: boolean;
  hour?: number;
  wanted?: number;
  vehicle?: string;
  rep?: Record<string, number>;
  recipes?: string[];
  explore?: boolean;
  seals?: string[];
  needs?: Record<string, number>;
  companions?: string[];
  properties?: string[];
  worldEvent?: string;
  act?: number;
  noTutorial?: boolean;
  failQuest?: string;
}

export interface Sim {
  readonly spec: GameSpec;
  readonly world: BuiltWorld;
  readonly state: SimState;
  step(input: InputFrame): void;
  drainEvents(): SimEvent[];
  inject(injection: Injection): void;
  save(): string;
  load(saved: string): void;
  solidAt(x: number, y: number): boolean;
  blockAt?(x: number, y: number): string;
}

export type CreateSim = (options: SimOptions) => Sim;
