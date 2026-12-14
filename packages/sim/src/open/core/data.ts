/**
 * The open core's saved data (g.d.ow.core) and its derived caches.
 *
 * Saved data is plain JSON and is the only thing a save needs: every cache below is
 * rebuilt from it, the area memory and the live entity list by the core's `load` hook.
 */
import { CLOCK, type Area, type OpenView } from "@gen/spec";
import type { Entity } from "../../entity";
import type { Game } from "../../game";
import { owData } from "../systems";

/** Bump when CoreData changes shape, and add a step to `migrateCore`. */
export const CORE_VERSION = 1;

export interface RestPoint {
  area: string;
  x: number;
  y: number;
}

export interface CoreData {
  v: number;
  /** Clock: hour 0..24 with fractions, day from 1, current phase. */
  hour: number;
  day: number;
  phase: "dawn" | "day" | "dusk" | "night";
  /** Day whose dusk warning has been shown. */
  warned: number;
  /**
   * Evening (by its day) on which the player reached shelter after the dusk warning (night.ts,
   * `eveningOf`): from then until morning the guide no longer sends them back. Absent in older saves.
   */
  safeNight?: number;
  /** District (spec region id) the player was last seen in; "" before the first check. */
  district: string;
  /** Explored chunks of the open area, base64 bitset (same as state.open.explored). */
  explored: string;
  /** POI ids discovered. */
  found: string[];
  /** Beds and safehouse objects the player has used: respawn candidates. */
  rests: RestPoint[];
  /** Map marks from the mark action, by the landmark or object id marked. */
  marks: Record<string, { label: string; area: string; x: number; y: number }>;
  /** Player-set waypoint in the open area. */
  waypoint: { x: number; y: number } | null;
  /** Play seconds at the last save point. */
  saved: number;
  /** Sleep in progress (mode "sleep"): seconds elapsed and hours to add in total. */
  sleep: { t: number; hours: number; from: number } | null;
  /** Death being handled: the respawn point is chosen and the cost taken; cleared on respawn. */
  dying: boolean;
  /** Number of respawns so far and the play time of the last one (other systems watch these). */
  respawns: number;
  respawnAt: number;
  /**
   * #134: the respawn under way is an arrest (city/busted.ts), with what it cost. Set only
   * then and cleared by the note that reports it (tutorial/notes.ts), so the arrest gets one
   * line and is never also reported as a knockout.
   */
  arrested?: { cost: number };
  /** Ambient spawner bookkeeping: ticks until the next pass. */
  ambientT: number;
  /** Ticks until the next streaming pass (saved, so a loaded game streams on the same ticks). */
  streamT: number;
}

export function core(g: Game): CoreData {
  const c = owData<CoreData>(g, "core", () => freshCore(g));
  return c;
}

export function freshCore(g: Game): CoreData {
  const clock = g.spec.open?.clock;
  const hour = clock?.startHour ?? 9;
  return {
    v: CORE_VERSION, hour, day: 1, phase: phaseOf(hour), warned: 0, district: "", explored: "", found: [], rests: [],
    marks: {}, waypoint: null, saved: 0, sleep: null, dying: false, respawns: 0, respawnAt: -1e9,
    ambientT: 0, streamT: 0,
  };
}

/** Upgrade saved core data from older versions. Throws for versions from the future. */
export function migrateCore(g: Game, c: CoreData): void {
  if (c.v > CORE_VERSION) throw new Error(`sim: open-world save version ${c.v} is newer than this engine (${CORE_VERSION})`);
  // Version steps go here: if (c.v === 1) { ...; c.v = 2; }
  const fresh = freshCore(g) as unknown as Record<string, unknown>;
  const cur = c as unknown as Record<string, unknown>;
  for (const k in fresh) if (cur[k] === undefined) cur[k] = fresh[k];
  c.v = CORE_VERSION;
}

/** Phase of an hour: night from CLOCK.night to CLOCK.dawn, then dawn, day and dusk. */
export function phaseOf(hour: number): CoreData["phase"] {
  return hour >= CLOCK.night || hour < CLOCK.dawn ? "night" : hour < CLOCK.day ? "dawn" : hour < CLOCK.dusk ? "day" : "dusk";
}

/* ----------------------------------------------------------------- caches */

/** Per-Game caches, never saved. Reset by the load hook on every area load and Sim.load(). */
export interface CoreCache {
  area: string;
  /** Spawn uids of the current area that are gone, mirrored from the area memory. */
  gone: Set<string>;
  goneLen: number;
  /** Live streamed spawns of the current area by uid. */
  live: Map<string, Entity>;
  /** Spawn uids that failed to instantiate; never retried in this area visit. */
  failed: Set<string>;
  /** Explored bitset, decoded. */
  explored: Uint8Array;
  exploredDirty: boolean;
  /** Scratch for streaming candidates (spawn index, squared distance pairs). */
  cand: number[];
}

const caches = new WeakMap<Game, CoreCache>();

export function cache(g: Game): CoreCache {
  let c = caches.get(g);
  if (!c) {
    c = { area: "", gone: new Set(), goneLen: 0, live: new Map(), failed: new Set(), explored: new Uint8Array(0), exploredDirty: false, cand: [] };
    caches.set(g, c);
  }
  return c;
}

export function resetCache(g: Game): CoreCache {
  caches.delete(g);
  return cache(g);
}

/** The open area of the world (the one with an `open` block), if any. */
export function openArea(g: Game): Area | undefined {
  if (g.area?.open) return g.area;
  for (const id in g.world.areas) if (g.world.areas[id]!.open) return g.world.areas[id];
  return undefined;
}

export function emptyOpenView(): OpenView {
  return {
    region: "", clock: { hour: 0, day: 1, phase: "day", sun: 1 }, wanted: null, vehicle: null, arsenal: null, build: null,
    recipes: [], menu: null, markers: [], waypoint: null, explored: "", edits: { rev: 0, cells: [] }, offer: null, failed: null,
    money: 0, rep: {},
  };
}
