/**
 * What each point-of-interest kind does in play (POI_KINDS). The core reads `respawn`,
 * `safe` and `reveal`; the services list is for the HUD's map legend and for the other
 * systems (S3 overrides armory and garage with its own entries, keeping these fields).
 */
import { OPEN } from "@gen/spec";
import { POI_KIND_IMPLS } from "../impls";

export interface PoiKindImpl {
  /** The player can wake here after falling once it is discovered (home: always). */
  respawn: boolean;
  /** Nothing hostile spawns within OPEN_FAIR.safeRadius of it. */
  safe: boolean;
  /** Reaching it reveals the map within this many tiles (towers). */
  reveal: number;
  /** What the place offers, in plain words for the map legend. */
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

/** The registered entry for a kind; fields another system's entry leaves out fall back to the core's. */
export function poiKind(kind: string): PoiKindImpl {
  const base = CORE_POI_KINDS[kind] ?? CORE_POI_KINDS.landmark!;
  const reg = POI_KIND_IMPLS[kind] as Partial<PoiKindImpl> | undefined;
  return !reg || reg === base ? base : { ...base, ...reg };
}
