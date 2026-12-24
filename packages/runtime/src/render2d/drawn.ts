import { Flag, type EntityKind, type EntityView } from "@gen/spec";

export const DRAWN_MIN_ALPHA = 0.05;

export function drawnBody(e: Pick<EntityView, "anim" | "flags">, dieT: number, bodyAlpha: number): boolean {
  if (e.anim === "hidden" || (e.flags & Flag.Hidden) !== 0) return false;
  return dieT < 0 && bodyAlpha >= DRAWN_MIN_ALPHA;
}

export interface DrawnBody {
  e: Pick<EntityView, "kind" | "anim" | "flags"> | null;
  seen: boolean;
  dieT: number;
  visible: boolean;
  z: number;
  alpha: number;
  cx: number;
  cy: number;
}

const COVERING: ReadonlySet<EntityKind> = new Set<EntityKind>(["boss", "enemy", "creature", "npc"]);

export function mayCover(g: DrawnBody, p: DrawnBody): boolean {
  if (!g.e || !g.seen || !g.visible || !COVERING.has(g.e.kind) || g.z <= p.z) return false;
  if (!drawnBody(g.e, g.dieT, g.alpha)) return false;
  return Math.abs(g.cx - p.cx) <= 8 && g.cy >= p.cy && g.cy - p.cy <= 6;
}
