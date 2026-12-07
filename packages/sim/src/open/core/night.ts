/**
 * Getting home before dark (docs/OPENWORLD.md, "Clock, day and night"). In a game with
 * dangerous nights (`open.clock.nights` > 0):
 *
 * - Shelter: the home landmark, safehouses and other safe places, beds the player slept
 *   in, and what other systems register (survival: placed beds and light blocks). The
 *   player is sheltered inside a safe zone or in light.
 * - The dusk warning comes when the walk to the nearest shelter, at walking speed and
 *   CLOCK.walkDetour longer than the straight line, plus CLOCK.homeSlack, would still end
 *   before night; never later than CLOCK.duskWarning and never earlier than CLOCK.warnMax
 *   seconds before night.
 * - From the warning until morning the guide puts getting to shelter (and then sleeping or
 *   staying in the light) before the mission step whenever that step leads away from
 *   shelter (guide/night.ts).
 *
 * Read-only over the game; the warning's day is the core's `warned`.
 */
import { CLOCK, OPEN_FAIR, TOP, placeInSentence } from "@gen/spec";
import type { Entity } from "../../entity";
import type { Game } from "../../game";
import { core } from "./data";
import { poiKind } from "./poi";
import { inLight, inSafeZone } from "./safety";

export interface Shelter {
  x: number;
  y: number;
  /** In a sentence: "Fennick's Clearing", "your bed", "the Torch". */
  label: string;
  /** The home landmark (named first when it is about as near as anything else). */
  home: boolean;
  /** A bed entity to sleep in, when this shelter is one and it is live. */
  bed?: number;
}

/** Shelters other systems know of (survival: placed beds and lights), and whether a point is sheltered by them. */
export interface ShelterSource {
  list(g: Game): Shelter[];
  covers(g: Game, x: number, y: number): boolean;
}
const SOURCES: ShelterSource[] = [];
export function registerShelters(s: ShelterSource): void {
  if (!SOURCES.includes(s)) SOURCES.push(s);
}

/** Are nights dangerous in this game? */
export function dangerousNights(g: Game): boolean {
  return (g.spec.open?.clock.nights ?? 0) > 0;
}

/** Is the point sheltered: a safe zone, or in light? */
export function sheltered(g: Game, x: number, y: number): boolean {
  if (!g.area.open) return true;
  if (inSafeZone(g, x, y) || inLight(g, x, y)) return true;
  for (const s of SOURCES) if (s.covers(g, x, y)) return true;
  return false;
}

/** Every shelter in the open area the player is in. */
export function shelters(g: Game): Shelter[] {
  const a = g.area;
  const o = a.open;
  if (!o) return [];
  const out: Shelter[] = [];
  const home = g.spec.open?.home ?? "";
  for (const poi of o.pois) {
    if (!poiKind(poi.kind).safe && poi.id !== home) continue;
    const at = poi.door ?? poi;
    out.push({ x: at.x, y: at.y, label: placeInSentence(poi.name), home: poi.id === home });
  }
  for (const r of core(g).rests) if (r.area === a.id) out.push({ x: r.x, y: r.y, label: "your bed", home: false });
  for (const e of g.d.state.entities as Entity[]) {
    if (e.kind === "object" && e.variant === "bed" && e.alive && !e.gone) out.push({ x: e.x, y: e.y, label: "your bed", home: false, bed: e.id });
  }
  for (const s of SOURCES) out.push(...s.list(g));
  return out;
}

/** The shelter to head for from (x, y): the nearest, but home when it is not much further. */
export function nearestShelter(g: Game, x: number, y: number): (Shelter & { d: number }) | null {
  let best: (Shelter & { d: number }) | null = null;
  let home: (Shelter & { d: number }) | null = null;
  for (const s of shelters(g)) {
    const d = Math.sqrt((s.x - x) ** 2 + (s.y - y) ** 2);
    if (!best || d < best.d) best = { ...s, d };
    if (s.home && (!home || d < home.d)) home = { ...s, d };
  }
  // Home is the place the player knows: prefer it unless something else is a lot nearer.
  if (home && best && home.d <= best.d + OPEN_FAIR.safeRadius) return home;
  return best;
}

/** Walking speed in tiles per second. */
export function walkSpeed(g: Game): number {
  return g.moveSpeed || TOP.moveSpeed[2]!;
}

/** Seconds it takes to walk from (x, y) to the nearest shelter, with CLOCK.walkDetour; 0 when sheltered or with none. */
export function secondsToShelter(g: Game, x: number, y: number): number {
  if (sheltered(g, x, y)) return 0;
  const s = nearestShelter(g, x, y);
  if (!s) return 0;
  return Math.max(0, s.d - OPEN_FAIR.safeRadius / 2) * CLOCK.walkDetour / walkSpeed(g);
}

/** Seconds before night at which to warn the player where they stand now. */
export function warnLead(g: Game): number {
  const p = g.player;
  const need = secondsToShelter(g, p.x, p.y);
  return Math.min(CLOCK.warnMax, Math.max(CLOCK.duskWarning, need > 0 ? need + CLOCK.homeSlack : 0));
}

/** Seconds of play until night falls today (0 once it is night). */
export function secondsToNight(g: Game, rate: number): number {
  const h = core(g).hour;
  if (h >= CLOCK.night || h < CLOCK.dawn) return 0;
  return (CLOCK.night - h) / rate;
}

/**
 * From today's warning until morning: the time to be at shelter. Night itself counts
 * whether or not the warning was shown (a game loaded at night, a long sleep skipped).
 */
export function nightPressing(g: Game): boolean {
  if (!dangerousNights(g) || !g.area.open) return false;
  const c = core(g);
  if (c.phase === "night") return true;
  return c.warned === c.day && c.hour < CLOCK.night;
}

/** A light block the player carries (survival): its item id and name, for "place a torch". */
export function carriedLight(g: Game): { item: string; name: string } | null {
  const inv = g.d.state.player.inventory;
  for (const b of g.spec.blocks ?? []) {
    if (b.kind !== "light" || !b.item || (inv[b.item] ?? 0) <= 0) continue;
    const it = g.spec.items.find((i) => i.id === b.item);
    return { item: b.item, name: it?.name ?? b.id };
  }
  return null;
}
