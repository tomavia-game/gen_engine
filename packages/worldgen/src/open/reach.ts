/**
 * Reachability on the open area: a flood fill from the start with every gate
 * open (or closed), and the pass that links walkable pockets to the main land
 * by cutting the cheapest way through cliffs (a ramp) or natural blocks.
 */
import { Tile } from "@gen/spec";
import { S, type OpenGen } from "./gen";

/** Tiles reachable on foot from (sx, sy). Gate cells count as open when `gatesOpen`. */
export function reachFrom(g: OpenGen, sx: number, sy: number, gatesOpen: boolean): Uint8Array {
  const { N } = g;
  const seen = new Uint8Array(N * N);
  const q = new Int32Array(N * N);
  let tail = 0;
  const pass = (i: number) => (g.gate[i] ? gatesOpen : g.tile[i] === Tile.Empty);
  const s = Math.floor(sy) * N + Math.floor(sx);
  if (!pass(s)) return seen;
  seen[s] = 1;
  q[tail++] = s;
  for (let h = 0; h < tail; h++) {
    const i = q[h]!;
    const x = i % N;
    if (x > 0 && !seen[i - 1] && pass(i - 1)) { seen[i - 1] = 1; q[tail++] = i - 1; }
    if (x < N - 1 && !seen[i + 1] && pass(i + 1)) { seen[i + 1] = 1; q[tail++] = i + 1; }
    if (i >= N && !seen[i - N] && pass(i - N)) { seen[i - N] = 1; q[tail++] = i - N; }
    if (i < N * N - N && !seen[i + N] && pass(i + N)) { seen[i + N] = 1; q[tail++] = i + N; }
  }
  return seen;
}

/**
 * Join every walkable pocket of at least `minSize` tiles to the land around the
 * start by cutting through the cheapest `cut` tiles (0-1 BFS); smaller natural
 * pockets are filled. Returns the number of tiles cut.
 */
export function linkPockets(g: OpenGen, sx: number, sy: number, cut: (i: number) => boolean, onCut: (i: number) => void, minSize = 12): number {
  const { N } = g;
  const walk = (i: number) => g.tile[i] === Tile.Empty || g.gate[i] === 1;
  const INF = 1 << 30;
  const d = new Int32Array(N * N).fill(INF);
  const par = new Int32Array(N * N).fill(-1);
  const dq = new Int32Array(N * N * 2);
  let head = N * N, tail = N * N;
  const s = Math.floor(sy) * N + Math.floor(sx);
  if (!walk(s)) return 0;
  d[s] = 0;
  dq[tail++] = s;
  while (head < tail) {
    const i = dq[head++]!;
    const x = i % N, y = (i - x) / N;
    for (let k = 0; k < 4; k++) {
      const nx = x + (k === 0 ? 1 : k === 1 ? -1 : 0), ny = y + (k === 2 ? 1 : k === 3 ? -1 : 0);
      if (!g.inner(nx, ny)) continue;
      const j = ny * N + nx;
      const w = walk(j) ? 0 : cut(j) ? 1 : -1;
      if (w < 0) continue;
      const nd = d[i]! + w;
      if (nd < d[j]!) {
        d[j] = nd;
        par[j] = i;
        if (w === 0) dq[--head] = j;
        else dq[tail++] = j;
      }
    }
  }
  // Pockets: walkable tiles not reached at cost 0.
  const comp = new Int32Array(N * N).fill(-1);
  let cuts = 0;
  const stack: number[] = [];
  for (let i = 0; i < N * N; i++) {
    if (comp[i] !== -1 || !walk(i) || d[i] === 0) continue;
    const tiles: number[] = [];
    comp[i] = i;
    stack.push(i);
    while (stack.length) {
      const c = stack.pop()!;
      tiles.push(c);
      const x = c % N;
      for (const j of [x > 0 ? c - 1 : -1, x < N - 1 ? c + 1 : -1, c - N, c + N]) {
        if (j < 0 || j >= N * N || comp[j] !== -1 || !walk(j) || d[j] === 0) continue;
        comp[j] = i;
        stack.push(j);
      }
    }
    let best = -1;
    for (const t of tiles) if (best < 0 || d[t]! < d[best]!) best = t;
    if (tiles.length < minSize || d[best]! >= INF) {
      // Tiny natural pockets (between cliffs) are filled; anything else is left alone.
      if (tiles.length < minSize && tiles.every((t) => g.surf[t] === S.Ground || g.surf[t] === S.Forest)) for (const t of tiles) g.setSolid(t, S.Cliff);
      continue;
    }
    for (let c = best; c >= 0 && d[c]! > 0; c = par[c]!) {
      if (!walk(c)) { onCut(c); cuts++; }
    }
  }
  return cuts;
}
