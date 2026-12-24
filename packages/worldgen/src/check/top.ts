/**
 * Top-view reachability: a flood fill over walkable cells. Closed doors block
 * their cells; a dodge roll crosses pit runs of up to two tiles; swimming
 * opens water.
 */
import { Tile, type Area, type Spawn } from "@gen/spec";

export interface TopState {
  abilities: Set<string>;
  closed: Set<string>;
  blocksHold?: boolean;
}

export const DASH_PIT = 2;

export function topReach(area: Area, st: TopState, from: { x: number; y: number }): Uint8Array {
  const { w, h } = area;
  const swim = st.abilities.has("swim");
  const dash = st.abilities.has("dash");
  const walk = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) {
    const t = area.tiles[i]!;
    walk[i] = t === Tile.Empty || t === Tile.Hazard || (t === Tile.Breakable && !st.blocksHold) || t === Tile.Ladder || t === Tile.OneWay || (t === Tile.Water && swim) ? 1 : 0;
  }
  for (const s of area.spawns) {
    if (s.kind !== "object" || !st.closed.has(s.uid)) continue;
    for (const [x, y] of doorCells(s)) if (x >= 0 && y >= 0 && x < w && y < h) walk[y * w + x] = 0;
  }
  const seen = new Uint8Array(w * h);
  const q: number[] = [];
  const sx = Math.floor(from.x), sy = Math.floor(from.y);
  outer: for (let r = 0; r < 3; r++)
    for (let dy = -r; dy <= r; dy++)
      for (let dx = -r; dx <= r; dx++) {
        const x = sx + dx, y = sy + dy;
        if (x >= 0 && y >= 0 && x < w && y < h && walk[y * w + x]) { seen[y * w + x] = 1; q.push(y * w + x); break outer; }
      }
  while (q.length) {
    const i = q.pop()!;
    const x = i % w, y = (i - x) / w;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
      const n = ny * w + nx;
      if (walk[n] && !seen[n]) { seen[n] = 1; q.push(n); continue; }
      // Roll across a short pit.
      if (dash && area.tiles[n] === Tile.Pit) {
        for (let k = 2; k <= DASH_PIT + 1; k++) {
          const fx = x + dx * k, fy = y + dy * k;
          if (fx < 0 || fy < 0 || fx >= w || fy >= h) break;
          const f = fy * w + fx;
          if (area.tiles[f] === Tile.Pit) continue;
          if (walk[f] && !seen[f]) { seen[f] = 1; q.push(f); }
          break;
        }
      }
    }
  }
  return seen;
}

/** Cells a door occupies: centred on its position, `w` by `h` tiles. */
export function doorCells(s: Spawn): [number, number][] {
  const pw = s.props?.w ?? 1, ph = s.props?.h ?? 1;
  const out: [number, number][] = [];
  const x0 = Math.floor(s.x - pw / 2 + 0.01), y0 = Math.floor(s.y - ph / 2 + 0.01);
  for (let y = y0; y < y0 + ph; y++) for (let x = x0; x < x0 + pw; x++) out.push([x, y]);
  return out;
}

export function topTouch(seen: Uint8Array, area: Area, x: number, y: number, r = 1): boolean {
  const cx = Math.floor(x), cy = Math.floor(y);
  for (let dy = -r; dy <= r; dy++)
    for (let dx = -r; dx <= r; dx++) {
      const nx = cx + dx, ny = cy + dy;
      if (nx >= 0 && ny >= 0 && nx < area.w && ny < area.h && seen[ny * area.w + nx]) return true;
    }
  return false;
}

export function topInSolid(area: Area, s: Spawn): boolean {
  const x = Math.floor(s.x), y = Math.floor(s.y);
  if (x < 0 || y < 0 || x >= area.w || y >= area.h) return true;
  const t = area.tiles[y * area.w + x];
  if (s.kind === "object" && (s.objectType === "door" || s.props?.gate)) return false;
  if (s.kind === "enemy" || s.kind === "boss") {
    const flying = false;
    void flying;
  }
  return t === Tile.Solid || t === Tile.Low || t === Tile.Pit || (t === Tile.Water && s.kind !== "enemy" && s.kind !== "boss");
}
