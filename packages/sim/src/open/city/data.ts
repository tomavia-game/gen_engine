import type { Property, SideJob } from "@gen/spec";
import type { Game } from "../../game";
import { owData } from "../systems";

export const CITY_VERSION = 1;

export interface JobStep {
  phase: string;
  x: number;
  y: number;
  has: boolean;
  label: string;
  where: string;
  ent: number;
  entRef: string;
  entKind: "" | "ped" | "enemy";
  t: number;
  limit: number;
}

export interface JobRun {
  job: string;
  done: number;
  earned: number;
  step: JobStep;
  carried: number;
  boarded: boolean;
  outT: number;
  ents: number[];
}

export interface CityData {
  v: number;
  run: JobRun | null;
  cd: number;
  total: Record<string, number>;
  owned: string[];
  bank: Record<string, number>;
  day: number;
  at: string;
  armor: number;
  armorMax: number;
  surrender: number;
  bust: boolean;
  foughtAt?: number;
  respawns: number;
  leave: number[];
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

export function usesCity(g: Game): boolean {
  return !!g.spec.open && (jobsOf(g).length > 0 || propertiesOf(g).length > 0 || g.spec.items.some((i) => i.kind === "armor"));
}

export const emptyStep = (phase: string): JobStep => ({ phase, x: 0, y: 0, has: false, label: "", where: "", ent: 0, entRef: "", entKind: "", t: 0, limit: -1 });
