/**
 * District layout: where each district sits and which 8 x 8 tile cells it owns.
 *
 * Seeds are placed by a seeded force-directed layout (connected districts
 * attract, all repel, the start district is pulled toward the centre, sealed and
 * coastal districts toward the map edge). Cells go to districts by a power
 * diagram whose weights are adjusted until every district's share is close to
 * its size target; then each district is made contiguous. A layout where some
 * connection joins districts that do not touch is retried with the next seed
 * fork, keeping the best attempt.
 */
import { BORDER, type District, type OpenGen } from "./gen";

export interface Conn {
  a: number;
  b: number;
}

/** District pairs joined by a connection in either direction (deduplicated). */
export function districtConns(g: OpenGen): Conn[] {
  const out: Conn[] = [];
  for (const d of g.districts)
    for (const c of d.region.connections) {
      const o = g.byId.get(c.to);
      if (!o || o.idx === d.idx) continue;
      const a = Math.min(d.idx, o.idx), b = Math.max(d.idx, o.idx);
      if (!out.some((x) => x.a === a && x.b === b)) out.push({ a, b });
    }
  return out;
}

/** Districts that need the map edge: sealed ones (a shorter seal) and coastal ones. */
function wantsEdge(d: District): boolean {
  const s = d.region.district;
  return d.locked || s?.water === "coast" || d.style === "harbor" || d.style === "shore";
}

export function layoutDistricts(g: OpenGen): void {
  const n = g.districts.length;
  const conns = districtConns(g);
  const cols = g.cols;
  const total = g.districts.reduce((s, d) => s + d.weight, 0);
  const target = g.districts.map((d) => d.weight / total);
  const radius = target.map((t) => 0.56 * Math.sqrt(t));
  const startIdx = g.start.idx;

  let best: { owner: Int16Array; pos: { x: number; y: number }[]; bad: number; err: number } | undefined;
  for (let attempt = 0; attempt < 8; attempt++) {
    const rng = g.rng.fork("districts", attempt);
    const pos = g.districts.map(() => ({ x: rng.range(0.3, 0.7), y: rng.range(0.3, 0.7) }));
    pos[startIdx] = { x: 0.5 + rng.range(-0.04, 0.04), y: 0.5 + rng.range(-0.04, 0.04) };
    for (let it = 0; it < 200; it++) {
      const step = 0.5 * (1 - it / 200) + 0.05;
      const dx = new Float64Array(n), dy = new Float64Array(n);
      for (let i = 0; i < n; i++)
        for (let j = i + 1; j < n; j++) {
          let ex = pos[j]!.x - pos[i]!.x, ey = pos[j]!.y - pos[i]!.y;
          let d = Math.sqrt(ex * ex + ey * ey);
          if (d < 1e-6) { ex = rng.range(-1, 1); ey = rng.range(-1, 1); d = Math.sqrt(ex * ex + ey * ey) + 1e-6; }
          const ux = ex / d, uy = ey / d;
          const want = radius[i]! + radius[j]!;
          let f = 0;
          if (d < want * 1.15) f -= (want * 1.15 - d) * 0.5;
          if (conns.some((c) => (c.a === i && c.b === j) || (c.a === j && c.b === i)) && d > want) f += (d - want) * 0.35;
          dx[i] += ux * f; dy[i] += uy * f;
          dx[j] -= ux * f; dy[j] -= uy * f;
        }
      for (let i = 0; i < n; i++) {
        const p = pos[i]!;
        if (i === startIdx) { dx[i] += (0.5 - p.x) * 0.2; dy[i] += (0.5 - p.y) * 0.2; }
        if (wantsEdge(g.districts[i]!)) {
          // Toward the nearest map edge.
          const ds = [p.y, 1 - p.x, 1 - p.y, p.x];
          const k = ds.indexOf(Math.min(...ds));
          if (k === 0) dy[i] -= 0.04; else if (k === 1) dx[i] += 0.04; else if (k === 2) dy[i] += 0.04; else dx[i] -= 0.04;
        }
        p.x = Math.max(0.08, Math.min(0.92, p.x + dx[i]! * step));
        p.y = Math.max(0.08, Math.min(0.92, p.y + dy[i]! * step));
      }
    }

    // Power diagram with weights tuned toward the size targets.
    const wt = new Float64Array(n);
    const owner = new Int16Array(cols * cols);
    const assign = () => {
      const count = new Float64Array(n);
      for (let cy = 0; cy < cols; cy++)
        for (let cx = 0; cx < cols; cx++) {
          const x = (cx + 0.5) / cols, y = (cy + 0.5) / cols;
          let bi = 0, bs = Infinity;
          for (let i = 0; i < n; i++) {
            const ex = x - pos[i]!.x, ey = y - pos[i]!.y;
            const s = ex * ex + ey * ey - wt[i]!;
            if (s < bs) { bs = s; bi = i; }
          }
          owner[cy * cols + cx] = bi;
          count[bi]++;
        }
      return count;
    };
    for (let round = 0; round < 8; round++) {
      const count = assign();
      let ok = true;
      for (let i = 0; i < n; i++) {
        const share = count[i]! / (cols * cols);
        if (Math.abs(share - target[i]!) > target[i]! * 0.1) ok = false;
        wt[i] += (target[i]! - share) * 0.45;
      }
      if (ok) break;
    }
    assign();
    makeContiguous(owner, cols, n);
    const count = new Float64Array(n);
    for (let i = 0; i < owner.length; i++) count[owner[i]!]++;
    let err = 0;
    let bad = 0;
    for (let i = 0; i < n; i++) {
      err += Math.abs(count[i]! / (cols * cols) - target[i]!);
      if (count[i]! < 9) bad += 10;
    }
    // Connected districts share a real stretch of border (a crossing needs room), not a corner.
    for (const c of conns) { const n = sharedEdges(owner, cols, c.a, c.b); if (n === 0) bad += 2; else if (n < 3) bad++; }
    if (!best || bad < best.bad || (bad === best.bad && err < best.err)) best = { owner: owner.slice(), pos: pos.map((p) => ({ ...p })), bad, err };
    if (bad === 0) break;
  }
  g.cellOwner = best!.owner;
  finishDistricts(g, best!.pos);
}

