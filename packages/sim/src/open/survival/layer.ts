/**
 * The block layer of the open area and its edits.
 *
 * The world gives a block index per tile (OpenArea.block, 0 for none); everything the
 * player mines or places is an edit: a triple [cell, tile, block] in SurvivalData.edits,
 * kept in the order of the last change. Edits exist only in the open area (interiors
 * have no blocks). Beyond BLOCKS.maxEdits the oldest mined natural block grows back,
 * out of sight; seals and anything the player built never do.
 */
import { BLOCKS, OPEN, Tile, type Block } from "@gen/spec";
import type { Entity } from "../../entity";
import type { Game } from "../../game";
import { onScreen } from "../core";
import { blockTable, scache, sv, type SurvivalCache } from "./data";

/** Kinds that occur in nature and may grow back when the edit cap is reached. */
export const REGROWS: ReadonlySet<string> = new Set(["tree", "plant", "rock", "ore", "soil"]);

/** Cell index of a tile of the open area, or -1 (outside it, or not in the open area). */
export function cellOf(g: Game, x: number, y: number): number {
  const a = g.area;
  if (!a.open) return -1;
  const cx = Math.floor(x);
  const cy = Math.floor(y);
  if (cx < 0 || cy < 0 || cx >= a.w || cy >= a.h) return -1;
  return cy * a.w + cx;
}

/** Block index the world put at a cell (before edits). */
export function worldBlockIdx(g: Game, cell: number): number {
  return g.area.open?.block[cell] ?? 0;
}

/** Block index at a cell after edits; 0 for none. */
export function blockIdxAt(g: Game, cell: number): number {
  if (cell < 0 || !g.area.open) return 0;
  const off = scache(g).editAt.get(cell);
  if (off !== undefined) return sv(g).edits[off + 2]!;
  return g.area.open.block[cell] ?? 0;
}

export function blockDef(g: Game, idx: number): Block | undefined {
  return idx > 0 ? blockTable(g).defs[idx] : undefined;
}

/** The spec block at a cell after edits, if any. */
export function blockAtCell(g: Game, cell: number): Block | undefined {
  return blockDef(g, blockIdxAt(g, cell));
}

/** True when the block at the cell was placed by the player (not the world's own). */
export function isPlaced(g: Game, cell: number): boolean {
  const off = scache(g).editAt.get(cell);
  return off !== undefined && sv(g).edits[off + 2]! > 0;
}

export const cellX = (g: Game, cell: number) => cell % g.area.w;
export const cellY = (g: Game, cell: number) => Math.floor(cell / g.area.w);

/**
 * Change a cell of the open area: its collision tile and its block. Records the edit (or
 * drops it when the cell is back to what the world built), updates the grid and caches,
 * and bumps the revision. Callers emit events and give items.
 */
export function setCell(g: Game, cell: number, tile: number, block: number): void {
  const a = g.area;
  if (!a.open || cell < 0) return;
  const d = sv(g);
  const k = scache(g);
  const off = k.editAt.get(cell);
  if (off !== undefined) removeTriple(d.edits, k, off);
  if (tile !== a.tiles[cell] || block !== (a.open.block[cell] ?? 0)) {
    k.editAt.set(cell, d.edits.length);
    d.edits.push(cell, tile, block);
  }
  g.grid.tiles[cell] = tile;
  g.grid.touch();
  d.rev++;
  noteCell(g, k, cell, block);
  if (d.edits.length / 3 > BLOCKS.maxEdits) growBack(g);
}

function removeTriple(edits: number[], k: SurvivalCache, off: number): void {
  k.editAt.delete(edits[off]!);
  edits.splice(off, 3);
  for (let i = off; i < edits.length; i += 3) k.editAt.set(edits[i]!, i);
}

