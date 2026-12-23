import type { Game } from "../../game";
import { owData } from "../systems";

export const LIFE_VERSION = 1;

export type CompanionState = "follow" | "wait" | "down";

export interface CompanionRec {
  npc: string;
  state: CompanionState;
  id: number;
  hp: number;
  riding?: number;
  downT: number;
  cd: number;
  wx: number;
  wy: number;
  lost: boolean;
  fx?: number;
}

export interface EventRec {
  kind: string;
  x: number;
  y: number;
  t: number;
  st: string;
  ids: number[];
  n: Record<string, number>;
  s: Record<string, string>;
}

export interface LifeData {
  v: number;
  comps: CompanionRec[];
  evt: EventRec | null;
  evtT: number;
  quiet: number;
  leftovers: number[];
  barked: Record<string, number>;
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

export const hasLife = (g: Game): boolean => !!g.spec.open?.life;

const barkCache = new WeakMap<object, boolean>();
export function hasBarks(g: Game): boolean {
  let b = barkCache.get(g.spec);
  if (b === undefined) barkCache.set(g.spec, (b = g.spec.npcs.some((n) => !!n.barks?.length)));
  return b;
}
