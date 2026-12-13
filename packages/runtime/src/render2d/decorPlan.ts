/**
 * Decor direction: decides which of the generator's decor entries are drawn
 * and with which asset, so a scene reads at a glance.
 *
 * - Priority: structures and landmarks, then lights, then tall scenery, then
 *   filler. Within a 6x6-tile cell only a few tall and filler props are drawn.
 * - Walkable paths stay clear: filler on or right beside a path is dropped.
 * - Top view natural walls are planted by the terrain, so generator scenery
 *   inside solid mass is dropped there rather than doubled.
 * - No repeats: the same distinctive asset (a maypole, a hay cart) is never
 *   drawn twice within several tiles; common foliage may repeat more closely.
 * - No false loot (#18): in top view a crate, barrel or pot drawn on walkable
 *   ground looks like the breakables that really break, but decor never does;
 *   those are not drawn, so a container in the play space is a real object.
 *
 * Pure function of the area and the slot pools, so it is testable without
 * rendering.
 */
import { Tile, type Area, type Asset, type Decor } from "@gen/spec";
import { hash01 } from "../assets/hash";

export interface DecorPick {
  d: Decor;
  /** Asset id to draw (a member of the slot's pool), or "" to let the library choose. */
  asset: string;
}

export interface DecorPlanStats {
  input: number;
  drawn: number;
  droppedLoot: number;
  droppedSolid: number;
  droppedPath: number;
  droppedDensity: number;
  droppedRepeat: number;
}

const CELL = 6;
const CAP_TALL = 2;
const CAP_FILLER = 3;

/**
 * Top view: decor that would read as something to smash open (a crate, barrel or pot standing on
 * walkable ground) while it is only scenery. Walls, hedges and water keep their containers: nobody
 * reaches those to try.
 */
export function readsAsLoot(area: Pick<Area, "view" | "w" | "h" | "tiles" | "open">, d: Pick<Decor, "x" | "y" | "layer">, cat: string): boolean {
  // The open world's streets are drawn by their own renderers and keep their dressing.
  if (area.view !== "top" || area.open || cat !== "container" || d.layer === "far" || d.layer === "back") return false;
  const x = Math.floor(d.x), y = Math.floor(d.y - 0.01);
  if (x < 0 || y < 0 || x >= area.w || y >= area.h) return false;
  const t = area.tiles[y * area.w + x];
  return t === Tile.Empty || t === Tile.Hazard;
}

export function priorityOf(key: string, cat: string): number {
  if (key.startsWith("landmark:") || key.startsWith("objtype:") || cat === "structure") return 0;
  if (cat === "light" || cat === "sign") return 1;
  if (cat === "tall") return 2;
  return 3;
}

/** Foliage-like assets can repeat closely; anything else is distinctive and is spaced out. */
export function isCommon(a: Asset | undefined): boolean {
  if (!a) return true;
  return a.roles.some((r) => r === "tree" || r === "foliage" || r === "grass" || r === "detail") || a.tiles <= 0.7;
}

export function planDecor(
  area: Area,
  categoryOf: (key: string) => string,
  pool: (key: string) => Asset[],
  opts: { naturalWalls: boolean },
): { picks: DecorPick[]; stats: DecorPlanStats } {
  const top = area.view === "top";
  const w = area.w, h = area.h;
  const tileAt = (x: number, y: number) => (x < 0 || y < 0 || x >= w || y >= h ? Tile.Solid : area.tiles[y * w + x]!);
  // Path cells: floor material that differs from the most common floor (the base ground).
  const isPath = (() => {
    if (!top || !area.floor) return () => false;
    const counts = new Map<number, number>();
    for (const f of area.floor) if (f) counts.set(f, (counts.get(f) ?? 0) + 1);
    const base = [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 0;
    return (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && tileAt(x, y) === Tile.Empty && !!area.floor![y * w + x] && area.floor![y * w + x] !== base;
  })();
  const nearPath = (x: number, y: number, r: number) => {
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) if (isPath(x + dx, y + dy)) return true;
    return false;
  };
  const stats: DecorPlanStats = { input: area.decor.length, drawn: 0, droppedLoot: 0, droppedSolid: 0, droppedPath: 0, droppedDensity: 0, droppedRepeat: 0 };
  const ranked = area.decor
    .map((d, i) => {
      const cat = categoryOf(d.key);
      return { d, cat, pr: priorityOf(d.key, cat), order: hash01(Math.round(d.x * 8), Math.round(d.y * 8), i) };
    })
    .sort((a, b) => a.pr - b.pr || a.order - b.order);
  const cells = new Map<number, { tall: number; filler: number }>();
  const placed = new Map<string, { x: number; y: number }[]>();
  const picks: DecorPick[] = [];
  for (const r of ranked) {
    const { d, cat, pr } = r;
    const cx = Math.floor(d.x), cy = Math.floor(d.y - 0.01);
    const filler = pr >= 2;
    if (readsAsLoot(area, d, cat)) {
      stats.droppedLoot++;
      continue;
    }
    if (top && filler && d.layer !== "far") {
      if (opts.naturalWalls && tileAt(cx, cy) === Tile.Solid && cat !== "light") {
        stats.droppedSolid++;
        continue;
      }
      if (nearPath(cx, cy, pr === 2 ? 1 : 0) || (pr === 3 && isPath(cx, cy + 1))) {
        stats.droppedPath++;
        continue;
      }
    }
    if (filler && d.layer !== "far") {
      const ck = Math.floor(d.x / CELL) * 4096 + Math.floor(d.y / CELL);
      const c = cells.get(ck) ?? { tall: 0, filler: 0 };
      const capped = pr === 2 ? c.tall >= CAP_TALL : c.filler >= (top ? CAP_FILLER : CAP_FILLER + 2);
      if (capped) {
        stats.droppedDensity++;
        continue;
      }
      if (pr === 2) c.tall++;
      else c.filler++;
      cells.set(ck, c);
    }
    // Asset: the first pool member (in position-hash order) not drawn nearby.
    const members = pool(d.key);
    let asset = "";
    if (members.length) {
      const start = Math.floor(r.order * members.length);
      let ok = false;
      for (let i = 0; i < members.length && !ok; i++) {
        const a = members[(start + i) % members.length]!;
        const minD = isCommon(a) ? (top ? 2.5 : 3) : pr <= 1 ? 4 : 9;
        const near = (placed.get(a.id) ?? []).some((p) => Math.abs(p.x - d.x) < minD && Math.abs(p.y - d.y) < minD);
        if (!near) {
          asset = a.id;
          ok = true;
        }
      }
      if (!ok) {
        if (pr >= 1) {
          stats.droppedRepeat++;
          continue;
        }
        asset = members[start % members.length]!.id;
      }
      const list = placed.get(asset) ?? [];
      list.push({ x: d.x, y: d.y });
      placed.set(asset, list);
    }
    picks.push({ d, asset });
  }
  stats.drawn = picks.length;
  return { picks, stats };
}
