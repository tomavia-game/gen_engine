/**
 * GameData: every piece of mutable simulation state, in one plain-data tree.
 * `save()` serialises exactly this; nothing else in the Game instance needs
 * saving (grid, spatial hash and lookup maps are rebuilt from it).
 */
import type { SimState } from "@gen/spec";

export interface WeaponSlot {
  /** Weapon id, "" for an empty slot. */
  id: string;
  kind: string;
  cd: number;
  cdMax: number;
  /** Buffered press, seconds left. */
  buf: number;
  combo: number;
  comboT: number;
  charge: number;
  charging: boolean;
  /** Boomerang entity id while out. */
  out: number;
  pulseT: number;
  orbs: number[];
}

export interface Swing {
  slot: number;
  t: number;
  dur: number;
  dir: number;
  combo: number;
  final: boolean;
  shape: "cone" | "line" | "circle";
  reach: number;
  /** Cone half-angle or line half-width. */
  w: number;
  dmg: number;
  kb: number;
  element: string;
  hits: number[];
  weapon: string;
}

export interface PlayerData {
  coyote: number;
  jumpBuf: number;
  dashBuf: number;
  interactBuf: number;
  jumping: boolean;
  cut: boolean;
  airJumps: number;
  airDash: number;
  dashT: number;
  dashDirX: number;
  dashDirY: number;
  dashCd: number;
  dashCdMax: number;
  wallT: number;
  wallDir: number;
  wallLock: number;
  /** 0 none, 1 hang, 2 slam. */
  pound: number;
  poundT: number;
  climbing: boolean;
  hurtLock: number;
  /** Seconds the block has been held, -1 when not blocking. */
  blockT: number;
  inWater: boolean;
  safeX: number;
  safeY: number;
  safeT: number;
  aimDir: number;
  swing: Swing | null;
  lungeT: number;
  regenAcc: number;
  godMode: boolean;
  sprinting: boolean;
  moved: boolean;
  /** Seconds the player has been continuously grounded (for safe spots). */
  groundT: number;
  lastHp: number;
}

export interface AreaMemory {
  /** Spawn uids that must not respawn (killed, collected, opened). */
  gone: string[];
  /** Object state by spawn uid. */
  objs: Record<string, Record<string, unknown>>;
  /** Tile overrides by cell index. */
  tiles: Record<string, number>;
  visited: boolean;
  /** Dormant spawns already woken this visit (ambush). */
  woke?: string[];
}

export interface QuestData {
  id: string;
  state: "inactive" | "active" | "done";
  stage: number;
  progress: number;
  /** survive/defend: seconds accumulated in this stage. */
  timer: number;
  /** Counter value when the stage began (defeat objectives count kills after it). */
  base: number;
  /**
   * Items handed in toward each deliver stage of this run of the quest, by stage index. Two
   * stages that each ask for one Strongbox for Marta need two hand-ins (absent in older saves).
   */
  got?: Record<number, number>;
  /** defend: seconds until the next attackers come at the target while nothing threatens it. */
  assault?: number;
}

export interface GameData {
  v: 1;
  seed: number;
  rng: number;
  nextId: number;
  prevButtons: number;
  state: SimState;
  pl: PlayerData;
  slots: WeaponSlot[];
  hitstop: number;
  slowT: number;
  slowScale: number;
  /** Seconds of play (mode "playing"), scaled by slow motion. */
  playTime: number;
  areas: Record<string, AreaMemory>;
  checkpoint: { area: string; x: number; y: number };
  /** Rooms currently sealed, by room id. */
  sealed: string[];
  /** #221: rooms already cleared once (SIM_ROOM_CLEARED on); a room signals `room_cleared` once a game. Absent in older saves. */
  roomsCleared?: string[];
  bossId: number;
  bossDoneT: number;
  /** One-shot hints already shown, by "about". */
  hints: string[];
  /** Ids of entity kinds seen (first-enemy hint). */
  seenEnemy: boolean;
  seenInteract: boolean;
  /** Logic. */
  quests: QuestData[];
  rulesFired: string[];
  ruleTimers: Record<string, number>;
  /**
   * The open conversation. `at` is the stage index of every quest active when it opened, taken
   * before the talk objective and hand-ins ran: an advance_quest the conversation runs completes
   * only that stage (logic/dialogue.ts). Absent in saves made before it existed.
   */
  dialogue: { id: string; node: string; npc?: string; at?: Record<string, number> } | null;
  introLine: number;
  /** Pending level-up drafts. */
  drafts: number;
  modeAfter: string;
  transition: { area: string; anchor: string; t: number; x: number; y: number } | null;
  /**
   * The region's waves. `spawned` is every wave enemy still alive; `by` (absent in older saves) the
   * ones of each wave not yet cleared, by wave number, so overlapping waves each clear on their own (#137).
   */
  wave: { n: number; of: number; t: number; seconds: number; spawned: number[]; active: boolean; region: string; by?: Record<number, number[]> } | null;
  /** Region ids where enemies are buffed (percent). */
  buffs: Record<string, number>;
  deadT: number;
  endText: string;
  /**
   * A win or loss that fired while a conversation was open, held until the player closes it so
   * the last lines (a verdict, a banner) are read before the end card (#155). Regional games only;
   * absent when nothing is held and in saves made before it existed.
   */
  pendingEnd?: { result: "won" | "lost"; text: string; tick: number };
  /** Upgrade stat totals, derived but cached. */
  hpBelowFired: Record<string, boolean>;
  varReached: Record<string, boolean>;
  warned: string[];
  /** Boss ids defeated this run. */
  bossesDown: string[];
  /** Regions entered at least once. */
  regionsSeen: string[];
  /** Landmark anchors reached (enter_landmark). */
  landmarksSeen: string[];
  /** Kill counts by enemy id (defeat objectives). */
  killsBy: Record<string, number>;
  /** Uses by object id or tag (activate objectives). */
  used: Record<string, number>;
  /** NPC ids talked to. */
  talked: string[];
  /** Items delivered: "item>to" to count. */
  delivered: Record<string, number>;
  /**
   * How many of each item the player has gained that its kind does not keep in the inventory (armour worn at
   * once, a heart that heals, a blueprint learned). A collect objective counts these, or buying the vest a
   * stage asks for would never finish it. Absent in saves from before it existed.
   */
  gained?: Record<string, number>;
  /** Waves cleared in the current region. */
  wavesCleared: number;
  /** Ignore exits until the player has stepped off the one they arrived on. */
  exitGuard: boolean;
  /** Id of the exit the player is riding or driving over right now (the "get off to go in" hint was shown for it); getting off there goes in. Absent in old saves. */
  exitRide?: string;
  /** Guide: recompute instructions and the guide at the end of this step. */
  guideDirty?: boolean;
  /** Guide: tick of the last recompute. */
  guideT?: number;
  /** Guide: no-progress tracking for the current step (see guide/index.ts). */
  nag?: { key: string; best: number; t: number };
  /** Opening lessons waiting their turn, and when the last hint showed (play seconds). */
  hintQ?: string[];
  hintT?: number;
  /** Open-world systems' saved data by system id (open/systems.ts). Absent in other games. */
  ow?: Record<string, unknown>;
}
