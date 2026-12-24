import { CLOCK, type Area, type OpenView } from "@gen/spec";
import type { Entity } from "../../entity";
import type { Game } from "../../game";
import { owData } from "../systems";

export const CORE_VERSION = 1;

export interface RestPoint {
  area: string;
  x: number;
  y: number;
}

export interface CoreData {
  v: number;
  hour: number;
  day: number;
  phase: "dawn" | "day" | "dusk" | "night";
  warned: number;
  safeNight?: number;
  district: string;
  explored: string;
  found: string[];
  rests: RestPoint[];
  marks: Record<string, { label: string; area: string; x: number; y: number }>;
  waypoint: { x: number; y: number } | null;
  saved: number;
  sleep: { t: number; hours: number; from: number } | null;
  dying: boolean;
  respawns: number;
  respawnAt: number;
  arrested?: { cost: number };
  ambientT: number;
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

export function migrateCore(g: Game, c: CoreData): void {
  if (c.v > CORE_VERSION) throw new Error(`sim: open-world save version ${c.v} is newer than this engine (${CORE_VERSION})`);
  const fresh = freshCore(g) as unknown as Record<string, unknown>;
  const cur = c as unknown as Record<string, unknown>;
  for (const k in fresh) if (cur[k] === undefined) cur[k] = fresh[k];
  c.v = CORE_VERSION;
}

export function phaseOf(hour: number): CoreData["phase"] {
  return hour >= CLOCK.night || hour < CLOCK.dawn ? "night" : hour < CLOCK.day ? "dawn" : hour < CLOCK.dusk ? "day" : "dusk";
}

export interface CoreCache {
  area: string;
  gone: Set<string>;
  goneLen: number;
  live: Map<string, Entity>;
  failed: Set<string>;
  explored: Uint8Array;
  exploredDirty: boolean;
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
