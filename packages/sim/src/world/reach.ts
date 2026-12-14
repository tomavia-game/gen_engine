/**
 * Walking reach: which tiles of the loaded area the player can walk to now, from where they stand.
 *
 * A 4-neighbour flood over the live grid from the origin tile: a tile is passable when the mover's mask lets
 * it through (`blocks` in grid.ts), so solid tiles, shut doors and gates (objects write Solid into the grid)
 * and, for a walker, water and pits stop it. The flood visits at most `REACH_LIMIT` tiles; past that a tile
 * counts as not reached (the callers ask "can the player walk there now", and no is the safe answer for a
 * place that far).
 *
 * Cached per grid (one per loaded area): the flood is kept while the grid's version (`Grid.ver`, bumped by
 * every tile write) and the mask are unchanged and the origin is still inside what it reached (for a flood
 * cut short, still the tile it started from). Buffers are allocated once per grid, so a query when nothing
 * changed allocates nothing and costs one array read. Deterministic, and independent of history (a loaded game
 * answers as the one that played on): the result depends on the live tiles and the origin tile only.
 */
import { M, blocks, type Grid } from "./grid";

/** Most tiles one flood visits (a large regional area is about this size; an open world is larger). */
export const REACH_LIMIT = 24_000;

interface Reach {
  /** Tile i was reached by the flood stamped `stamp`. */
  seen: Uint32Array;
  stamp: number;
  queue: Int32Array;
  ver: number;
  mask: number;
  ox: number;
  oy: number;
  cut: boolean;
}

const cache = new WeakMap<Grid, Reach>();

/** The mover mask for walking reach: the player's, without crossing pits (falling in is not walking there). */
export const walkMask = (playerMask: number): number => playerMask & ~M.PassPit;

function flood(grid: Grid, r: Reach, ox: number, oy: number, mask: number): void {
  const { w, h } = grid;
  if (++r.stamp > 0xfffffff0) {
    r.seen.fill(0);
    r.stamp = 1;
  }
  const s = r.stamp;
  r.ver = grid.ver;
  r.mask = mask;
  r.ox = ox;
  r.oy = oy;
  r.cut = false;
  if (ox < 0 || oy < 0 || ox >= w || oy >= h) return;
  const q = r.queue;
  const tiles = grid.tiles;
  let head = 0;
  let tail = 0;
  const start = oy * w + ox;
  r.seen[start] = s;
  q[tail++] = start;
  while (head < tail) {
    const i = q[head++]!;
    const x = i % w;
    for (let k = 0; k < 4; k++) {
      let j: number;
      if (k === 0) { if (x === 0) continue; j = i - 1; }
      else if (k === 1) { if (x === w - 1) continue; j = i + 1; }
      else if (k === 2) { if (i < w) continue; j = i - w; }
      else { j = i + w; if (j >= w * h) continue; }
      if (r.seen[j] === s || blocks(tiles[j]!, mask)) continue;
      if (tail >= q.length) { r.cut = true; continue; }
      r.seen[j] = s;
      q[tail++] = j;
    }
  }
}

/**
 * Can a mover with `mask` standing at (ox, oy) walk to tile (tx, ty) now? The target tile must be reached; when
 * the mover could not stand on it (a foe hovering over water, a person behind a counter), one of its eight
 * neighbours.
 */
export function canWalk(grid: Grid, mask: number, ox: number, oy: number, tx: number, ty: number): boolean {
  const { w, h } = grid;
  let r = cache.get(grid);
  if (!r) {
    r = { seen: new Uint32Array(w * h), stamp: 0, queue: new Int32Array(Math.min(REACH_LIMIT, w * h)), ver: -1, mask: -1, ox: 0, oy: 0, cut: false };
    cache.set(grid, r);
  }
  const inside = ox >= 0 && oy >= 0 && ox < w && oy < h && r.seen[oy * w + ox] === r.stamp;
  const stale = r.ver !== grid.ver || r.mask !== mask || !inside || (r.cut && (ox !== r.ox || oy !== r.oy));
  if (stale) flood(grid, r, ox, oy, mask);
  if (tx < 0 || ty < 0 || tx >= w || ty >= h) return false;
  if (!blocks(grid.tiles[ty * w + tx]!, mask)) return r.seen[ty * w + tx] === r.stamp;
  for (let dy = -1; dy <= 1; dy++) {
    const y = ty + dy;
    if (y < 0 || y >= h) continue;
    for (let dx = -1; dx <= 1; dx++) {
      const x = tx + dx;
      if (x < 0 || x >= w) continue;
      if (r.seen[y * w + x] === r.stamp) return true;
    }
  }
  return false;
}
