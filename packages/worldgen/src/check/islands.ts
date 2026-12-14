/**
 * Islands check: on a spec with `open.layout: "islands"`, the built world must
 * keep every district on its own land, joined to its neighbours only by bridges
 * (docs/OPENWORLD.md step 4a). It reads the built world alone (no generator
 * state), so verify can tell whether a world the player gets has the islands the
 * brief chose.
 *
 * A bridge is told from land by its shape: a walkable tile is part of a span when,
 * along one axis, the walkable run through it ends in water on both sides within
 * `SPAN` tiles (a crossing is at most an avenue wide; open water lies beside it).
 * With every span taken out, no walkable tile of one district may touch one of another.
 * A land world checked against an islands spec fails: its districts share one ground.
 */
import { Tile, districtAt, type BuiltWorld, type GameSpec } from "@gen/spec";

/** Farthest a bridge tile lies from the water beside the bridge, along the bridge's width. */
const SPAN = 8;

export interface IslandsJoin {
  /** The two districts whose land touches (sorted). */
  a: string;
  b: string;
  /** A tile where they meet on land. */
  x: number;
  y: number;
}

/** Pairs of districts whose land touches other than over a bridge; empty when the spec is not islands or all is well. */
export function islandsJoined(spec: GameSpec, world: BuiltWorld): IslandsJoin[] {
  const area = world.areas.open;
  if (spec.open?.layout !== "islands" || !area?.open) return [];
  const { w, h, tiles } = area;
  const walk = (i: number) => tiles[i] === Tile.Empty;
  /** Walk from i in direction (dx, dy) along walkable tiles; true when water ends the run within SPAN. */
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

  // Two districts' land in one walkable piece must touch somewhere: look for the touch itself.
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
