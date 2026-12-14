/**
 * Seals: a district behind a gate is closed along its whole border by water, a
 * cliff or a wall, with exactly one crossing per connected neighbour. The
 * crossing matches the gate: a door object (key, flag, quest, boss, rep), a
 * lifting bridge over water (a door covering the bridge), a wall of seal blocks
 * three thick (tool gates) or a water channel (vehicle gates). A crossing to a
 * neighbour with no gate is an open gap.
 */
import { Tile } from "@gen/spec";
import { valueNoise } from "./noise";
import { S, dist, type Crossing, type District, type Gate, type OpenGen } from "./gen";
import { barrierKind } from "./styles";

/** Width of the corridor through a barrier for a road of this pair of districts. */
export function crossingWidth(g: OpenGen, a: District, b: District): number {
  if (!g.hasVehicles) return 3;
  return a.urban || b.urban ? 6 : 4;
}

/** Block index of the seal block for a tool gate: the spec's, or a default one W1 adds. */
export function sealBlock(g: OpenGen, gate: Gate): number {
  const blocks = g.spec.blocks ?? [];
  const own = blocks.find((b) => b.kind === "seal" && b.tool === gate.ref && b.tier === gate.n)
    ?? blocks.find((b) => b.kind === "seal" && b.tool === gate.ref && b.tier >= gate.n);
  const id = own?.id ?? `seal_${gate.ref}_${gate.n}`;
  let i = g.blockIds.indexOf(id);
  if (i < 0) { g.blockIds.push(id); i = g.blockIds.length - 1; }
  return i;
}

interface Pair { d: District; q: District; gate?: Gate }

export function sealDistricts(g: OpenGen, bdist: Int16Array): void {
  const { N, cols, cell } = g;
  const rng = g.rng.fork("seals");
  const canSwim = g.spec.player.abilities.includes("swim") || g.spec.items.some((i) => i.kind === "ability" && i.ref === "swim");
  const pairs: Pair[] = [];
  for (const d of g.districts) {
    if (!d.locked) continue;
    for (const q of g.districts) {
      if (q.idx === d.idx) continue;
      const into = q.region.connections.find((c) => c.to === d.id);
      const out = d.region.connections.find((c) => c.to === q.id);
      if (!into && !out) continue;
      // A pair of locked districts gets one crossing, sealed on the gated side.
      if (q.locked && pairs.some((p) => p.d.idx === q.idx && p.q.idx === d.idx)) continue;
      const gate = into?.gate ?? out?.gate;
      pairs.push({ d, q, gate: gate ? { kind: gate.kind, ref: gate.ref, n: gate.n } : undefined });
    }
  }

  const kinds = new Map<number, ReturnType<typeof barrierKind>>();
  for (const d of g.districts) if (d.locked) kinds.set(d.idx, barrierKind(d, canSwim, pairs.filter((p) => p.d.idx === d.idx && p.gate).map((p) => p.gate!.kind)));

  // Corridors first, so the barriers leave them open.
  for (const p of pairs) {
    const e = chooseEdge(g, p.d, p.q, rng.fork("edge", p.d.id, p.q.id), bdist);
    if (!e) continue;
    const w = crossingWidth(g, p.d, p.q);
    const kind: Crossing["kind"] = !p.gate ? "open" : p.gate.kind === "tool" ? "seal" : p.gate.kind === "vehicle" ? "channel" : kinds.get(p.d.idx) === "river" ? "bridge" : "door";
    const c: Crossing = { d: p.d.idx, q: p.q.idx, gate: p.gate, kind, outer: { x: 0, y: 0 }, inner: { x: 0, y: 0 }, nx: e.nx, ny: e.ny, mx: e.mx, my: e.my, width: w, cells: [] };
    const at = (v: number, u: number) => corridorTile(c, v, u);
    const u0 = -Math.floor(w / 2), u1 = u0 + w;
    for (let v = -7; v <= 7; v++)
      for (let u = u0; u < u1; u++) {
        const [x, y] = at(v, u);
        if (!g.inner(x, y)) continue;
        // The corridor stays on the two districts it joins, and beyond the barrier band it
        // never runs along another stretch of a sealed border (that would open it).
        const own = g.owner[y * N + x];
        if (own !== p.d.idx && own !== p.q.idx) continue;
        if (own === p.d.idx && v >= 3 && bdist[y * N + x]! < 3) continue;
        if (own === p.q.idx && p.q.locked && v <= -4 && bdist[y * N + x]! < 3) continue;
        const i = y * N + x;
        g.corridor[i] = 1;
        g.keep[i] = 1;
        const band = v >= 0 && v < 3;
        if (kind === "bridge" && band) { g.setGround(i, S.Bridge); g.elev[i] = 1; continue; }
        g.setGround(i, g.hasVehicles ? S.Road : S.Path);
      }
    const mid = (v: number) => { const [x0, y0] = at(v, u0), [x1, y1] = at(v, u1 - 1); return { x: (x0 + x1) / 2 + 0.5, y: (y0 + y1) / 2 + 0.5 }; };
    c.outer = mid(p.q.locked ? -6 : -4);
    c.inner = mid(5);
    // The gate itself.
    if (kind === "seal") {
      const bi = sealBlock(g, p.gate!);
      for (let v = 0; v < 3; v++) for (let u = u0; u < u1; u++) {
        const [x, y] = at(v, u);
        const i = y * N + x;
        g.tile[i] = Tile.Solid;
        g.surf[i] = S.Barrier;
        g.block[i] = bi;
        c.cells.push(i);
      }
    } else if (kind === "channel") {
      for (let v = 0; v < 3; v++) for (let u = u0; u < u1; u++) {
        const [x, y] = at(v, u);
        const i = y * N + x;
        g.tile[i] = Tile.Water;
        g.surf[i] = S.Water;
        g.elev[i] = 0;
        c.cells.push(i);
      }
    } else if (kind === "door" || kind === "bridge") {
      const rows = kind === "bridge" ? [0, 1, 2] : [1];
      for (const v of rows) for (let u = u0; u < u1; u++) { const [x, y] = at(v, u); c.cells.push(y * N + x); }
      const xs = c.cells.map((i) => i % N), ys = c.cells.map((i) => Math.floor(i / N));
      const x0 = Math.min(...xs), y0 = Math.min(...ys), x1 = Math.max(...xs), y1 = Math.max(...ys);
      const dw = x1 - x0 + 1, dh = y1 - y0 + 1;
      const s = g.b.object("door", x0 + dw / 2, y0 + dh / 2, { w: dw, h: dh, gate: { ...p.gate! } });
      c.door = s.uid;
    }
    for (const i of c.cells) g.gate[i] = 1;
    g.crossings.push(c);
  }

  // Barriers along each locked district's whole border.
  const seed = rng.int(1, 1 << 30);
  for (const d of g.districts) {
    if (!d.locked) continue;
    const kind = kinds.get(d.idx)!;
    const near = g.crossings.filter((c) => c.d === d.idx || c.q === d.idx);
    for (let y = Math.max(0, d.y0 - cell); y < Math.min(N, d.y1 + cell); y++)
      for (let x = Math.max(0, d.x0 - cell); x < Math.min(N, d.x1 + cell); x++) {
        if (!g.inner(x, y)) continue;
        const i = y * N + x;
        if (g.owner[i] !== d.idx || g.corridor[i]) continue;
        let t = kind === "wall" ? 2 : 3 + Math.floor(valueNoise(x, y, 12, seed) * 2.99);
        for (const c of near) if (dist(x, y, c.mx, c.my) < c.width + 8) t = 3;
        if (bdist[i]! >= t) continue;
        // Barrier surface on every kind, so no road, ramp or bridge ever cuts through it.
        if (kind === "river") { g.tile[i] = Tile.Water; g.surf[i] = S.Barrier; g.elev[i] = 0; }
        else g.setSolid(i, S.Barrier);
        g.keep[i] = 0;
      }
  }
  void cols;
}

