/**
 * The fewest enemies a regional stage should hold (#19): a big forest with
 * three foes in it, or a first level with two, plays as an empty walk. The
 * floor is RAMP (tuning.ts) per walkable area (top view) or stage length
 * (side view), for regions with an enemy mix; towns, arenas, wave regions and
 * open worlds are exempt. The open-field generators top up to it
 * (top/overworld.ts, side/linear.ts) and verify reports stages still short.
 */
import { RAMP, Tile, type GameSpec } from "@gen/spec";

export interface EnemyFloor {
  need: number;
  /** Walkable tiles (top view) or stage length in tiles (side view). */
  size: number;
}

export function enemyFloor(spec: GameSpec, regionId: string, view: "top" | "side", w: number, h: number, tiles: ArrayLike<number>): EnemyFloor {
  const region = spec.regions.find((r) => r.id === regionId);
  if (spec.open || !region || !region.enemies.length || region.beats.some((b) => b.beat === "waves") || /_(town|arena)$/.test(region.layout)) return { need: 0, size: 0 };
  if (view === "side") {
    const size = Math.max(w, h);
    return { need: Math.floor(size / RAMP.sideTilesPerEnemy), size };
  }
  let size = 0;
  for (let i = 0; i < tiles.length; i++) if (tiles[i] === Tile.Empty || tiles[i] === Tile.Hazard) size++;
  return { need: Math.floor((size * RAMP.topPer1000) / 1000), size };
}

/** Points along a route, every `step` tiles, for spreading enemies out. */
export function routePoints(route: readonly { x: number; y: number }[], step: number): { x: number; y: number }[] {
  const out: { x: number; y: number }[] = [];
  for (let i = 0; i < route.length; i++) {
    const a = route[i]!;
    out.push({ x: a.x, y: a.y });
    const b = route[i + 1];
    if (!b) continue;
    const d = Math.sqrt((b.x - a.x) * (b.x - a.x) + (b.y - a.y) * (b.y - a.y));
    const n = Math.floor(d / step);
    for (let k = 1; k < n; k++) out.push({ x: a.x + ((b.x - a.x) * k) / n, y: a.y + ((b.y - a.y) * k) / n });
  }
  return out;
}

/**
 * Up to `missing` points, each the candidate farthest from every enemy so far
 * (placed ones count as they are added), at least `minGap` tiles from all of
 * them. `place` puts one enemy near a point and returns where, or null when it
 * cannot (that point is then dropped). Returns the number placed.
 */
export function spreadEnemies(
  candidates: { x: number; y: number }[],
  enemies: { x: number; y: number }[],
  missing: number,
  minGap: number,
  place: (p: { x: number; y: number }) => { x: number; y: number } | null,
  dist: (a: { x: number; y: number }, b: { x: number; y: number }) => number,
): number {
  const pool = [...candidates];
  const at = [...enemies];
  let placed = 0;
  while (placed < missing && pool.length) {
    let best = -1;
    let bestD = -1;
    pool.forEach((p, i) => {
      let d = Infinity;
      for (const e of at) d = Math.min(d, dist(p, e));
      if (d > bestD) { bestD = d; best = i; }
    });
    if (best < 0 || bestD < minGap) break;
    const p = pool.splice(best, 1)[0]!;
    const s = place(p);
    if (!s) continue;
    at.push(s);
    placed++;
  }
  return placed;
}
