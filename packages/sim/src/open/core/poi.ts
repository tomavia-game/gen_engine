import { OPEN } from "@gen/spec";
import { POI_KIND_IMPLS } from "../impls";

export interface PoiKindImpl {
  respawn: boolean;
  safe: boolean;
  reveal: number;
  services: string[];
}

const p = (respawn: boolean, safe: boolean, services: string[], reveal = 0): PoiKindImpl => ({ respawn, safe, reveal, services });

export const CORE_POI_KINDS: Record<string, PoiKindImpl> = {
  safehouse: p(true, true, ["save", "heal", "sleep"]),
  home: p(true, true, ["save", "heal", "sleep", "build"]),
  shop: p(false, false, ["shop"]),
  armory: p(false, false, ["weapons", "ammo"]),
  garage: p(false, false, ["repair", "respray", "vehicles"]),
  clinic: p(true, true, ["heal"]),
  station: p(false, false, ["law"]),
  hangout: p(false, false, ["missions"]),
  race_start: p(false, false, ["race"]),
  camp: p(false, false, []),
  cave: p(false, false, ["entrance"]),
  ruin: p(false, false, []),
  tower: p(false, false, ["lookout"], OPEN.towerReveal),
  dock: p(false, false, ["boats"]),
  workshop: p(false, false, ["crafting"]),
  lair: p(false, false, []),
  landmark: p(false, false, []),
};

export function poiKind(kind: string): PoiKindImpl {
  const base = CORE_POI_KINDS[kind] ?? CORE_POI_KINDS.landmark!;
  const reg = POI_KIND_IMPLS[kind] as Partial<PoiKindImpl> | undefined;
  return !reg || reg === base ? base : { ...base, ...reg };
}