/** Every district one connected set of cells: orphan pieces join the neighbour they share most edges with. */
function makeContiguous(owner: Int16Array, cols: number, n: number): void {
  for (let pass = 0; pass < 6; pass++) {
    let changed = false;
    for (let d = 0; d < n; d++) {
      const comps: number[][] = [];
      const seen = new Uint8Array(cols * cols);
      for (let i = 0; i < owner.length; i++) {
        if (owner[i] !== d || seen[i]) continue;
        const comp: number[] = [];
        const q = [i];
        seen[i] = 1;
        while (q.length) {
          const c = q.pop()!;
          comp.push(c);
          const x = c % cols, y = (c - x) / cols;
          for (const [ax, ay] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
            const nx = x + ax, ny = y + ay;
            if (nx < 0 || ny < 0 || nx >= cols || ny >= cols) continue;
            const j = ny * cols + nx;
            if (owner[j] === d && !seen[j]) { seen[j] = 1; q.push(j); }
          }
        }
        comps.push(comp);
      }
      if (comps.length <= 1) continue;
      comps.sort((a, z) => z.length - a.length);
      for (const comp of comps.slice(1)) {
        const votes = new Map<number, number>();
        for (const c of comp) {
          const x = c % cols, y = (c - x) / cols;
          for (const [ax, ay] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
            const nx = x + ax, ny = y + ay;
            if (nx < 0 || ny < 0 || nx >= cols || ny >= cols) continue;
            const o = owner[ny * cols + nx]!;
            if (o !== d) votes.set(o, (votes.get(o) ?? 0) + 1);
          }
        }
        let bo = -1, bv = -1;
        for (const [o, v] of [...votes].sort((a, z) => a[0] - z[0])) if (v > bv) { bv = v; bo = o; }
        if (bo >= 0) { for (const c of comp) owner[c] = bo; changed = true; }
      }
    }
    if (!changed) break;
  }
}

/** Number of cell edges districts a and b share. */
export function sharedEdges(owner: Int16Array, cols: number, a: number, b: number): number {
  let n = 0;
  for (let y = 0; y < cols; y++)
    for (let x = 0; x < cols; x++) {
      const o = owner[y * cols + x];
      if (o !== a && o !== b) continue;
      const other = o === a ? b : a;
      if (x + 1 < cols && owner[y * cols + x + 1] === other) n++;
      if (y + 1 < cols && owner[(y + 1) * cols + x] === other) n++;
    }
  return n;
}

