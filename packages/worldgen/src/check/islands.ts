import { Tile, districtAt, type BuiltWorld, type GameSpec } from "@gen/spec";

const SPAN = 8;

export interface IslandsJoin {
  a: string;
  b: string;
  x: number;
  y: number;
}

export function islandsJoined(spec: GameSpec, world: BuiltWorld): IslandsJoin[] {
  const area = world.areas.open;
  if (spec.open?.layout !== "islands" || !area?.open) return [];
  const { w, h, tiles } = area;
  const walk = (i: number) => tiles[i] === Tile.Empty;
  const wetEnd = (x: number, y: number, dx: number, dy: number) => {
    for (let k = 1; k <= SPAN; k++) {
      const nx = x + dx * k, ny = y + dy * k;
      if (nx < 0 || ny < 0 || nx >= w || ny >= h) return false;
      const j = ny * w + nx;
      if (walk(j)) continue;
      return tiles[j] === Tile.Water;
    }
    return false;
  };
  const span = (i: number) => {
    const x = i % w, y = (i - x) / w;
    return (wetEnd(x, y, 1, 0) && wetEnd(x, y, -1, 0)) || (wetEnd(x, y, 0, 1) && wetEnd(x, y, 0, -1));
  };
  const land = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) if (walk(i) && !span(i)) land[i] = 1;
  const owner = (i: number) => districtAt(area, (i % w) + 0.5, Math.floor(i / w) + 0.5);

  const out: IslandsJoin[] = [];
  const seen = new Set<string>();
  for (let i = 0; i < w * h; i++) {
    if (!land[i]) continue;
    const x = i % w;
    for (const j of [x < w - 1 ? i + 1 : -1, i + w < w * h ? i + w : -1]) {
      if (j < 0 || !land[j]) continue;
      const oi = owner(i), oj = owner(j);
      if (oi === oj) continue;
      const [a, b] = [oi, oj].sort() as [string, string];
      if (seen.has(`${a}|${b}`)) continue;
      seen.add(`${a}|${b}`);
      out.push({ a, b, x, y: (i - x) / w });
    }
  }
  return out;
}
