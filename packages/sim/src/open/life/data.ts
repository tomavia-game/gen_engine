/**
 * Saved data of the life system (g.d.ow.life): companions, the street event in progress
 * and its schedule, and when each named character last called out. Plain JSON, so a
 * loaded game continues exactly like the original run. Per-entity state (a bystander
 * talking, held up, fighting back) lives on the entity's own `ai` bag, saved with it.
 *
 * The bag is created on first use, and only games that use the system ever use it
 * (spec.open.life, or an NPC with barks), so other games save exactly as before.
 */
import type { Game } from "../../game";
import { owData } from "../systems";

export const LIFE_VERSION = 1;

export type CompanionState = "follow" | "wait" | "down";

export interface CompanionRec {
  npc: string;
  state: CompanionState;
  /** Live entity id in the current area, 0 when not live (another area, not yet placed). */
  id: number;
  /** Health carried across areas and saves. */
  hp: number;
  /** 1 while riding in the player's vehicle (followOrRide's flag). */
  riding?: number;
  /** Seconds down so far (counts only out of combat). */
  downT: number;
  /** Seconds until the next attack. */
  cd: number;
  /** Where they were told to wait. */
  wx: number;
  wy: number;
  /** Left behind (the player drove off, or changed area): placed back near the player out of sight. */
  lost: boolean;
  /** 1 while fighting this tick (for the view). */
  fx?: number;
}

export interface EventRec {
  kind: string;
  /** Where it happens (the marker). */
  x: number;
  y: number;
  /** Seconds left before it ends by itself. */
  t: number;
  /** Stage inside the event module ("" at start). */
  st: string;
  /** Entities it spawned (removed out of sight when it ends). */
  ids: number[];
  /** Small per-kind values (destination, item, price...). */
  n: Record<string, number>;
  s: Record<string, string>;
}

export interface LifeData {
  v: number;
  comps: CompanionRec[];
  /** The street event in progress, or null. */
  evt: EventRec | null;
  /** Seconds until the scheduler next tries to start one, and since the last one ended. */
  evtT: number;
  quiet: number;
  /** Entities of finished events still waiting to leave out of sight. */
  leftovers: number[];
  /** Play time (seconds) each NPC last called out, by NPC id. */
  barked: Record<string, number>;
  /** Respawn count last seen (a respawn ends the event). */
  respawns: number;
}

function fresh(): LifeData {
  return { v: LIFE_VERSION, comps: [], evt: null, evtT: -1, quiet: 0, leftovers: [], barked: {}, respawns: 0 };
}

export function life(g: Game): LifeData {
  const d = owData<LifeData>(g, "life", fresh);
  if (d.v !== LIFE_VERSION) {
    if (d.v > LIFE_VERSION) throw new Error(`sim: life save version ${d.v} is newer than this engine (${LIFE_VERSION})`);
    const f = fresh() as unknown as Record<string, unknown>;
    const cur = d as unknown as Record<string, unknown>;
    for (const k in f) if (cur[k] === undefined) cur[k] = f[k];
    d.v = LIFE_VERSION;
  }
  return d;
}

/** Is the life block in this game (bystanders, companions, events)? */
export const hasLife = (g: Game): boolean => !!g.spec.open?.life;

/** Does any NPC call out (barks work without the life block)? Cached per spec. */
const barkCache = new WeakMap<object, boolean>();
export function hasBarks(g: Game): boolean {
  let b = barkCache.get(g.spec);
  if (b === undefined) barkCache.set(g.spec, (b = g.spec.npcs.some((n) => !!n.barks?.length)));
  return b;
}
