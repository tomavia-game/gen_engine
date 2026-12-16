/**
 * Whether a body other than the player is really drawn this frame, for the top view's rules that
 * react to bodies on screen (the cover subjects scenery must not hide, the foe that covers the
 * player and turns its ghost to the strong copy). A hidden ambusher has alpha 0 and a dying body
 * is fading out: neither may change what the player sees, or it gives the ambush away.
 */
import { Flag, type EntityKind, type EntityView } from "@gen/spec";

/** Body alpha under which a body counts as not drawn. */
export const DRAWN_MIN_ALPHA = 0.05;

export function drawnBody(e: Pick<EntityView, "anim" | "flags">, dieT: number, bodyAlpha: number): boolean {
  if (e.anim === "hidden" || (e.flags & Flag.Hidden) !== 0) return false;
  return dieT < 0 && bodyAlpha >= DRAWN_MIN_ALPHA;
}

/** What `mayCover` reads of a drawn body (render2d/entities.ts EntityGfx). */
export interface DrawnBody {
  e: Pick<EntityView, "kind" | "anim" | "flags"> | null;
  seen: boolean;
  dieT: number;
  /** The root's visibility, its sort line (pixels; larger is in front) and the body's alpha. */
  visible: boolean;
  z: number;
  alpha: number;
  /** Centre in tiles. */
  cx: number;
  cy: number;
}

const COVERING: ReadonlySet<EntityKind> = new Set<EntityKind>(["boss", "enemy", "creature", "npc"]);

/**
 * #142: whether body `g` may be the one covering the player `p` in the top view, before the
 * bounds test: a drawn boss, enemy, creature or person standing near and in front of (below) it.
 */
export function mayCover(g: DrawnBody, p: DrawnBody): boolean {
  if (!g.e || !g.seen || !g.visible || !COVERING.has(g.e.kind) || g.z <= p.z) return false;
  // A body not drawn (a hidden ambusher, one fading out) covers nothing: the strong ghost would give it away.
  if (!drawnBody(g.e, g.dieT, g.alpha)) return false;
  // Only bodies standing near and below the player can cover it (cheap test before bounds).
  return Math.abs(g.cx - p.cx) <= 8 && g.cy >= p.cy && g.cy - p.cy <= 6;
}