/** Keep the light and bed sets in step with a cell's block. */
function noteCell(g: Game, k: SurvivalCache, cell: number, block: number): void {
  const def = blockDef(g, block);
  if (def?.light) k.lights.add(cell);
  else k.lights.delete(cell);
  if (def?.object === "bed") k.beds.add(cell);
  else k.beds.delete(cell);
  if (def?.object) {
    if (!k.objects.has(cell)) k.objects.set(cell, null);
  } else if (k.objects.has(cell)) {
    const e = k.objects.get(cell);
    if (e && !e.gone) g.remove(e);
    k.objects.delete(cell);
  }
}

/** Over the cap: restore the oldest mined natural blocks that nobody can see. */
function growBack(g: Game): void {
  const d = sv(g);
  const a = g.area;
  const w = a.w;
  let i = 0;
  while (d.edits.length / 3 > BLOCKS.maxEdits && i < d.edits.length) {
    const cell = d.edits[i]!;
    const wb = a.open!.block[cell] ?? 0;
    const def = blockDef(g, wb);
    const x = (cell % w) + 0.5;
    const y = Math.floor(cell / w) + 0.5;
    if (d.edits[i + 2] === 0 && def && REGROWS.has(def.kind) && !onScreen(g, x, y) && !occupied(g, cell)) {
      setCellQuiet(g, cell, a.tiles[cell]!, wb);
      continue;
    }
    i += 3;
  }
}

/** setCell without the cap check (used by growBack itself). */
function setCellQuiet(g: Game, cell: number, tile: number, block: number): void {
  const d = sv(g);
  const k = scache(g);
  const off = k.editAt.get(cell);
  if (off !== undefined) removeTriple(d.edits, k, off);
  g.grid.tiles[cell] = tile;
  g.grid.touch();
  d.rev++;
  noteCell(g, k, cell, block);
}

/** Some live body (not a projectile or zone) overlaps the cell. */
export function occupied(g: Game, cell: number, skip?: Entity): boolean {
  const x0 = cell % g.area.w;
  const y0 = Math.floor(cell / g.area.w);
  for (const e of g.d.state.entities as Entity[]) {
    if (e === skip || e.gone || !e.alive) continue;
    if (e.kind === "projectile" || e.kind === "zone") continue;
    if (e.x + e.w / 2 > x0 + 0.02 && e.x - e.w / 2 < x0 + 0.98 && e.y + e.h / 2 > y0 + 0.02 && e.y - e.h / 2 < y0 + 0.98) return true;
  }
  return false;
}

/**
 * After an area load: index the edits, write them into the collision grid, collect light
 * and bed cells and placed objects. Only the open area has blocks.
 */
export function applyEdits(g: Game, k: SurvivalCache): void {
  const a = g.area;
  if (!a.open) return;
  const d = sv(g);
  const t = blockTable(g);
  const block = a.open.block;
  for (let i = 0; i < block.length; i++) {
    const b = block[i]!;
    if (b === 0) continue;
    const def = t.defs[b];
    if (def?.light) k.lights.add(i);
    if (def?.object === "bed") k.beds.add(i);
  }
  for (let i = 0; i < d.edits.length; i += 3) {
    const cell = d.edits[i]!;
    k.editAt.set(cell, i);
    g.grid.tiles[cell] = d.edits[i + 1]!;
    g.grid.touch();
    const wb = block[cell] ?? 0;
    if (t.defs[wb]?.light) k.lights.delete(cell);
    if (t.defs[wb]?.object === "bed") k.beds.delete(cell);
    noteCell(g, k, cell, d.edits[i + 2]!);
  }
  if (!k.keepClear) k.keepClear = keepClearMask(g);
}

