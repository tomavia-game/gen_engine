/**
 * Turn a tile mask into boundary loops so terrain can be drawn as merged,
 * rounded shapes instead of a grid of squares.
 *
 * Loops are in tile units. Outer boundaries wind clockwise on screen (y down)
 * and have positive signed area; holes wind the other way.
 */

export interface Pt {
  x: number;
  y: number;
}

export interface Shape {
  outer: Pt[];
  holes: Pt[][];
}

const key = (x: number, y: number, w: number) => y * (w + 1) + x;

/** Trace the boundary of every connected region where `inside(x, y)` holds. */
export function traceLoops(w: number, h: number, inside: (x: number, y: number) => boolean): Pt[][] {
  // Directed edges, clockwise around each inside cell, only where the neighbour is outside.
  const out = new Map<number, number[]>(); // start vertex -> list of [ex, ey] packed as edge index
  const edges: number[] = []; // x0, y0, x1, y1 per edge
  const at = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && inside(x, y);
  const add = (x0: number, y0: number, x1: number, y1: number) => {
    const i = edges.length / 4;
    edges.push(x0, y0, x1, y1);
    const k = key(x0, y0, w);
    const list = out.get(k);
    if (list) list.push(i);
    else out.set(k, [i]);
  };
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      if (!at(x, y)) continue;
      if (!at(x, y - 1)) add(x, y, x + 1, y);
      if (!at(x + 1, y)) add(x + 1, y, x + 1, y + 1);
      if (!at(x, y + 1)) add(x + 1, y + 1, x, y + 1);
      if (!at(x - 1, y)) add(x, y + 1, x, y);
    }
  const used = new Uint8Array(edges.length / 4);
  const loops: Pt[][] = [];
  for (let start = 0; start < used.length; start++) {
    if (used[start]) continue;
    const loop: Pt[] = [];
    let e = start;
    for (let guard = 0; guard < used.length + 4; guard++) {
      used[e] = 1;
      const x0 = edges[e * 4]!, y0 = edges[e * 4 + 1]!, x1 = edges[e * 4 + 2]!, y1 = edges[e * 4 + 3]!;
      loop.push({ x: x0, y: y0 });
      const dx = x1 - x0, dy = y1 - y0;
      const cands = out.get(key(x1, y1, w));
      let next = -1;
      if (cands) {
        // Prefer the clockwise turn so diagonal neighbours stay separate loops.
        let best = -1;
        for (const c of cands) {
          if (used[c] && c !== start) continue;
          const ex = edges[c * 4 + 2]! - edges[c * 4]!, ey = edges[c * 4 + 3]! - edges[c * 4 + 1]!;
          const score = ex === -dy && ey === dx ? 3 : ex === dx && ey === dy ? 2 : 1;
          if (score > best) {
            best = score;
            next = c;
          }
        }
      }
      if (next === -1 || next === start) break;
      e = next;
    }
    loops.push(simplify(loop));
  }
  return loops;
}

/** Drop vertices that sit on a straight line between their neighbours. */
export function simplify(loop: Pt[]): Pt[] {
  const n = loop.length;
  if (n < 4) return loop;
  const outPts: Pt[] = [];
  for (let i = 0; i < n; i++) {
    const p = loop[(i - 1 + n) % n]!, c = loop[i]!, q = loop[(i + 1) % n]!;
    const cross = (c.x - p.x) * (q.y - c.y) - (c.y - p.y) * (q.x - c.x);
    if (cross !== 0) outPts.push(c);
  }
  return outPts;
}

export function signedArea(loop: Pt[]): number {
  let a = 0;
  for (let i = 0; i < loop.length; i++) {
    const p = loop[i]!, q = loop[(i + 1) % loop.length]!;
    a += p.x * q.y - q.x * p.y;
  }
  return a / 2;
}

