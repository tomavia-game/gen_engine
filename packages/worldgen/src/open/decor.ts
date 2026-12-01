/**
 * Decor of the open area, emitted once with a priority; `thinDecor` then keeps
 * at most 60 per chunk. Street lights every 8 tiles along streets and avenues,
 * street furniture by style, lamps along paths near points of interest, trees
 * along forest edges of the world, ground cover and reeds in the wilds.
 */
import { Tile, slot } from "@gen/spec";
import { valueNoise } from "./noise";
import { S, dist, type OpenGen } from "./gen";

const LAMP = "#ffd27a";

export function decorate(g: OpenGen): void {
  const { N } = g;
  const rng = g.rng.fork("decor");
  // Street lights and furniture along paved roads.
  for (const s of g.segs) {
    if (s.kind !== "street" && s.kind !== "avenue") continue;
    const len = dist(s.ax, s.ay, s.bx, s.by);
    if (len < 4) continue;
    const ux = (s.bx - s.ax) / len, uy = (s.by - s.ay) / len;
    const off = s.w / 2 + 0.5;
    let side = 1;
    for (let t = 3; t < len - 2; t += 8) {
      const x = s.ax + ux * t - uy * off * side, y = s.ay + uy * t + ux * off * side;
      side = -side;
      const i = Math.floor(y) * N + Math.floor(x);
      if (!g.inner(Math.floor(x), Math.floor(y)) || g.surf[i] !== S.Sidewalk) continue;
      const biome = g.district(i).region.biome;
      g.deco(slot.prop(biome, "light"), x, y, 4, { light: { r: 5, color: LAMP }, scale: 0.9 });
      if (rng.chance(0.35)) {
        const kind = rng.pick(["sign", "furniture", "container"] as const);
        const bx = x + ux * 3, by = y + uy * 3;
        const j = Math.floor(by) * N + Math.floor(bx);
        if (g.inner(Math.floor(bx), Math.floor(by)) && g.surf[j] === S.Sidewalk) g.deco(slot.prop(biome, kind), bx, by, 2, { scale: 0.8 });
      }
    }
  }
  // Lamps along paths close to points of interest, so places glow at night.
  for (const site of g.sites) {
    const d = g.districts[site.d]!;
    if (d.urban) continue;
    g.deco(slot.prop(d.region.biome, "light"), site.door.x + 1.5, site.door.y, 5, { light: { r: 5, color: LAMP }, scale: 0.9 });
  }
  // Natural scatter.
  const seed = rng.int(1, 1 << 30);
  for (let y = 4; y < N - 4; y += 2)
    for (let x = 4; x < N - 4; x += 2) {
      const jx = x + rng.range(0, 1.6), jy = y + rng.range(0, 1.6);
      const i = Math.floor(jy) * N + Math.floor(jx);
      const d = g.district(i);
      const biome = d.region.biome;
      const s = g.surf[i]!;
      if (s === S.Forest && g.tile[i] === Tile.Solid) {
        if ((x + y) % 4 === 0) g.deco(slot.prop(biome, "tall"), jx, jy + 0.6, 2, { scale: rng.range(1.1, 1.6), sway: true });
        continue;
      }
      if (g.tile[i] === Tile.Water && s === S.Water && !d.urban) {
        if (nextTo(g, Math.floor(jx), Math.floor(jy), Tile.Empty) && rng.chance(0.35)) g.deco(slot.prop(biome, "water"), jx, jy, 1, { sway: true });
        continue;
      }
      if (d.urban || g.tile[i] !== Tile.Empty || g.keep[i] || g.block[i] || (s !== S.Ground && s !== S.Field)) continue;
      const n = valueNoise(x, y, 14, seed);
      if (n > 0.62 && rng.chance(0.5)) g.deco(slot.prop(biome, "bush"), jx, jy, 1, { sway: true, scale: rng.range(0.8, 1.2) });
      else if (n < 0.3 && rng.chance(0.25)) g.deco(slot.prop(biome, "small"), jx, jy, 1, { sway: true, scale: rng.range(0.7, 1) });
      else if (nextToSurf(g, Math.floor(jx), Math.floor(jy), S.Cliff) && rng.chance(0.4)) g.deco(slot.prop(biome, "rock"), jx, jy, 1, { scale: rng.range(0.7, 1.1) });
    }
}

function nextTo(g: OpenGen, x: number, y: number, t: number): boolean {
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) if (g.inside(x + dx, y + dy) && g.tile[(y + dy) * g.N + x + dx] === t) return true;
  return false;
}

function nextToSurf(g: OpenGen, x: number, y: number, s: number): boolean {
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) if (g.inside(x + dx, y + dy) && g.surf[(y + dy) * g.N + x + dx] === s) return true;
  return false;
}
