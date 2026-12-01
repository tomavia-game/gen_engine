/**
 * What missions (S5), bots (V2) and tests use from survival. Counters are monotonic and
 * saved: an objective stores the value when its stage starts and compares later. See
 * packages/sim/ARCHITECTURE.md, "Survival".
 */
import { BLOCKS } from "@gen/spec";
import type { Game } from "../../game";
import { blockTable, sv } from "./data";
import { blockAtCell, cellX, cellY, nearestCell } from "./layer";
import { mineCheck } from "./tools";

export { recipeStatus, recipesFor, recipeKnown, findRecipe, nearestStation, craft, learnRecipe, stationsNear, type RecipeStatus } from "./crafting";
export { placeBlock, placeCheck, buildTarget, setBuild, type PlaceCheck } from "./build";
export { hitCell, mineCell, swingTarget } from "./mining";
export { bestTool, mineCheck, toolFor, needText, type HeldTool, type MineCheck } from "./tools";
export { blockAtCell, blockIdxAt, cellOf, isPlaced } from "./layer";
export { blockIds, blockTable, sv as survivalData, type SurvivalData } from "./data";

/** Items of `item` gathered by mining or harvesting world blocks, ever (gather objectives). */
export function gathered(g: Game, item: string): number {
  return sv(g).got[item] ?? 0;
}

/** Items of `item` made by crafting, ever (craft objectives). */
export function crafted(g: Game, item: string): number {
  return sv(g).made[item] ?? 0;
}

/** Blocks of `block` the player placed / mined, ever. */
export function placedCount(g: Game, block: string): number {
  return sv(g).placed[block] ?? 0;
}
export function minedCount(g: Game, block: string): number {
  return sv(g).mined[block] ?? 0;
}

/** Sequence number of the last placement: store it when a build stage starts. */
export function placeSeq(g: Game): number {
  return sv(g).seq;
}

/**
 * Placements after sequence `since` of block `block` ("" = any block the player can place),
 * optionally only within radius `r` of (x, y) in the open area: what a build objective counts.
 * Only the last 1,024 placements are remembered.
 */
export function placedSince(g: Game, since: number, block: string, at?: { x: number; y: number; r?: number }): number {
  const d = sv(g);
  const t = blockTable(g);
  const want = block ? t.byId.get(block) ?? -1 : 0;
  const openW = openWidth(g) || g.area.w;
  const r = at?.r ?? BLOCKS.homeRadius;
  let n = 0;
  for (let i = 0; i < d.log.length; i += 3) {
    if (d.log[i]! <= since) continue;
    if (want && d.log[i + 1] !== want) continue;
    if (at) {
      const cell = d.log[i + 2]!;
      const dx = (cell % openW) + 0.5 - at.x;
      const dy = Math.floor(cell / openW) + 0.5 - at.y;
      if (dx * dx + dy * dy > r * r) continue;
    }
    n++;
  }
  return n;
}

function openWidth(g: Game): number {
  for (const id in g.world.areas) if (g.world.areas[id]!.open) return g.world.areas[id]!.w;
  return 0;
}

/** The home point of interest of the open world (build objectives count around it), or null. */
export function homePoint(g: Game): { x: number; y: number } | null {
  const home = g.spec.open?.home;
  if (!home) return null;
  for (const id in g.world.areas) {
    const poi = g.world.areas[id]!.open?.pois.find((p) => p.id === home);
    if (poi) return { x: poi.x, y: poi.y };
  }
  return null;
}

export interface Source {
  cell: number;
  x: number;
  y: number;
  /** Block id. */
  block: string;
  /** The player can mine it with what they hold now. */
  minable: boolean;
  /** Why not, when not minable ("You need a Stone Pick to mine an Iron Seam."). */
  why: string;
}

/**
 * The nearest block in the current area (after edits) that drops `item`, within maxR of
 * the player. With `minableOnly`, only blocks the player can mine now. Null when none.
 */
export function nearestSource(g: Game, item: string, maxR = 1e6, minableOnly = false): Source | null {
  const t = blockTable(g);
  let idxs = t.dropsOf.get(item) ?? [];
  if (minableOnly) idxs = idxs.filter((i) => mineCheck(g, t.defs[i]!).hits !== Infinity);
  if (!idxs.length) return null;
  const cell = nearestCell(g, idxs, g.player.x, g.player.y, maxR);
  if (cell < 0) return null;
  const def = blockAtCell(g, cell)!;
  const chk = mineCheck(g, def);
  return { cell, x: cellX(g, cell) + 0.5, y: cellY(g, cell) + 0.5, block: def.id, minable: chk.hits !== Infinity, why: chk.why };
}
