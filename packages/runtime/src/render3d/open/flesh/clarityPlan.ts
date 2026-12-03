/**
 * Plain data behind the K1 clarity layer (clarity.ts): which point the beacon stands on,
 * where the chevrons of the route go, and which givers and places get an icon. Pure and
 * tested in Node; clarity.ts only draws it.
 */
import type { MapMarker, SimState } from "@gen/spec";
import { routeGoal, type Pt } from "../../../ui/open/geo";
import type { Area } from "@gen/spec";

/** Closer than this (tiles) to the goal, the route on the ground is not drawn: the beacon is enough. */
export const RIBBON_MIN = 12;
/** Chevrons are drawn along the first RIBBON_LEN tiles of the route, one every CHEVRON_STEP tiles. */
export const RIBBON_LEN = 64;
export const CHEVRON_STEP = 3;
/** Skip the first tiles of the route, under the player's feet. */
export const RIBBON_SKIP = 2.5;
/** Icons over givers and places within this many tiles; at most ICON_MAX of them, nearest first. */
export const ICON_RADIUS = 90;
export const ICON_MAX = 12;

export const KIND_COLOR: Record<string, number> = {
  story: 0xffc23d, finale: 0xff5a4a, side: 0x4fc3ff, activity: 0x8be06a, step: 0xffd66b,
};

export interface BeaconGoal {
  x: number;
  y: number;
  label: string;
  /** The entity it stands on, followed live. */
  entity?: number;
}

/** The guide's target when it is in this area (the beacon is the next step, never the player's own waypoint). */
export function beaconGoal(state: SimState, area: Pick<Area, "id">): BeaconGoal | null {
  if (state.areaId !== area.id || state.mode === "won" || state.mode === "lost") return null;
  const t = state.guide?.target ?? null;
  if (!t || t.area !== area.id || !Number.isFinite(t.x) || !Number.isFinite(t.y)) return null;
  if (t.entity !== undefined) {
    const e = state.entities.find((x) => x.id === t.entity);
    if (e) return { x: e.x, y: e.y, label: t.label, entity: t.entity };
  }
  return { x: t.x, y: t.y, label: t.label };
}

/** Where the ground route leads: the same goal as the minimap's route (a waypoint the player set, else the guide). */
export function ribbonGoal(state: SimState, area: Area): Pt | null {
  if (state.areaId !== area.id) return null;
  return routeGoal(state, area)?.at ?? null;
}

export interface Chevron {
  x: number;
  y: number;
  /** Heading along the route, radians (0 = +x, toward +y). */
  dir: number;
  /** 0..1: how far along the drawn stretch, for fading the far end. */
  t: number;
}

/**
 * Chevrons along a polyline: one every `step` tiles from `skip`, up to `len` tiles along,
 * shifted by `phase` (0..1 of a step) so they crawl toward the goal. Nothing when the
 * whole route is shorter than `min`.
 */
export function chevronsAlong(pts: readonly Pt[], phase = 0, step = CHEVRON_STEP, skip = RIBBON_SKIP, len = RIBBON_LEN, min = RIBBON_MIN): Chevron[] {
  const out: Chevron[] = [];
  let total = 0;
  for (let i = 1; i < pts.length; i++) total += Math.hypot(pts[i]!.x - pts[i - 1]!.x, pts[i]!.y - pts[i - 1]!.y);
  if (total < min) return out;
  const end = Math.min(total - 1.5, len);
  let at = skip + (((phase % 1) + 1) % 1) * step;
  let seg = 1;
  let segStart = 0;
  while (at <= end && seg < pts.length) {
    const a = pts[seg - 1]!;
    const b = pts[seg]!;
    const sl = Math.hypot(b.x - a.x, b.y - a.y);
    if (at > segStart + sl) {
      segStart += sl;
      seg++;
      continue;
    }
    const f = sl > 0 ? (at - segStart) / sl : 0;
    out.push({ x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, dir: Math.atan2(b.y - a.y, b.x - a.x), t: end > 0 ? at / end : 0 });
    at += step;
  }
  return out;
}

export interface IconSpot {
  id: string;
  icon: string;
  x: number;
  y: number;
  entity?: number;
  /** Squared distance to the player. */
  d2: number;
}

const ICON_KINDS = new Set(["story", "finale", "side", "activity"]);

/** Mission givers and places on offer near the player, nearest first: the icons that float over them. */
export function iconSpots(state: SimState, area: Pick<Area, "id">, px: number, py: number, max = ICON_MAX, radius = ICON_RADIUS): IconSpot[] {
  const out: IconSpot[] = [];
  if (state.areaId !== area.id) return out;
  const markers: readonly MapMarker[] = state.open?.markers ?? [];
  const r2 = radius * radius;
  for (const m of markers) {
    if (!ICON_KINDS.has(m.icon) || m.area !== area.id) continue;
    let x = m.x;
    let y = m.y;
    if (m.entity !== undefined) {
      const e = state.entities.find((q) => q.id === m.entity);
      if (e) (x = e.x), (y = e.y);
    }
    const d2 = (x - px) ** 2 + (y - py) ** 2;
    if (d2 > r2) continue;
    const s: IconSpot = { id: m.id, icon: m.icon, x, y, d2 };
    if (m.entity !== undefined) s.entity = m.entity;
    out.push(s);
  }
  out.sort((a, b) => a.d2 - b.d2);
  return out.slice(0, max);
}
