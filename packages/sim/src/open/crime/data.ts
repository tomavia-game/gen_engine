/**
 * Saved data of the crime system (g.d.ow.crime): heat and the search, witnesses,
 * reputation, the arsenal and the money tracker. Plain JSON; everything that changes
 * behaviour lives here so a loaded game continues identically. Per-entity state lives
 * in the entity's `ai` bag (also saved): `owFac` faction id, `owPur` pursuer,
 * `owPat` patrol, `owNeu` drawn neutral, `owProv` provoked, `owHit` already hit by the
 * player (rep and the crime are charged once per victim), `owHx`/`owHy` post.
 */
import { FACTION, type Faction } from "@gen/spec";
import type { Game } from "../../game";
import { owData } from "../systems";

export const CRIME_VERSION = 1;

export interface Witness {
  /** Entity id of the pedestrian who saw it. */
  id: number;
  crime: string;
  /** Seconds until they report. */
  t: number;
}

export interface CrimeData {
  v: number;
  /** Heat: one star per 1.0, capped at max + 0.99. */
  heat: number;
  /** Stars shown (floor of heat, at most open.wanted.max). */
  stars: number;
  /** Where a law member last saw the player while wanted: the centre of the search circle. */
  lastX: number;
  lastY: number;
  /** Some law member sees the player now. */
  seen: boolean;
  /** Seconds unseen outside the search circle; at WANTED.escape[stars] one star drops. */
  escapeT: number;
  /** Seconds until the next pursuer may spawn. */
  spawnT: number;
  /** Seconds until another pursuit car may join the chase (WANTED.carEvery). */
  carT: number;
  /** Play time of the last rise of the level (WANTED.riseGap). */
  riseAt: number;
  witnesses: Witness[];
  /** Respawn count of the core last seen (a change clears the wanted level). */
  respawns: number;
  /** Reputation -100..100 by faction id. */
  rep: Record<string, number>;
  /** Arsenal: weapon ids in wheel order, the current one, rounds in each magazine, reloads in progress (seconds left). */
  wheel: string[];
  cur: number;
  mags: Record<string, number>;
  reload: Record<string, number>;
  /** Weapons already loaded once (the first magazine fills without a reload). */
  loaded: string[];
  /** Seconds before another "empty" click is reported. */
  emptyT: number;
  /** The player's car is inside a garage's reach (the drive-in service is used once per visit). */
  inGarage: boolean;
  /** Money last accounted for, to emit `money` for changes nobody announced (shops). */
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

/** Fill fields added since a save was written; refuse saves from a newer engine. */
export function migrateCrime(g: Game, c: CrimeData): void {
  if (c.v > CRIME_VERSION) throw new Error(`sim: crime save version ${c.v} is newer than this engine (${CRIME_VERSION})`);
  const fresh = freshCrime(g) as unknown as Record<string, unknown>;
  const cur = c as unknown as Record<string, unknown>;
  for (const k in fresh) if (cur[k] === undefined) cur[k] = fresh[k];
  for (const f of g.spec.factions ?? []) c.rep[f.id] ??= startRep(f);
  c.v = CRIME_VERSION;
}
