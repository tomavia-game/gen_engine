/**
 * What each tile of an open area looks like from above, decided once per area
 * (and per edited cell) from the built world: ground, road, sidewalk, path,
 * water, building, block or cliff. Pure, so the chunk painter, the prop planner
 * and the tests share one answer. Also the lane-marking segments of the road graph.
 */
import { PAINTED_ROAD_STYLES, Tile, districtAt, type Area, type BuiltWorld, type GameSpec } from "@gen/spec";
import type { ViewRect } from "../context";
import { isSkyFloor } from "../../assets/skyFloor";

export const Cell = {
  Ground: 0,
  Road: 1,
  Sidewalk: 2,
  Path: 3,
  Water: 4,
  Building: 5,
  /** A flat block drawn into the chunk texture (rock, ore, soil, built, seal). */
  Block: 6,
  /** Natural solid ground: cliffs, the border, dense rock. */
  Cliff: 7,
  /** Low obstacle (fence, hedge). */
  Low: 8,
  /** Plaza or yard paving. */
  Paving: 9,
  /** Open sky between floating islands: water for the sim, the void for the eye (assets/skyFloor.ts). */
  Sky: 10,
} as const;
export type CellKind = (typeof Cell)[keyof typeof Cell];

/** Block kinds drawn upright (sorted with entities) rather than flat in the chunk texture. */
export const UPRIGHT_BLOCKS: ReadonlySet<string> = new Set(["tree", "plant", "station", "light"]);

/** The surface a floor material stands for, from its slot key ("terrain:<biome>:road" ...). */
export function surfaceOf(key: string | undefined): CellKind {
  if (!key) return Cell.Ground;
  const part = key.split(":").pop() ?? "";
  if (/road|street|asphalt|avenue|lane/.test(part)) return Cell.Road;
  if (/sidewalk|pavement|kerb|curb/.test(part)) return Cell.Sidewalk;
  if (/plaza|paving|square|yard|lot|tiles/.test(part)) return Cell.Paving;
  if (/path|trail|dirt|track|boardwalk/.test(part)) return Cell.Path;
  return Cell.Ground;
}

export interface OpenGrid {
  w: number;
  h: number;
  chunk: number;
  cols: number;
  rows: number;
  /** Cell kind per tile. */
  kind: Uint8Array;
  /** District index per tile (into OpenArea.districts). */
  district: Uint8Array;
  /** Block index per tile (into BuiltWorld.blocks), 0 none; edits applied. */
  block: Uint16Array;
  /** Building index per tile, -1 none. */
  building: Int32Array;
  /** Block kind by block index ("" for unknown). */
  blockKinds: string[];
  /** Building indexes touching each chunk (row-major chunks). */
  chunkBuildings: number[][];
}

export function blockKindsOf(world: Pick<BuiltWorld, "blocks">, spec: Pick<GameSpec, "blocks">): string[] {
  const ids = world.blocks ?? [""];
  return ids.map((id) => (id ? spec.blocks?.find((b) => b.id === id)?.kind ?? "" : ""));
}

export function classifyArea(area: Area, world: Pick<BuiltWorld, "blocks">, spec: Pick<GameSpec, "blocks">): OpenGrid {
  const o = area.open!;
  const { w, h } = area;
  const chunk = o.chunk || 32;
  const cols = Math.ceil(w / chunk), rows = Math.ceil(h / chunk);
  const n = w * h;
  const grid: OpenGrid = {
    w, h, chunk, cols, rows,
    kind: new Uint8Array(n),
    district: new Uint8Array(n),
    block: new Uint16Array(n),
    building: new Int32Array(n).fill(-1),
    blockKinds: blockKindsOf(world, spec),
    chunkBuildings: Array.from({ length: cols * rows }, () => []),
  };
  const dcols = Math.ceil(w / o.districtCell);
  for (let y = 0; y < h; y++) {
    const drow = Math.floor(y / o.districtCell) * dcols;
    for (let x = 0; x < w; x++) grid.district[y * w + x] = o.districtMap[drow + Math.floor(x / o.districtCell)] ?? 0;
  }
  o.buildings.forEach((b, bi) => {
    const x0 = Math.max(0, Math.floor(b.rect.x)), y0 = Math.max(0, Math.floor(b.rect.y));
    const x1 = Math.min(w, Math.ceil(b.rect.x + b.rect.w)), y1 = Math.min(h, Math.ceil(b.rect.y + b.rect.h));
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) grid.building[y * w + x] = bi;
    for (let cy = Math.floor(y0 / chunk); cy <= Math.floor((y1 - 1) / chunk); cy++)
      for (let cx = Math.floor(x0 / chunk); cx <= Math.floor((x1 - 1) / chunk); cx++) {
        if (cx >= 0 && cy >= 0 && cx < cols && cy < rows) grid.chunkBuildings[cy * cols + cx]!.push(bi);
      }
  });
  for (let i = 0; i < n; i++) {
    grid.block[i] = o.block[i] ?? 0;
    grid.kind[i] = cellKind(area, grid, i, area.tiles[i]!);
  }
  return grid;
}

/** Kind of one cell from its tile and block (used again when an edit changes a cell). */
export function cellKind(area: Area, grid: Pick<OpenGrid, "building" | "block" | "blockKinds">, i: number, tile: number): CellKind {
  const bi = grid.block[i]!;
  if (bi) return UPRIGHT_BLOCKS.has(grid.blockKinds[bi] ?? "") ? floorKind(area, i) : Cell.Block;
  if (tile === Tile.Water) return isSkyFloor(area.materials[area.floor?.[i] ?? 0]?.key) ? Cell.Sky : Cell.Water;
  if (tile === Tile.Solid || tile === Tile.Breakable) return grid.building[i]! >= 0 ? Cell.Building : Cell.Cliff;
  if (tile === Tile.Pit) return Cell.Cliff;
  if (tile === Tile.Low) return Cell.Low;
  return floorKind(area, i);
}

