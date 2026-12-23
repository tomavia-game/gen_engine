import { M, blocks, type Grid } from "./grid";

export const REACH_LIMIT = 24_000;

interface Reach {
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
