/**
 * Slicing generated sheets into sprites.
 *
 * Sprites are found as connected components of the alpha channel. Fragments
 * that belong to one object (a spark beside a bomb, a detached plume) are
 * merged into their nearest large neighbour, specks are dropped, and the
 * result is put into reading order by clustering rows. When the count does
 * not match, a fallback assigns components to grid cells. Problems are
 * reported rather than thrown so the caller can decide to regenerate.
 */
import { type Box, type Raster, crop } from "./raster";

export type SliceProblem =
  | { kind: "count"; expected: number; found: number }
  | { kind: "cutoff"; index: number; edge: "left" | "right" | "top" | "bottom" }
  | { kind: "touching"; index: number }
  | { kind: "background"; opaqueBorder: number; opaqueTotal: number }
  | { kind: "rows"; expected: number[]; found: number[] };

export interface SlicedSprite {
  box: Box;
  img: Raster;
  /** Opaque pixel count. */
  area: number;
}

export interface SliceResult {
  sprites: SlicedSprite[];
  problems: SliceProblem[];
}

export interface SliceOptions {
  /** Number of sprites expected. */
  count: number;
  cols: number;
  rows: number;
  /** Alpha above this is part of a sprite. */
  alpha?: number;
  /** Skip the cut-off check (strips and backdrops touch the edges on purpose). */
  allowEdges?: boolean;
  /** Pixels of padding kept around each sprite. */
  pad?: number;
}

interface Comp {
  id: number;
  area: number;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  sx: number;
  sy: number;
}

/** Connected components (8-connectivity) of pixels with alpha > t. */
export function components(img: Raster, t = 16): { labels: Int32Array; comps: Comp[] } {
  const { w, h, data } = img;
  const labels = new Int32Array(w * h);
  const parent: number[] = [0];
  const find = (a: number): number => {
    while (parent[a] !== a) {
      parent[a] = parent[parent[a]];
      a = parent[a];
    }
    return a;
  };
  const union = (a: number, b: number) => {
    const ra = find(a), rb = find(b);
    if (ra !== rb) parent[Math.max(ra, rb)] = Math.min(ra, rb);
  };
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (data[i * 4 + 3] <= t) continue;
      const nb: number[] = [];
      if (x > 0 && labels[i - 1]) nb.push(labels[i - 1]);
      if (y > 0) {
        if (labels[i - w]) nb.push(labels[i - w]);
        if (x > 0 && labels[i - w - 1]) nb.push(labels[i - w - 1]);
        if (x < w - 1 && labels[i - w + 1]) nb.push(labels[i - w + 1]);
      }
      if (!nb.length) {
        const id = parent.length;
        parent.push(id);
        labels[i] = id;
      } else {
        let m = nb[0];
        for (const n of nb) if (n < m) m = n;
        labels[i] = m;
        for (const n of nb) union(m, n);
      }
    }
  }
  const map = new Map<number, Comp>();
  for (let i = 0; i < labels.length; i++) {
    if (!labels[i]) continue;
    const r = find(labels[i]);
    labels[i] = r;
    const x = i % w, y = (i - x) / w;
    let c = map.get(r);
    if (!c) map.set(r, (c = { id: r, area: 0, x0: x, y0: y, x1: x, y1: y, sx: 0, sy: 0 }));
    c.area++;
    c.sx += x;
    c.sy += y;
    if (x < c.x0) c.x0 = x;
    if (x > c.x1) c.x1 = x;
    if (y < c.y0) c.y0 = y;
    if (y > c.y1) c.y1 = y;
  }
  return { labels, comps: [...map.values()] };
}

/** Labels of the alpha mask dilated by a square of radius r (separable max filter). */
function dilate(img: Raster, t: number, r: number): Int32Array {
  const { w, h, data } = img;
  const m = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) m[i] = data[i * 4 + 3] > t ? 1 : 0;
  const tmp = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    let last = -1e9;
    for (let x = 0; x < w; x++) { if (m[y * w + x]) last = x; if (x - last <= r) tmp[y * w + x] = 1; }
    last = 1e9;
    for (let x = w - 1; x >= 0; x--) { if (m[y * w + x]) last = x; if (last - x <= r) tmp[y * w + x] = 1; }
  }
  const out = new Uint8Array(w * h);
  for (let x = 0; x < w; x++) {
    let last = -1e9;
    for (let y = 0; y < h; y++) { if (tmp[y * w + x]) last = y; if (y - last <= r) out[y * w + x] = 1; }
    last = 1e9;
    for (let y = h - 1; y >= 0; y--) { if (tmp[y * w + x]) last = y; if (last - y <= r) out[y * w + x] = 1; }
  }
  const r2: Raster = { w, h, data: new Uint8Array(w * h * 4) };
  for (let i = 0; i < w * h; i++) r2.data[i * 4 + 3] = out[i] ? 255 : 0;
  return components(r2, 0).labels;
}

