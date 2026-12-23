import type { MapMarker, SimState } from "@gen/spec";
import { routeGoal, type Pt } from "../../../ui/open/geo";
import type { Area } from "@gen/spec";

export const RIBBON_MIN = 12;
export const RIBBON_LEN = 64;
export const CHEVRON_STEP = 3;
export const RIBBON_SKIP = 2.5;
export const ICON_RADIUS = 90;
export const ICON_MAX = 12;

export const KIND_COLOR: Record<string, number> = {
  story: 0xffc23d, finale: 0xff5a4a, side: 0x4fc3ff, activity: 0x8be06a, step: 0xffd66b,
};

export interface BeaconGoal {
  x: number;
  y: number;
  label: string;
  entity?: number;
}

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

export function ribbonGoal(state: SimState, area: Area): Pt | null {
  if (state.areaId !== area.id) return null;
  return routeGoal(state, area)?.at ?? null;
}

export interface Chevron {
  x: number;
  y: number;
  dir: number;
  t: number;
}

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
  d2: number;
}

const ICON_KINDS = new Set(["story", "finale", "side", "activity"]);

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
