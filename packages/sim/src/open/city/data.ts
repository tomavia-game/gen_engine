/**
 * Saved data of the city system (g.d.ow.city). Plain JSON: the running side job and its
 * step, job counts, owned property and its banked income, worn armour and the arrest
 * bookkeeping all live here, so a loaded game continues exactly like the original run.
 */
import type { Property, SideJob } from "@gen/spec";
import type { Game } from "../../game";
import { owData } from "../systems";

/** Bump when CityData changes shape, and add a step to `migrateCity`. */
export const CITY_VERSION = 1;

/** One step of a running job: where to go, what is there, and its clock. */
export interface JobStep {
  /** Kind-specific phase: "board", "find", "pickup", "ride", "load", "deliver", "hunt", "rampage". */
  phase: string;
  /** Target point in the open area (meaningful when `has`). */
  x: number;
  y: number;
  has: boolean;
  /** What is there, in a few plain words ("the fare", "Glass Plaza", "the marked door"). */
  label: string;
  /** Where, for the instruction: "at Glass Plaza in the Glass Mile", "in Harbor Row". */
  where: string;
  /** Live entity at the target (a fare, a criminal), 0 for none; what to spawn again if it is lost with an area change. */
  ent: number;
  entRef: string;
  entKind: "" | "ped" | "enemy";
  /** Seconds in this step and its limit (-1 untimed). */
  t: number;
  limit: number;
}

export interface JobRun {
  job: string;
  /** Fares, deliveries or targets done this run, and money earned. */
  done: number;
  earned: number;
  step: JobStep;
  /** Courier: parcels still on board. */
  carried: number;
  /** The player has been in the job's vehicle this run, and seconds out of it since. */
  boarded: boolean;
  outT: number;
  /** Entities this run spawned besides the step's own (rampage). */
  ents: number[];
}

export interface CityData {
  v: number;
  run: JobRun | null;
  /** Seconds until jobs are offered again after one ended. */
  cd: number;
  /** Fares, deliveries and targets finished per job, ever (the `job` objective counts from these). */
  total: Record<string, number>;
  /** Property ids owned, in the order bought. */
  owned: string[];
  /** Income waiting at each owned property. */
  bank: Record<string, number>;
  /** In-game day income was last counted on (0 before the first count). */
  day: number;
  /** Property whose door the player stands at ("" none): a visit is counted once per arrival. */
  at: string;
  /** Worn armour points and what the worn armour started with. */
  armor: number;
  armorMax: number;
  /** Seconds an enforcer has stood at a player on foot who is not fighting back. */
  surrender: number;
  /** An arrest to carry out at the start of the next step (decided mid-tick). */
  bust: boolean;
  /** Play time of the player's last attack (the law tries an arrest before it shoots only after PROPERTY.bustSeconds without one). Absent in older saves. */
  foughtAt?: number;
  /** Core respawn count last seen (a respawn ends the job and the worn armour). */
  respawns: number;
  /** Job entities left behind when a run ended, removed once out of sight. */
  leave: number[];
  /** Events read since the last world tick (./events.ts): saved, because a save can fall between a read and the tick that uses it. */
  seen: { attacked: boolean; felled: { id: number; ref: string }[] };
}

export function city(g: Game): CityData {
  const d = owData<CityData>(g, "city", fresh);
  if (d.v !== CITY_VERSION) migrateCity(d);
  return d;
}

function fresh(): CityData {
  return {
    v: CITY_VERSION, run: null, cd: 0, total: {}, owned: [], bank: {}, day: 0, at: "", armor: 0, armorMax: 0,
    surrender: 0, bust: false, respawns: 0, leave: [], seen: { attacked: false, felled: [] },
  };
}

export function migrateCity(d: CityData): void {
  if (d.v > CITY_VERSION) throw new Error(`sim: city save version ${d.v} is newer than this engine (${CITY_VERSION})`);
  const f = fresh() as unknown as Record<string, unknown>;
  const cur = d as unknown as Record<string, unknown>;
  for (const k in f) if (cur[k] === undefined) cur[k] = f[k];
  d.v = CITY_VERSION;
}

export const jobsOf = (g: Game): readonly SideJob[] => g.spec.jobs ?? [];
export const propertiesOf = (g: Game): readonly Property[] => g.spec.properties ?? [];
export const jobDef = (g: Game, id: string): SideJob | undefined => jobsOf(g).find((j) => j.id === id);
export const propertyDef = (g: Game, id: string): Property | undefined => propertiesOf(g).find((p) => p.id === id);

/** Does the game use any of the city system (jobs, property, armour items)? */
export function usesCity(g: Game): boolean {
  return !!g.spec.open && (jobsOf(g).length > 0 || propertiesOf(g).length > 0 || g.spec.items.some((i) => i.kind === "armor"));
}

export const emptyStep = (phase: string): JobStep => ({ phase, x: 0, y: 0, has: false, label: "", where: "", ent: 0, entRef: "", entKind: "", t: 0, limit: -1 });
