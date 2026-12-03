/**
 * Gameplay elements: small pieces of gameplay written offline by a cheap model,
 * proven by the engine, reviewed by a person and committed as data
 * (docs/ELEMENTS.md). The pipeline offers a few that suit a game and compiles
 * the one a model picks by id.
 *
 * One kind exists so far: the behaviour element, an enemy behaviour no
 * archetype covers. It is a `Behavior` (the spec's interpreted state machine)
 * plus what a designer needs to choose it.
 */
import type { Behavior, EnemyArchetype, View } from "@gen/spec";

/**
 * The one declared reference an element may use. A `spawn_minion` step whose
 * ref is this placeholder spawns "the minion": compile fills it with the host
 * enemy's own minion, else another small enemy of the game, else drops the
 * element. Proofs fill it with a small test enemy.
 */
export const MINION_REF = "$minion";

/** What an element needs from the game it is used in, beyond its host enemy. */
export type ElementNeed = "minion";
export const ELEMENT_NEEDS: readonly ElementNeed[] = ["minion"];

export interface BehaviorElement {
  /** snake_case; also the behaviour's id. */
  id: string;
  kind: "behavior";
  /** A short name for designers, under 40 characters. */
  title: string;
  /** One or two plain sentences: what the enemy does and how the player beats it. */
  summary: string;
  /** Archetypes it may be layered on (the archetype keeps driving whatever the behaviour leaves alone). */
  archetypes: EnemyArchetype[];
  /** Views it suits. */
  views: View[];
  /** Retrieval tags: genre ids and words such as "ambush", "ranged", "dark", "swarm". */
  tags: string[];
  /** References the game must supply; steps may use only these (see MINION_REF). */
  needs: ElementNeed[];
  behavior: Behavior;
  /** True when a person changed the model's text or numbers by hand after generation. */
  edited?: boolean;
}

/**
 * Bounds the validator holds every element to. They keep elements inside what
 * the interpreter already makes fair (every attack telegraphs, projectiles are
 * capped by the sim) and stop the things a state machine can do that make an
 * enemy unreadable or unbeatable: running far faster than its archetype,
 * shooting every few frames, healing without end.
 */
export const ELEMENT_LIMITS = {
  states: [2, 6],
  stepsPerList: 6,
  transitionsPerState: 4,
  /** Seconds between tick runs; a state whose tick attacks waits at least attackEvery. */
  every: [0.3, 10],
  attackEvery: 1.2,
  /** Movement speed multipliers on the archetype's own speed. */
  moveSpeed: [0.3, 1.6],
  shotCount: [1, 3],
  ringCount: [4, 12],
  explodeRadius: [1, 3],
  spawnCount: [1, 2],
  healPct: [5, 30],
  lightRadius: [1, 6],
  tellSeconds: [0.4, 1.5],
  nearTiles: [1.5, 10],
  farTiles: [3, 16],
  timerSeconds: [0.3, 15],
  hpBelowPct: [5, 95],
  sayChars: 80,
  says: 2,
  titleChars: [3, 40],
  summaryChars: [40, 280],
  tags: [1, 8],
} as const;

/** Steps that attack: they telegraph first and pause the behaviour until they land. */
export const ATTACK_STEPS = new Set(["shoot_at_player", "shoot_ring", "explode"]);

/**
 * Steps and conditions an element may not use: flags are global game state
 * (two enemies with one element would share them) and items are the game's.
 */
export const BANNED_STEPS = new Set(["set_flag", "clear_flag", "give_item"]);
export const BANNED_WHENS = new Set(["flag_set", "flag_clear"]);