/** Tile at depth v (positive inside the sealed district) and offset u along the border of a crossing. */
export function corridorTile(c: Pick<Crossing, "nx" | "ny" | "mx" | "my">, v: number, u: number): [number, number] {
  if (c.nx !== 0) return [c.nx > 0 ? c.mx + v : c.mx - 1 - v, c.my + u];
  return [c.mx + u, c.ny > 0 ? c.my + v : c.my - 1 - v];
}

/** The straightest stretch of shared border between d and q, near the line between their centres (islands.ts uses it too). */
export function chooseEdge(g: OpenGen, d: District, q: District, rng: ReturnType<OpenGen["rng"]["fork"]>, bdist: Int16Array): { nx: number; ny: number; mx: number; my: number } | undefined {
  const { cols, cell, N } = g;
  const own = (x: number, y: number) => (x < 0 || y < 0 || x >= cols || y >= cols ? -1 : g.cellOwner[y * cols + x]!);
  let best: { nx: number; ny: number; mx: number; my: number } | undefined, bs = -Infinity;
  for (let cy = 0; cy < cols; cy++)
    for (let cx = 0; cx < cols; cx++) {
      if (own(cx, cy) !== d.idx) continue;
      for (const [ax, ay] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        const qx = cx + ax, qy = cy + ay;
        if (own(qx, qy) !== q.idx) continue;
        const nx = -ax, ny = -ay;
        let mx: number, my: number, straight = 0;
        if (nx !== 0) {
          mx = Math.max(cx, qx) * cell; my = cy * cell + cell / 2;
          for (const s of [-1, 1]) { if (own(cx, cy + s) === d.idx) straight++; if (own(qx, cy + s) === q.idx) straight++; }
        } else {
          mx = cx * cell + cell / 2; my = Math.max(cy, qy) * cell;
          for (const s of [-1, 1]) { if (own(cx + s, cy) === d.idx) straight++; if (own(cx + s, qy) === q.idx) straight++; }
        }
        if (mx < 16 || my < 16 || mx > N - 16 || my > N - 16) continue;
        // Depth on both sides: the corridor runs a cell deep into each district, so the
        // sealed district is not a thin tongue there that the corridor would pierce.
        const deep = (own(cx + nx, cy + ny) === d.idx ? 1 : 0) + (own(qx - nx, qy - ny) === q.idx ? 1 : 0);
        straight += deep * 3;
        // Well inside both districts a few tiles from the border, never in a thin tongue of land.
        for (const v of [9, -9]) {
          for (const u of [-3, 0, 3]) {
            const [tx, ty] = corridorTile({ nx, ny, mx, my }, v, u);
            const ti = ty * N + tx;
            if (!g.inner(tx, ty) || g.owner[ti] !== (v > 0 ? d.idx : q.idx) || bdist[ti]! < 6) straight -= 40;
          }
        }
        // Close to the line between the two centres.
        const vx = d.cx - q.cx, vy = d.cy - q.cy, l2 = vx * vx + vy * vy || 1;
        const t = Math.max(0, Math.min(1, ((mx - q.cx) * vx + (my - q.cy) * vy) / l2));
        const off = dist(mx, my, q.cx + vx * t, q.cy + vy * t);
        const s = straight * 12 - off / 4 + rng.range(0, 2);
        if (s > bs) { bs = s; best = { nx, ny, mx, my }; }
      }
    }
  return best;
}