function floorKind(area: Area, i: number): CellKind {
  const m = area.floor?.[i] ?? 0;
  return m ? surfaceOf(area.materials[m]?.key) : Cell.Ground;
}

/**
 * Apply sim edits (flat triples [cell, tile, block]) to the grid. Returns the chunk
 * indexes whose look changed.
 */
export function applyEdits(area: Area, grid: OpenGrid, cells: readonly number[], applied: Map<number, number>): Set<number> {
  const dirty = new Set<number>();
  const seen = new Set<number>();
  for (let k = 0; k + 2 < cells.length; k += 3) {
    const i = cells[k]!, tile = cells[k + 1]!, block = cells[k + 2]!;
    if (i < 0 || i >= grid.kind.length) continue;
    seen.add(i);
    const sig = tile * 65536 + block;
    if (applied.get(i) === sig) continue;
    applied.set(i, sig);
    grid.block[i] = block;
    grid.kind[i] = cellKind(area, grid, i, tile);
    markDirty(grid, i, dirty);
  }
  // Cells no longer edited (regrown, undone) go back to the built world.
  for (const i of [...applied.keys()]) {
    if (seen.has(i)) continue;
    applied.delete(i);
    grid.block[i] = area.open!.block[i] ?? 0;
    grid.kind[i] = cellKind(area, grid, i, area.tiles[i]!);
    markDirty(grid, i, dirty);
  }
  return dirty;
}

function markDirty(grid: OpenGrid, i: number, dirty: Set<number>): void {
  const x = i % grid.w, y = (i - x) / grid.w;
  // A cell's look spills one tile into its neighbours (rounded edges, shadows).
  for (const [dx, dy] of [[0, 0], [-1, 0], [1, 0], [0, -1], [0, 1]] as const) {
    const nx = x + dx, ny = y + dy;
    if (nx < 0 || ny < 0 || nx >= grid.w || ny >= grid.h) continue;
    dirty.add(Math.floor(ny / grid.chunk) * grid.cols + Math.floor(nx / grid.chunk));
  }
}

export interface Marking {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  /** "dash": white dashed centre line. "double": two solid yellow lines. "lane": white dashed lane divider. */
  style: "dash" | "double" | "lane";
}

/**
 * Lane markings along the road graph: streets get a dashed centre line, avenues a
 * double yellow centre and dashed lane dividers. Lines stop short of junctions so
 * crossings stay clean. In tile coordinates.
 */
export function roadMarkings(area: Area): Marking[] {
  const g = area.open?.roads;
  if (!g) return [];
  const degree = new Map<number, number>();
  for (const e of g.edges) {
    degree.set(e.a, (degree.get(e.a) ?? 0) + 1);
    degree.set(e.b, (degree.get(e.b) ?? 0) + 1);
  }
  const out: Marking[] = [];
  for (const e of g.edges) {
    if (e.kind !== "street" && e.kind !== "avenue") continue;
    const a = g.nodes[e.a], b = g.nodes[e.b];
    if (!a || !b) continue;
    // Lane paint only where the district is a modern one: a village's dirt road stays bare.
    const district = area.open!.districts.find((d) => d.regionId === districtAt(area, (a.x + b.x) / 2, (a.y + b.y) / 2));
    if (district && !PAINTED_ROAD_STYLES.has(district.style)) continue;
    const dx = b.x - a.x, dy = b.y - a.y;
    const len = Math.hypot(dx, dy);
    if (len < 1) continue;
    const ux = dx / len, uy = dy / len;
    const cut = e.w / 2 + 0.6;
    const s0 = (degree.get(e.a) ?? 0) > 2 ? cut : 0;
    const s1 = (degree.get(e.b) ?? 0) > 2 ? cut : 0;
    if (len - s0 - s1 < 1) continue;
    const seg = (off: number, style: Marking["style"]) => out.push({
      x0: a.x + ux * s0 - uy * off, y0: a.y + uy * s0 + ux * off,
      x1: b.x - ux * s1 - uy * off, y1: b.y - uy * s1 + ux * off, style,
    });
    if (e.kind === "street") seg(0, "dash");
    else {
      seg(0, "double");
      seg(e.w / 4, "lane");
      seg(-e.w / 4, "lane");
    }
  }
  return out;
}
/** Chunks needed for a view: those overlapping it plus `margin` tiles, nearest to the centre first. */
export function chunksFor(view: ViewRect, margin: number, chunk: number, cols: number, rows: number): number[] {
  const x0 = Math.max(0, Math.floor((view.x0 - margin) / chunk)), x1 = Math.min(cols - 1, Math.floor((view.x1 + margin) / chunk));
  const y0 = Math.max(0, Math.floor((view.y0 - margin) / chunk)), y1 = Math.min(rows - 1, Math.floor((view.y1 + margin) / chunk));
  const cx = (view.x0 + view.x1) / 2 / chunk - 0.5, cy = (view.y0 + view.y1) / 2 / chunk - 0.5;
  const out: number[] = [];
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) out.push(y * cols + x);
  return out.sort((a, b) => {
    const ax = (a % cols) - cx, ay = Math.floor(a / cols) - cy, bx = (b % cols) - cx, by = Math.floor(b / cols) - cy;
    return ax * ax + ay * ay - (bx * bx + by * by);
  });
}
