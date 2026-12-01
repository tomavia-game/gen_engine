/**
 * Waypoints that give the paths of a natural district somewhere to go besides
 * its named places: a lakeshore, a high lookout, and in big districts an open
 * spot far from the rest. The path network joins them, so the wilds are crossed by trails that
 * reach water, high ground (and the ore near it) and the far corners.
 */
import { Tile } from "@gen/spec";
import { S, dist, type District, type OpenGen } from "./gen";
import { waterDist } from "./pois";

export function scenicPoints(g: OpenGen, d: District, bdist: Int16Array, have: { x: number; y: number }[]): { x: number; y: number }[] {
  const { N } = g;
  const rng = g.rng.fork("scenic", d.id);
  const wd = waterDist(g);
  const out: { x: number; y: number }[] = [];
  const area = d.cells * g.cell * g.cell;
  const kinds: ("shore" | "high" | "far")[] = ["shore", "high"];
  if (area > 14000) kinds.push("far");
  for (const kind of kinds) {
    let best: { x: number; y: number } | undefined, bs = -Infinity;
    for (let y = d.y0 + 4; y < d.y1 - 4; y += 4)
      for (let x = d.x0 + 4; x < d.x1 - 4; x += 4) {
        const i = y * N + x;
        if (g.owner[i] !== d.idx || g.tile[i] !== Tile.Empty || g.corridor[i] || bdist[i]! < 8) continue;
        if (g.surf[i] !== S.Ground && g.surf[i] !== S.Forest) continue;
        let near = Infinity;
        for (const p of have) near = Math.min(near, dist(x, y, p.x, p.y));
        for (const p of out) near = Math.min(near, dist(x, y, p.x, p.y));
        if (near < 26) continue;
        let s = rng.range(0, 4);
        if (kind === "shore") { if (wd[i]! < 2 || wd[i]! > 5) continue; s += 20 - wd[i]!; }
        else if (kind === "high") s += g.elev[i]! * 2;
        else s += Math.min(near, 70) * 0.5;
        if (s > bs) { bs = s; best = { x: x + 0.5, y: y + 0.5 }; }
      }
    if (best) out.push(best);
  }
  return out;
}