interface Group {
  ids: number[];
  area: number;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

const gap = (a: Group, b: Group) => Math.max(0, Math.max(a.x0, b.x0) - Math.min(a.x1, b.x1), Math.max(a.y0, b.y0) - Math.min(a.y1, b.y1));
const join = (a: Group, b: Group): Group => ({ ids: [...a.ids, ...b.ids], area: a.area + b.area, x0: Math.min(a.x0, b.x0), y0: Math.min(a.y0, b.y0), x1: Math.max(a.x1, b.x1), y1: Math.max(a.y1, b.y1) });
const cx = (g: Group) => (g.x0 + g.x1) / 2;
const cy = (g: Group) => (g.y0 + g.y1) / 2;

/** Split values into k clusters by the k-1 largest gaps; returns the cluster index per value. */
function gapClusters(values: number[], k: number): number[] {
  const order = values.map((v, i) => [v, i] as const).sort((a, b) => a[0] - b[0]);
  const gaps = order.slice(1).map((o, j) => [o[0] - order[j][0], j + 1] as const).sort((a, b) => b[0] - a[0]);
  const cuts = new Set(gaps.slice(0, k - 1).map((g) => g[1]));
  const out = new Array<number>(values.length);
  let c = 0;
  order.forEach((o, j) => {
    if (cuts.has(j)) c++;
    out[o[1]] = c;
  });
  return out;
}

/** Order groups in reading order given an expected row count. */
function readingOrder(groups: Group[], rows: number): { ordered: Group[]; perRow: number[] } {
  const k = Math.min(rows, groups.length);
  const rowIdx = k > 1 ? gapClusters(groups.map(cy), k) : groups.map(() => 0);
  const byRow: Group[][] = Array.from({ length: k }, () => []);
  groups.forEach((g, i) => byRow[rowIdx[i]].push(g));
  for (const r of byRow) r.sort((a, b) => cx(a) - cx(b));
  return { ordered: byRow.flat(), perRow: byRow.map((r) => r.length) };
}

export function sliceSheet(img: Raster, opts: SliceOptions): SliceResult {
  const t = opts.alpha ?? 16;
  const pad = opts.pad ?? 3;
  const problems: SliceProblem[] = [];
  const { w, h } = img;
  const { labels, comps } = components(img, t);

  // Background check: a real transparent sheet has a mostly clear border.
  let borderOpaque = 0, borderN = 0, totalOpaque = 0;
  for (let i = 0; i < w * h; i++) if (img.data[i * 4 + 3] > 128) totalOpaque++;
  for (let x = 0; x < w; x++) for (const y of [0, h - 1]) { borderN++; if (img.data[(y * w + x) * 4 + 3] > 128) borderOpaque++; }
  for (let y = 0; y < h; y++) for (const x of [0, w - 1]) { borderN++; if (img.data[(y * w + x) * 4 + 3] > 128) borderOpaque++; }
  const ob = borderOpaque / borderN, ot = totalOpaque / (w * h);
  if (!opts.allowEdges && (ob > 0.4 || ot > 0.8)) problems.push({ kind: "background", opaqueBorder: ob, opaqueTotal: ot });

  const speck = Math.max(24, w * h * 0.00003);
  // 1. Parts that nearly touch (a plume separated from a helmet by a few pixels) belong
  //    together: group components by connectivity of the mask dilated by `near` pixels.
  const near = Math.max(3, Math.round(Math.min(w, h) * 0.006));
  const dil = dilate(img, t, near);
  const owner = new Map<number, number>();
  for (let i = 0; i < labels.length; i++) if (labels[i] && !owner.has(labels[i])) owner.set(labels[i], dil[i]);
  const byOwner = new Map<number, Group>();
  for (const c of comps) {
    if (c.area < speck) continue;
    const o = owner.get(c.id)!;
    const g: Group = { ids: [c.id], area: c.area, x0: c.x0, y0: c.y0, x1: c.x1, y1: c.y1 };
    const cur = byOwner.get(o);
    byOwner.set(o, cur ? join(cur, g) : g);
  }
  let groups: Group[] = [...byOwner.values()];

  // 2. Attach small fragments to their nearest big group, or drop them as noise.
  const cellW = w / opts.cols, cellH = h / opts.rows;
  groups.sort((a, b) => b.area - a.area);
  const ref = groups.slice(0, opts.count);
  const median = ref.length ? ref[Math.floor(ref.length / 2)].area : 0;
  const isFragment = (g: Group) => g.area < median * 0.12;
  const big = groups.filter((g) => !isFragment(g));
  for (const f of groups.filter(isFragment)) {
    let best = -1, bestD = Infinity;
    big.forEach((b, i) => {
      const d = gap(b, f);
      if (d < bestD) { bestD = d; best = i; }
    });
    if (best >= 0 && bestD < Math.min(cellW, cellH) * 0.18) big[best] = join(big[best], f);
  }
  groups = big;

  // 3. Too many groups: fall back to grid cells (a scene split in two halves, say).
  if (groups.length > opts.count) {
    const cells = new Map<number, Group>();
    for (const g of groups) {
      const c = Math.min(opts.rows - 1, Math.floor(cy(g) / cellH)) * opts.cols + Math.min(opts.cols - 1, Math.floor(cx(g) / cellW));
      const cur = cells.get(c);
      cells.set(c, cur ? join(cur, g) : g);
    }
    if (cells.size === opts.count) groups = [...cells.values()];
  }

  if (groups.length !== opts.count) problems.push({ kind: "count", expected: opts.count, found: groups.length });

  const { ordered, perRow } = readingOrder(groups, opts.rows);
  if (groups.length === opts.count && opts.rows > 1) {
    const expected = Array.from({ length: opts.rows }, (_, r) => Math.max(0, Math.min(opts.cols, opts.count - r * opts.cols)));
    if (expected.some((e, i) => e !== perRow[i])) problems.push({ kind: "rows", expected, found: perRow });
  }

  const sprites = ordered.map((g, index): SlicedSprite => {
    if (!opts.allowEdges) {
      const edgeHits = (edge: "left" | "right" | "top" | "bottom") => {
        let n = 0;
        if (edge === "left" || edge === "right") {
          const x = edge === "left" ? 0 : w - 1;
          for (let y = g.y0; y <= g.y1; y++) if (img.data[(y * w + x) * 4 + 3] > 64) n++;
        } else {
          const y = edge === "top" ? 0 : h - 1;
          for (let x = g.x0; x <= g.x1; x++) if (img.data[(y * w + x) * 4 + 3] > 64) n++;
        }
        return n;
      };
      if (g.x0 <= 1 && edgeHits("left") > 4) problems.push({ kind: "cutoff", index, edge: "left" });
      if (g.x1 >= w - 2 && edgeHits("right") > 4) problems.push({ kind: "cutoff", index, edge: "right" });
      if (g.y0 <= 1 && edgeHits("top") > 4) problems.push({ kind: "cutoff", index, edge: "top" });
      if (g.y1 >= h - 2 && edgeHits("bottom") > 4) problems.push({ kind: "cutoff", index, edge: "bottom" });
      if (opts.count > 1 && (g.x1 - g.x0 > cellW * 1.6 || g.y1 - g.y0 > cellH * 1.6)) problems.push({ kind: "touching", index });
    }
    const box: Box = { x: g.x0 - pad, y: g.y0 - pad, w: g.x1 - g.x0 + 1 + pad * 2, h: g.y1 - g.y0 + 1 + pad * 2 };
    const out = crop(img, box);
    // Clear pixels that belong to other sprites whose bounding boxes overlap this one.
    const own = new Set(g.ids);
    for (let y = 0; y < box.h; y++) {
      const sy = box.y + y;
      if (sy < 0 || sy >= h) continue;
      for (let x = 0; x < box.w; x++) {
        const sx = box.x + x;
        if (sx < 0 || sx >= w) continue;
        const l = labels[sy * w + sx];
        if (l && !own.has(l)) out.data[(y * box.w + x) * 4 + 3] = 0;
        // Faint halo pixels next to no sprite at all are kept; they are below the threshold anyway.
      }
    }
    return { box, img: out, area: g.area };
  });
  return { sprites, problems };
}

export function describeProblems(p: SliceProblem[]): string {
  return p
    .map((x) => {
      switch (x.kind) {
        case "count": return `count ${x.found}/${x.expected}`;
        case "cutoff": return `cutoff #${x.index} ${x.edge}`;
        case "touching": return `touching #${x.index}`;
        case "background": return `opaque background (border ${(x.opaqueBorder * 100).toFixed(0)}%)`;
        case "rows": return `rows ${x.found.join("/")} expected ${x.expected.join("/")}`;
      }
    })
    .join(", ");
}
