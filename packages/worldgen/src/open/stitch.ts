/**
 * Stitching the road network into one graph.
 *
 * `extendDangling`: a street that stops at a district border continues straight
 * until it meets the neighbouring district's street (up to 14 tiles), so city
 * grids join across borders instead of ending back to back.
 *
 * `repairGraph`: any road piece still apart from the main network is joined to
 * it by a fresh route between their nearest points. Routes never cross a seal
 * except through its crossing.
 */
import { Tile } from "@gen/spec";
import { S, dist, type OpenGen, type Seg } from "./gen";
import { buildGraph, components } from "./graph";
import { carveSeg, connect, roadOf } from "./roads";

function near(s: Seg, x: number, y: number): { d: number; x: number; y: number } {
  const vx = s.bx - s.ax, vy = s.by - s.ay, l2 = vx * vx + vy * vy;
  const t = l2 > 0 ? Math.max(0, Math.min(1, ((x - s.ax) * vx + (y - s.ay) * vy) / l2)) : 0;
  const qx = s.ax + vx * t, qy = s.ay + vy * t;
  return { d: dist(x, y, qx, qy), x: qx, y: qy };
}

export function extendDangling(g: OpenGen): void {
  const { N } = g;
  const base = g.segs.filter((s) => s.kind === "street" || s.kind === "avenue" || s.kind === "path");
  for (const s of base) {
    const len = dist(s.ax, s.ay, s.bx, s.by);
    if (len < 1) continue;
    for (const end of [0, 1]) {
      const px = end ? s.bx : s.ax, py = end ? s.by : s.ay;
      const dx = (end ? s.bx - s.ax : s.ax - s.bx) / len, dy = (end ? s.by - s.ay : s.ay - s.by) / len;
      if (g.segs.some((o) => o !== s && near(o, px, py).d < 1.0)) continue;
      for (let k = 1; k <= 14; k++) {
        const qx = px + dx * k, qy = py + dy * k;
        const tx = Math.floor(qx), ty = Math.floor(qy);
        if (!g.inner(tx, ty)) break;
        const i = ty * N + tx;
        const su = g.surf[i]!;
        if (su === S.Barrier || su === S.Border || su === S.Building || su === S.Cliff || g.gate[i] || g.tile[i] === Tile.Water) break;
        let hit: { d: number; x: number; y: number } | undefined;
        for (const o of g.segs) {
          if (o === s) continue;
          const h = near(o, qx, qy);
          if (h.d < Math.max(1, o.w / 2) && (!hit || h.d < hit.d)) hit = h;
        }
        if (hit) {
          carveSeg(g, { ax: px, ay: py, bx: hit.x, by: hit.y, kind: s.kind, w: s.w });
          break;
        }
      }
    }
  }
}

export function repairGraph(g: OpenGen, force: { x: number; y: number }[]): void {
  for (let round = 0; round < 6; round++) {
    const gr = buildGraph(g.segs, force);
    const comps = components(gr);
    if (comps.length <= 1) return;
    const main = comps[0]!;
    let fixed = false;
    for (const comp of comps.slice(1)) {
      // The nearest pair in one district if there is one (a route need not leave it), else any.
      let best: [number, number] | undefined, bd = Infinity, same = false;
      const own = (n: { x: number; y: number }) => g.owner[Math.floor(n.y) * g.N + Math.floor(n.x)]!;
      for (const a of comp) for (const b of main) {
        const na = gr.nodes[a]!, nb = gr.nodes[b]!;
        const d = dist(na.x, na.y, nb.x, nb.y);
        const s = own(na) === own(nb);
        if ((s && !same) || ((s === same) && d < bd)) { bd = d; best = [a, b]; same = s; }
      }
      if (!best) continue;
      const A = gr.nodes[best[0]]!, B = gr.nodes[best[1]]!;
      const r = g.hasVehicles ? roadOf(g, "street") : roadOf(g, "path");
      // Close pieces in one district get a straight link; others a route (seals still hold:
      // barriers block routes, only crossings let them through).
      if (bd <= 6 && same) { carveSeg(g, { ax: A.x, ay: A.y, bx: B.x, by: B.y, kind: r.kind, w: r.w }); fixed = true; }
      else if (connect(g, A.x, A.y, B.x, B.y, { allowed: new Set(g.districts.map((d) => d.idx)), ground: 3 }, r.kind, r.w, false, true)) fixed = true;
    }
    if (!fixed) return;
  }
}
