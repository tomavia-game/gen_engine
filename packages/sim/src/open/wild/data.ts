/**
 * V1 survival depth: saved data (g.d.ow.wild) and per-Game caches.
 *
 * Saved data is plain JSON and is everything a loaded game needs to continue exactly:
 * the needs, crops by cell with the clock time they were planted, tame animals, the
 * fishing line, counters. Wild animals are ordinary entities (kind "creature") in
 * state.entities, so they are saved with the area; their own state lives in `e.ai`.
 */
import type { Creature, GameSpec } from "@gen/spec";
import type { Entity } from "../../entity";
import type { Game } from "../../game";
import { owData } from "../systems";

/** Bump when WildData changes shape and add a step to `migrateWild`. */
export const WILD_VERSION = 1;

export interface TameRecord {
  /** Entity uid while it is live ("tame:<n>"). */
  uid: string;
  /** Creature id. */
  ref: string;
  /** Last known position in the open area, and the spot it was tamed (herd animals stay near it). */
  x: number;
  y: number;
  hx: number;
  hy: number;
  /** In-game day it last gave its item (herd), 0 never. */
  gave: number;
}

export interface FishLine {
  /** "wait" until the bite, then "bite" for NEEDS.biteWindow seconds. */
  state: "wait" | "bite";
  /** Bobber in tiles, and where the player stood when casting. */
  x: number;
  y: number;
  px: number;
  py: number;
  /** Play time of the bite, and of its end. */
  biteAt: number;
  endAt: number;
}

export interface WildData {
  v: number;
  /** Needs 0..1 (1 full); only the ones the spec turns on are used. */
  hunger: number;
  warmth: number;
  /** Last state announced per need ("ok", "low", "empty"), so `need` events fire on change only. */
  said: Record<string, string>;
  /** Crops: cell index -> clock seconds when planted. Only cells that still hold a crop block. */
  crops: Record<string, number>;
  /** Crops already announced as grown (cell indices). */
  grown: number[];
  /** Tame animals that are kept (pets and herd; steeds become vehicles). */
  tame: TameRecord[];
  /** Serial for tame uids. */
  tameN: number;
  /** Tamed so far, by creature id (the tame objective counts from it). */
  tamed: Record<string, number>;
  /** Animals brought down, fish caught, crops harvested, by creature or block id. */
  hunted: Record<string, number>;
  caught: Record<string, number>;
  harvested: Record<string, number>;
  /** Eaten, by item id. */
  eaten: Record<string, number>;
  /** The fishing line, null when not fishing. */
  line: FishLine | null;
  /** Ticks until the next spawner pass. */
  spawnT: number;
  /** Serial for wild uids. */
  wildN: number;
  /** Play time of the last bite of each pet (by uid). */
  bit: Record<string, number>;
  /** Throttle for refusal hints. */
  last: { text: string; at: number };
}

export function freshWild(): WildData {
  return {
    v: WILD_VERSION, hunger: 1, warmth: 1, said: {}, crops: {}, grown: [], tame: [], tameN: 0, tamed: {}, hunted: {}, caught: {},
    harvested: {}, eaten: {}, line: null, spawnT: 0, wildN: 0, bit: {}, last: { text: "", at: -1e9 },
  };
}

export function wd(g: Game): WildData {
  return owData<WildData>(g, "wild", freshWild);
}

export function migrateWild(d: WildData): void {
  if (d.v > WILD_VERSION) throw new Error(`sim: wild save version ${d.v} is newer than this engine (${WILD_VERSION})`);
  const fresh = freshWild() as unknown as Record<string, unknown>;
  const cur = d as unknown as Record<string, unknown>;
  for (const k in fresh) if (cur[k] === undefined) cur[k] = fresh[k];
  d.v = WILD_VERSION;
}

/* ------------------------------------------------------------- what is on */

export interface WildSpec {
  hunger: number;
  warmth: number;
  creatures: Creature[];
  /** Creatures that walk the land (every kind but fish). */
  land: Creature[];
  fish: Creature[];
  /** Item kinds in use. */
  food: boolean;
  seeds: boolean;
  rod: boolean;
  /** Anything at all: every hook is a no-op otherwise. */
  any: boolean;
}

const specs = new WeakMap<GameSpec, WildSpec>();

/** What of V1 the game uses (cached per spec). */
export function wildSpec(spec: GameSpec): WildSpec {
  let w = specs.get(spec);
  if (w) return w;
  const creatures = spec.open ? spec.creatures ?? [] : [];
  const hunger = spec.open ? spec.open.needs?.hunger ?? 0 : 0;
  const warmth = spec.open ? spec.open.needs?.warmth ?? 0 : 0;
  const food = !!spec.open && spec.items.some((i) => i.kind === "food");
  const seeds = !!spec.open && spec.items.some((i) => i.kind === "seed");
  const rod = !!spec.open && spec.items.some((i) => i.kind === "tool" && i.ref === "rod");
  w = {
    hunger, warmth, creatures,
    land: creatures.filter((c) => c.kind !== "fish"),
    fish: creatures.filter((c) => c.kind === "fish"),
    food, seeds, rod,
    any: !!spec.open && (hunger > 0 || warmth > 0 || creatures.length > 0 || food || seeds || rod),
  };
  specs.set(spec, w);
  return w;
}

export function hasWild(g: Game): boolean {
  return wildSpec(g.spec).any;
}

export function creatureDef(g: Game, id: string): Creature | undefined {
  return g.spec.creatures?.find((c) => c.id === id);
}

/* ------------------------------------------------------------------ caches */

export interface WildCache {
  /** Live creature entities this tick (rebuilt at the start of the world hook). */
  live: Entity[];
  /** Reused crops view. */
  crops: number[];
}

const caches = new WeakMap<Game, WildCache>();

export function wcache(g: Game): WildCache {
  let c = caches.get(g);
  if (!c) caches.set(g, (c = { live: [], crops: [] }));
  return c;
}

/** Refresh the live creature list. */
export function indexCreatures(g: Game): Entity[] {
  const c = wcache(g);
  c.live.length = 0;
  for (const e of g.d.state.entities as Entity[]) if (e.kind === "creature" && !e.gone && e.alive) c.live.push(e);
  return c.live;
}

/** Say a refusal or reminder, but not the same words again within a few seconds. */
export function say(g: Game, about: string, text: string, every = 3): void {
  const d = wd(g);
  if (d.last.text === text && g.d.playTime - d.last.at < every) return;
  d.last = { text, at: g.d.playTime };
  g.emit({ t: "hint", about, text });
}