/** Cells on roads, near POI doors and in exits: nothing may be built there, so no way is ever blocked. */
function keepClearMask(g: Game): Uint8Array {
  const a = g.area;
  const o = a.open!;
  const m = new Uint8Array(a.w * a.h);
  const mark = (x: number, y: number) => {
    const cx = Math.floor(x);
    const cy = Math.floor(y);
    if (cx >= 0 && cy >= 0 && cx < a.w && cy < a.h) m[cy * a.w + cx] = 1;
  };
  const disc = (x: number, y: number, r: number) => {
    for (let yy = Math.floor(y - r); yy <= Math.ceil(y + r); yy++)
      for (let xx = Math.floor(x - r); xx <= Math.ceil(x + r); xx++) if ((xx + 0.5 - x) ** 2 + (yy + 0.5 - y) ** 2 <= r * r) mark(xx, yy);
  };
  for (const e of o.roads.edges) {
    const p = o.roads.nodes[e.a];
    const q = o.roads.nodes[e.b];
    if (!p || !q || e.kind === "water") continue;
    const len = Math.sqrt((q.x - p.x) ** 2 + (q.y - p.y) ** 2);
    const n = Math.max(1, Math.ceil(len * 2));
    // Road centrelines run along the node positions; the width spreads from there (the
    // generator carves roads from the node at the near edge, so cover both ways).
    for (let i = 0; i <= n; i++) {
      const x = p.x + ((q.x - p.x) * i) / n;
      const y = p.y + ((q.y - p.y) * i) / n;
      disc(x, y, e.w / 2 + 0.5);
    }
  }
  for (const poi of o.pois) {
    const dr = poi.door ?? { x: poi.x, y: poi.y };
    disc(dr.x, dr.y, 1.6);
  }
  for (const ex of a.exits) {
    for (let y = Math.floor(ex.rect.y) - 1; y <= Math.ceil(ex.rect.y + ex.rect.h); y++)
      for (let x = Math.floor(ex.rect.x) - 1; x <= Math.ceil(ex.rect.x + ex.rect.w); x++) mark(x, y);
  }
  for (const anchor of Object.keys(a.anchors)) if (anchor.startsWith("door:") || anchor === "start") disc(a.anchors[anchor]!.x, a.anchors[anchor]!.y, 1.1);
  return m;
}

/** Cells of world blocks with this index (built once per area and block, for source searches). */
export function worldCellsOf(g: Game, idx: number): number[] {
  const k = scache(g);
  let l = k.byBlock.get(idx);
  if (l) return l;
  l = [];
  const block = g.area.open?.block;
  if (block) for (let i = 0; i < block.length; i++) if (block[i] === idx) l.push(i);
  k.byBlock.set(idx, l);
  return l;
}

/** Nearest cell (by squared distance from x, y) holding one of the block indices now, within maxR; -1 for none. */
export function nearestCell(g: Game, idxs: readonly number[], x: number, y: number, maxR: number, ok?: (cell: number) => boolean): number {
  if (!g.area.open || !idxs.length) return -1;
  const w = g.area.w;
  const d = sv(g);
  const set = new Set(idxs);
  let best = -1;
  let bd = maxR * maxR;
  const consider = (cell: number) => {
    const dx = (cell % w) + 0.5 - x;
    const dy = Math.floor(cell / w) + 0.5 - y;
    const dd = dx * dx + dy * dy;
    if (dd < bd && set.has(blockIdxAt(g, cell)) && (!ok || ok(cell))) {
      bd = dd;
      best = cell;
    }
  };
  for (const idx of idxs) for (const cell of worldCellsOf(g, idx)) consider(cell);
  for (let i = 0; i < d.edits.length; i += 3) if (set.has(d.edits[i + 2]!)) consider(d.edits[i]!);
  return best;
}

/** Light blocks within BLOCKS.lightRadius, or a placed bed within OPEN_FAIR-style safe distance r. */
export function nearCell(g: Game, cells: Set<number>, x: number, y: number, r: number): boolean {
  if (!cells.size) return false;
  const w = g.area.w;
  const r2 = r * r;
  for (const cell of cells) {
    const dx = (cell % w) + 0.5 - x;
    const dy = Math.floor(cell / w) + 0.5 - y;
    if (dx * dx + dy * dy <= r2) return true;
  }
  return false;
}

/** The view's edit list: the open area's edits while there, nothing elsewhere. */
export function editsView(g: Game): number[] {
  return g.area.open ? sv(g).edits : EMPTY;
}
const EMPTY: number[] = [];

/** OPEN.activeRadius re-exported for the object streamer. */
export const OBJ_IN = OPEN.activeRadius;
export const OBJ_OUT = OPEN.despawnRadius;
export { Tile };
