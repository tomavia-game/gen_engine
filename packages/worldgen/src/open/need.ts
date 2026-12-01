/**
 * What kind of site a landmark needs, from its point-of-interest kind, its words
 * and its district: a building on a street, an open square or park, a spot on
 * the road (race starts), a pier, the end of a pier (a lighthouse), a clearing
 * in the wilds, or the crossing of a sealed border (a cave mouth, a gate).
 */
import type { Landmark } from "@gen/spec";
import type { District, OpenGen } from "./gen";

export type SiteNeed = "building" | "plaza" | "park" | "road" | "pier" | "pierEnd" | "clearing" | "crossing";

const CROSSING_WORDS = /\b(gate|gates|bridge|mouth|entrance|pass|threshold)\b/;

export function landmarkWords(l: Landmark): string {
  return `${l.id.replace(/_/g, " ")} ${l.name} ${l.tags}`.toLowerCase();
}

export function isCrossingLandmark(l: Landmark): boolean {
  return l.poi === "cave" || CROSSING_WORDS.test(landmarkWords(l));
}

export function siteNeed(g: OpenGen, d: District, l: Landmark): SiteNeed {
  const kind = l.poi ?? "landmark";
  if (isCrossingLandmark(l) && g.crossings.some((c) => c.d === d.idx || c.q === d.idx)) return "crossing";
  if (!d.urban) return "clearing";
  if (kind === "race_start") return "road";
  const coastal = g.piers.some((p) => p.d === d.idx);
  if (kind === "dock" && coastal) return "pier";
  if (kind === "tower" && coastal) return "pierEnd";
  const someoneThere = g.spec.npcs.some((n) => n.at === l.id) || l.interior;
  if ((kind === "landmark" || kind === "ruin") && !someoneThere) return d.style === "residential" || d.style === "village" ? "park" : "plaza";
  return "building";
}
