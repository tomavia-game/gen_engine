import { FACTION, type Faction } from "@gen/spec";
import type { Game } from "../../game";
import { owData } from "../systems";

export const CRIME_VERSION = 1;

export interface Witness {
  id: number;
  crime: string;
  t: number;
}

export interface CrimeData {
  v: number;
  heat: number;
  stars: number;
  lastX: number;
  lastY: number;
  seen: boolean;
  escapeT: number;
  spawnT: number;
  carT: number;
  riseAt: number;
  witnesses: Witness[];
  respawns: number;
  rep: Record<string, number>;
  wheel: string[];
  cur: number;
  mags: Record<string, number>;
  reload: Record<string, number>;
  loaded: string[];
  emptyT: number;
  inGarage: boolean;
  money: number;
}

export function crime(g: Game): CrimeData {
  return owData<CrimeData>(g, "crime", () => freshCrime(g));
}

export function startRep(f: Faction): number {
  return FACTION.start[f.attitude] ?? 0;
}

export function freshCrime(g: Game): CrimeData {
  const rep: Record<string, number> = {};
  for (const f of g.spec.factions ?? []) rep[f.id] = startRep(f);
  const cur = g.spec.progression.currency;
  return {
    v: CRIME_VERSION, heat: 0, stars: 0, lastX: 0, lastY: 0, seen: false, escapeT: 0, spawnT: 0, carT: 0, riseAt: -1e9, witnesses: [],
    respawns: 0, rep, wheel: [], cur: 0, mags: {}, reload: {}, loaded: [], emptyT: 0, inGarage: false,
    money: cur ? g.d.state.player.inventory[cur] ?? 0 : 0,
  };
}

export function migrateCrime(g: Game, c: CrimeData): void {
  if (c.v > CRIME_VERSION) throw new Error(`sim: crime save version ${c.v} is newer than this engine (${CRIME_VERSION})`);
  const fresh = freshCrime(g) as unknown as Record<string, unknown>;
  const cur = c as unknown as Record<string, unknown>;
  for (const k in fresh) if (cur[k] === undefined) cur[k] = fresh[k];
  for (const f of g.spec.factions ?? []) c.rep[f.id] ??= startRep(f);
  c.v = CRIME_VERSION;
}