export function touches(owner: Int16Array, cols: number, a: number, b: number): boolean {
  for (let y = 0; y < cols; y++)
    for (let x = 0; x < cols; x++) {
      const o = owner[y * cols + x];
      if (o !== a) continue;
      if ((x + 1 < cols && owner[y * cols + x + 1] === b) || (x > 0 && owner[y * cols + x - 1] === b) || (y + 1 < cols && owner[(y + 1) * cols + x] === b) || (y > 0 && owner[(y - 1) * cols + x] === b)) return true;
    }
  return false;
}

/** Tile owner map, centres (the most inland cell), bounding boxes and map edges touched. */
function finishDistricts(g: OpenGen, pos: { x: number; y: number }[]): void {
  const { cols, cell, N } = g;
  for (let y = 0; y < N; y++) {
    const cy = Math.min(cols - 1, Math.floor(y / cell));
    for (let x = 0; x < N; x++) g.owner[y * N + x] = g.cellOwner[cy * cols + Math.min(cols - 1, Math.floor(x / cell))]!;
  }
  // Distance (in cells) from each cell to the nearest cell of another district or the map edge.
  const depth = new Int16Array(cols * cols).fill(-1);
  const q: number[] = [];
  for (let cy = 0; cy < cols; cy++)
    for (let cx = 0; cx < cols; cx++) {
      const i = cy * cols + cx;
      const o = g.cellOwner[i];
      const edge = cx === 0 || cy === 0 || cx === cols - 1 || cy === cols - 1 ||
        g.cellOwner[i - 1] !== o || g.cellOwner[i + 1] !== o || g.cellOwner[i - cols] !== o || g.cellOwner[i + cols] !== o;
      if (edge) { depth[i] = 0; q.push(i); }
    }
  for (let h = 0; h < q.length; h++) {
    const i = q[h]!;
    const x = i % cols, y = (i - x) / cols;
    for (const [ax, ay] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const nx = x + ax, ny = y + ay;
      if (nx < 0 || ny < 0 || nx >= cols || ny >= cols) continue;
      const j = ny * cols + nx;
      if (depth[j]! < 0) { depth[j] = depth[i]! + 1; q.push(j); }
    }
  }
  for (const d of g.districts) {
    let bx = 0, by = 0, bs = -Infinity;
    let x0 = cols, y0 = cols, x1 = 0, y1 = 0, cells = 0;
    const edgeCount = [0, 0, 0, 0];
    const p = pos[d.idx]!;
    for (let cy = 0; cy < cols; cy++)
      for (let cx = 0; cx < cols; cx++) {
        if (g.cellOwner[cy * cols + cx] !== d.idx) continue;
        cells++;
        x0 = Math.min(x0, cx); y0 = Math.min(y0, cy); x1 = Math.max(x1, cx); y1 = Math.max(y1, cy);
        if (cy === 0) edgeCount[0]++;
        if (cx === cols - 1) edgeCount[1]++;
        if (cy === cols - 1) edgeCount[2]++;
        if (cx === 0) edgeCount[3]++;
        const ex = (cx + 0.5) / cols - p.x, ey = (cy + 0.5) / cols - p.y;
        const s = depth[cy * cols + cx]! * 4 - Math.sqrt(ex * ex + ey * ey) * cols;
        if (s > bs) { bs = s; bx = cx; by = cy; }
      }
    d.cells = cells;
    d.cx = bx * cell + cell / 2;
    d.cy = by * cell + cell / 2;
    d.x0 = Math.max(BORDER, x0 * cell);
    d.y0 = Math.max(BORDER, y0 * cell);
    d.x1 = Math.min(N - BORDER, (x1 + 1) * cell);
    d.y1 = Math.min(N - BORDER, (y1 + 1) * cell);
    d.edges = [0, 1, 2, 3].filter((k) => edgeCount[k]! >= 2);
  }
}

/** Districts behind a gate: not reachable from the start through ungated connections. */
export function markLocked(g: OpenGen): void {
  const open = new Set<number>([g.start.idx]);
  const q = [g.start.idx];
  while (q.length) {
    const d = g.districts[q.shift()!]!;
    for (const o of g.districts) {
      if (open.has(o.idx)) continue;
      // Entering o from d is gated only by d's own connection to o; a gate written on
      // o's connection back to d guards d, not o.
      const c = d.region.connections.find((x) => x.to === o.id);
      const back = o.region.connections.find((x) => x.to === d.id);
      if (!c && !back) continue;
      if (c?.gate) continue;
      open.add(o.idx);
      q.push(o.idx);
    }
  }
  for (const d of g.districts) d.locked = !open.has(d.idx);
}
