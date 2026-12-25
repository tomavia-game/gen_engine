import { Tile, type Area } from "@gen/spec";
import { DASH_PIT, doorCells } from "../check/top";

const STATES = [{ swim: false, dash: false }, { swim: true, dash: false }, { swim: false, dash: true }, { swim: true, dash: true }] as const;
export type TopLabels = Int32Array[];
const STEPS = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;

export function shutCells(area: Area, isDoor: (uid: string) => boolean): Uint8Array {
  const shut = new Uint8Array(area.w * area.h);
  for (const s of area.spawns) if (isDoor(s.uid)) for (const [x, y] of doorCells(s)) if (x >= 0 && y >= 0 && x < area.w && y < area.h) shut[y * area.w + x] = 1;
  return shut;
}

function label(tiles: ArrayLike<number>, w: number, h: number, shut: Uint8Array, swim: boolean, dash: boolean): Int32Array {
  const walk = (i: number) => {
    const t = tiles[i]!;
    return !shut[i] && (t === Tile.Empty || t === Tile.Hazard || t === Tile.Breakable || t === Tile.Ladder || t === Tile.OneWay || (t === Tile.Water && swim));
  };
  const out = new Int32Array(w * h);
  const stack: number[] = [];
  let id = 0;
  for (let i = 0; i < w * h; i++) {
    if (out[i] || !walk(i)) continue;
    out[i] = ++id;
    stack.push(i);
    while (stack.length) {
      const c = stack.pop()!;
      const x = c % w, y = (c - x) / w;
      for (const [dx, dy] of STEPS) {
        for (let k = 1; k <= (dash ? DASH_PIT + 1 : 1); k++) {
          const nx = x + dx * k, ny = y + dy * k;
          if (nx < 0 || ny < 0 || nx >= w || ny >= h) break;
          const n = ny * w + nx;
          if (walk(n)) {
            if (!out[n]) (out[n] = id), stack.push(n);
            break;
          }
          if (tiles[n] !== Tile.Pit) break;
        }
      }
    }
  }
  return out;
}

export const labelsFor = (area: Area, tiles: ArrayLike<number>, shut: Uint8Array, states: readonly { swim: boolean; dash: boolean }[]): TopLabels =>
  states.map((s) => label(tiles, area.w, area.h, shut, s.swim, s.dash));
export const labelsOf = (area: Area, tiles: ArrayLike<number>, shut: Uint8Array): TopLabels => labelsFor(area, tiles, shut, STATES);

export function sameWays(before: TopLabels, after: TopLabels): boolean {
  return before.every((a, k) => {
    const b = after[k]!;
    const to = new Map<number, number>();
    const from = new Map<number, number>();
    const fresh = new Set<number>();
    for (let i = 0; i < a.length; i++) {
      const p = a[i]!, q = b[i]!;
      if (q && !p) fresh.add(q);
      if (!p || !q) continue;
      if ((to.get(p) ?? q) !== q || (from.get(q) ?? p) !== p) return false;
      to.set(p, q);
      from.set(q, p);
    }
    for (const q of fresh) if (!from.has(q)) return false;
    return true;
  });
}
