import { CLOCK, OPEN_FAIR, TOP, placeInSentence } from "@gen/spec";
import type { Entity } from "../../entity";
import type { Game } from "../../game";
import { core } from "./data";
import { poiKind } from "./poi";
import { inLight, inSafeZone } from "./safety";

export interface Shelter {
  x: number;
  y: number;
  label: string;
  home: boolean;
  bed?: number;
}

export interface ShelterSource {
  list(g: Game): Shelter[];
  covers(g: Game, x: number, y: number): boolean;
}
const SOURCES: ShelterSource[] = [];
export function registerShelters(s: ShelterSource): void {
  if (!SOURCES.includes(s)) SOURCES.push(s);
}

export function dangerousNights(g: Game): boolean {
  return (g.spec.open?.clock.nights ?? 0) > 0;
}

export function sheltered(g: Game, x: number, y: number): boolean {
  if (!g.area.open) return true;
  if (inSafeZone(g, x, y) || inLight(g, x, y)) return true;
  for (const s of SOURCES) if (s.covers(g, x, y)) return true;
  return false;
}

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
    if (e.kind === "object" && e.variant === "bed" && e.alive && !e.gone && !e.obj?.hidden) out.push({ x: e.x, y: e.y, label: "your bed", home: false, bed: e.id });
  }
  for (const s of SOURCES) out.push(...s.list(g));
  return out;
}

export function nearestShelter(g: Game, x: number, y: number): (Shelter & { d: number }) | null {
  let best: (Shelter & { d: number }) | null = null;
  let home: (Shelter & { d: number }) | null = null;
  for (const s of shelters(g)) {
    const d = Math.sqrt((s.x - x) ** 2 + (s.y - y) ** 2);
    if (!best || d < best.d) best = { ...s, d };
    if (s.home && (!home || d < home.d)) home = { ...s, d };
  }
  if (home && best && home.d <= best.d + OPEN_FAIR.safeRadius) return home;
  return best;
}

export function walkSpeed(g: Game): number {
  return g.moveSpeed || TOP.moveSpeed[2]!;
}

export function secondsToShelter(g: Game, x: number, y: number): number {
  if (sheltered(g, x, y)) return 0;
  const s = nearestShelter(g, x, y);
  if (!s) return 0;
  return Math.max(0, s.d - OPEN_FAIR.safeRadius / 2) * CLOCK.walkDetour / walkSpeed(g);
}

export function warnLead(g: Game): number {
  const p = g.player;
  const need = secondsToShelter(g, p.x, p.y);
  return Math.min(CLOCK.warnMax, Math.max(CLOCK.duskWarning, need > 0 ? need + CLOCK.homeSlack : 0));
}

export function secondsToNight(g: Game, rate: number): number {
  const h = core(g).hour;
  if (h >= CLOCK.night || h < CLOCK.dawn) return 0;
  return (CLOCK.night - h) / rate;
}

export function nightPressing(g: Game): boolean {
  if (!dangerousNights(g) || !g.area.open) return false;
  const c = core(g);
  if (c.phase === "night") return true;
  return c.warned === c.day && c.hour < CLOCK.night;
}

export function eveningOf(g: Game): number {
  const c = core(g);
  return c.hour < CLOCK.dawn ? c.day - 1 : c.day;
}

export function atShelter(g: Game, x: number, y: number): boolean {
  if (!sheltered(g, x, y)) return false;
  if (core(g).phase === "night") return true;
  const s = nearestShelter(g, x, y);
  return !s || s.d <= OPEN_FAIR.safeRadius;
}

export function shelteredTonight(g: Game): boolean {
  return core(g).safeNight === eveningOf(g);
}

export function carriedLight(g: Game): { item: string; name: string } | null {
  const inv = g.d.state.player.inventory;
  for (const b of g.spec.blocks ?? []) {
    if (b.kind !== "light" || !b.item || (inv[b.item] ?? 0) <= 0) continue;
    const it = g.spec.items.find((i) => i.id === b.item);
    return { item: b.item, name: it?.name ?? b.id };
  }
  return null;
}