export function pointInLoop(pt: Pt, loop: Pt[]): boolean {
  let inside = false;
  for (let i = 0, j = loop.length - 1; i < loop.length; j = i++) {
    const a = loop[i]!, b = loop[j]!;
    if (a.y > pt.y !== b.y > pt.y && pt.x < ((b.x - a.x) * (pt.y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
}

/** Group loops into outer shapes with their holes. */
export function toShapes(loops: Pt[][]): Shape[] {
  const outers = loops.filter((l) => signedArea(l) > 0).map((outer) => ({ outer, holes: [] as Pt[][], area: signedArea(outer) }));
  outers.sort((a, b) => a.area - b.area);
  for (const hole of loops.filter((l) => signedArea(l) < 0)) {
    // A point just inside the hole edge: the midpoint of its first edge, nudged.
    const p = hole[0]!, q = hole[1]!;
    const probe = { x: (p.x + q.x) / 2 + (q.y - p.y) * -0.01, y: (p.y + q.y) / 2 + (q.x - p.x) * 0.01 };
    const owner = outers.find((o) => pointInLoop(probe, o.outer)) ?? outers.find((o) => pointInLoop(p, o.outer));
    owner?.holes.push(hole);
  }
  return outers.map(({ outer, holes }) => ({ outer, holes }));
}

/**
 * Round every corner with a quadratic curve. `r` is the corner radius in
 * tiles; it is clamped to half of each adjacent edge so thin parts survive.
 * Convex corners shrink and concave corners fill in, which reads as eroded,
 * hand-painted ground rather than tile steps.
 */
export function roundLoop(loop: Pt[], r: number, steps = 4, keepTop = false): Pt[] {
  const n = loop.length;
  const res: Pt[] = [];
  for (let i = 0; i < n; i++) {
    const p = loop[(i - 1 + n) % n]!, v = loop[i]!, q = loop[(i + 1) % n]!;
    const lp = Math.hypot(p.x - v.x, p.y - v.y), lq = Math.hypot(q.x - v.x, q.y - v.y);
    let rr = Math.min(r, lp / 2, lq / 2);
    if (keepTop && (p.y === v.y || q.y === v.y)) rr = Math.min(rr, r * 0.6);
    if (rr <= 0.001) {
      res.push(v);
      continue;
    }
    const ax = v.x + ((p.x - v.x) / lp) * rr, ay = v.y + ((p.y - v.y) / lp) * rr;
    const bx = v.x + ((q.x - v.x) / lq) * rr, by = v.y + ((q.y - v.y) / lq) * rr;
    for (let s = 0; s <= steps; s++) {
      const t = s / steps, u = 1 - t;
      res.push({ x: u * u * ax + 2 * u * t * v.x + t * t * bx, y: u * u * ay + 2 * u * t * v.y + t * t * by });
    }
  }
  return res;
}

/** Flatten points to [x0, y0, x1, y1, ...] scaled by `k`. */
export const flat = (loop: Pt[], k: number, ox = 0, oy = 0): number[] => {
  const a = new Array<number>(loop.length * 2);
  for (let i = 0; i < loop.length; i++) {
    a[i * 2] = loop[i]!.x * k + ox;
    a[i * 2 + 1] = loop[i]!.y * k + oy;
  }
  return a;
};

/** Horizontal runs of cells where `pred` holds, per row: [x0, x1) pairs. */
export function rowRuns(w: number, h: number, pred: (x: number, y: number) => boolean): { y: number; x0: number; x1: number }[] {
  const runs: { y: number; x0: number; x1: number }[] = [];
  for (let y = 0; y < h; y++) {
    let x = 0;
    while (x < w) {
      if (!pred(x, y)) {
        x++;
        continue;
      }
      const x0 = x;
      while (x < w && pred(x, y)) x++;
      runs.push({ y, x0, x1: x });
    }
  }
  return runs;
}

/** Vertical runs per column: [y0, y1). */
export function colRuns(w: number, h: number, pred: (x: number, y: number) => boolean): { x: number; y0: number; y1: number }[] {
  const runs: { x: number; y0: number; y1: number }[] = [];
  for (let x = 0; x < w; x++) {
    let y = 0;
    while (y < h) {
      if (!pred(x, y)) {
        y++;
        continue;
      }
      const y0 = y;
      while (y < h && pred(x, y)) y++;
      runs.push({ x, y0, y1: y });
    }
  }
  return runs;
}

/** Merge row runs into rectangles (greedy vertical merge of identical runs). */
export function mergeRects(w: number, h: number, pred: (x: number, y: number) => boolean): { x: number; y: number; w: number; h: number }[] {
  const rects: { x: number; y: number; w: number; h: number }[] = [];
  const open = new Map<string, { x: number; y: number; w: number; h: number }>();
  for (let y = 0; y <= h; y++) {
    const seen = new Set<string>();
    if (y < h) {
      let x = 0;
      while (x < w) {
        if (!pred(x, y)) {
          x++;
          continue;
        }
        const x0 = x;
        while (x < w && pred(x, y)) x++;
        const k = `${x0}:${x}`;
        seen.add(k);
        const r = open.get(k);
        if (r) r.h++;
        else open.set(k, { x: x0, y, w: x - x0, h: 1 });
      }
    }
    for (const [k, r] of open) {
      if (!seen.has(k)) {
        rects.push(r);
        open.delete(k);
      }
    }
  }
  return rects;
}
