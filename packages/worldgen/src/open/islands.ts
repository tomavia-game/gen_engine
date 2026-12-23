import { Tile, type Region, type RoadGraph } from "@gen/spec";
import { valueNoise } from "./noise";
import { BORDER, N4, S, dist, type Crossing, type District, type Gate, type OpenGen } from "./gen";
import { chooseEdge, corridorTile, crossingWidth, sealBlock } from "./seals";
import { shoreSlope } from "./terrain";
import { districtConns } from "./districts";
import { buildGraph, components } from "./graph";
import { connect, roadOf } from "./roads";

export const AIRY = new Set(["sky_islands"]);

export const BRIDGE_HALF = 4;
const REACH = BRIDGE_HALF + 4;

export function skyChannels(spec: { open?: { layout?: string }; regions: readonly Pick<Region, "layout" | "biome">[] }): boolean {
  return spec.open?.layout === "islands" && spec.regions.some((r) => r.layout === "top_open" && AIRY.has(r.biome));
}

export function isIslands(g: Pick<OpenGen, "spec">): boolean {
  return g.spec.open?.layout === "islands";
}

interface Pair { d: District; q: District; gate?: Gate }

function crossingPairs(g: OpenGen): Pair[] {
  const out: Pair[] = [];
  for (const c of districtConns(g)) {
    const A = g.districts[c.a]!, B = g.districts[c.b]!;
    const d = A.locked ? A : B, q = d === A ? B : A;
    let gate: Gate | undefined;
    if (d.locked) {
      const into = q.region.connections.find((x) => x.to === d.id);
      const out = d.region.connections.find((x) => x.to === q.id);
      const gt = into?.gate ?? out?.gate;
      if (gt) gate = { kind: gt.kind, ref: gt.ref, n: gt.n };
    }
    out.push({ d, q, gate });
  }
  return out;
}

export function cutIslands(g: OpenGen, bdist: Int16Array): void {
  const { N } = g;
  const rng = g.rng.fork("islands");
  const island = new Uint8Array(N * N);
  g.island = island;
  g.skyGap = g.districts.some((d) => AIRY.has(d.region.biome));

  const pairs = crossingPairs(g);
  const planned = pairs.map((p) => ({ p, e: chooseEdge(g, p.d, p.q, rng.fork("edge", p.d.id, p.q.id), bdist) }));
  const near = planned.filter((x) => x.e).map((x) => ({ x: x.e!.mx, y: x.e!.my, r: crossingWidth(g, x.p.d, x.p.q) + 6 }));

  const seed = rng.int(1, 1 << 30);
  const sink = (i: number) => { g.tile[i] = Tile.Water; g.surf[i] = S.Barrier; g.elev[i] = 0; g.keep[i] = 0; g.block[i] = 0; island[i] = 1; };
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const i = y * N + x;
      if (!g.inner(x, y)) {
        g.tile[i] = Tile.Water; g.surf[i] = S.Water; g.elev[i] = 0; island[i] = 1;
        continue;
      }
      let hw = 3 + Math.floor(valueNoise(x, y, 14, seed) * 2.99);
      for (const c of near) if (dist(x, y, c.x, c.y) < c.r) { hw = BRIDGE_HALF; break; }
      const de = Math.min(x - BORDER, y - BORDER, N - 1 - BORDER - x, N - 1 - BORDER - y);
      if (bdist[i]! < hw || de < hw) sink(i);
    }
  dropFragments(g, sink);

  for (const { p, e } of planned) {
    if (!e) continue;
    const w = crossingWidth(g, p.d, p.q);
    const kind: Crossing["kind"] = !p.gate ? "open" : p.gate.kind === "tool" ? "seal" : p.gate.kind === "vehicle" ? "channel" : "bridge";
    const c: Crossing = { d: p.d.idx, q: p.q.idx, gate: p.gate, kind, outer: { x: 0, y: 0 }, inner: { x: 0, y: 0 }, nx: e.nx, ny: e.ny, mx: e.mx, my: e.my, width: w, cells: [] };
    const at = (v: number, u: number) => corridorTile(c, v, u);
    const u0 = -Math.floor(w / 2), u1 = u0 + w;
    const wet = (v: number) => { const [x, y] = at(v, 0); return g.inner(x, y) && island[y * N + x] === 1; };
    let s0 = wet(0) ? 0 : -1, s1 = s0;
    while (s0 > -REACH && wet(s0 - 1)) s0--;
    while (s1 < REACH && wet(s1 + 1)) s1++;
    const span: number[] = [];
    for (let v = s0; v <= s1; v++) if (wet(v)) span.push(v);
    for (let v = -REACH; v <= REACH; v++)
      for (let u = u0; u < u1; u++) {
        const [x, y] = at(v, u);
        if (!g.inner(x, y)) continue;
        const i = y * N + x;
        const own = g.owner[i];
        if (own !== p.d.idx && own !== p.q.idx) continue;
        g.corridor[i] = 1;
        g.keep[i] = 1;
        g.block[i] = 0;
        if (island[i]) { g.setGround(i, S.Bridge); g.elev[i] = 1; }
        else g.setGround(i, g.hasVehicles ? S.Road : S.Path);
      }
    const mid = (v: number) => { const [x0, y0] = at(v, u0), [x1, y1] = at(v, u1 - 1); return { x: (x0 + x1) / 2 + 0.5, y: (y0 + y1) / 2 + 0.5 }; };
    c.outer = mid(-REACH + 1);
    c.inner = mid(REACH - 1);
    const own: number[] = [];
    for (let v = 0; v <= REACH; v++) {
      let any = false;
      for (let u = u0; u < u1 && !any; u++) { const [x, y] = at(v, u); any = g.inner(x, y) && island[y * N + x] === 1; }
      if (!any) break;
      own.push(v);
    }
    const rows = kind === "channel" ? span : own.length >= 3 ? own : span.slice(-3);
    if (kind === "seal") {
      const bi = sealBlock(g, p.gate!);
      for (const v of rows) for (let u = u0; u < u1; u++) {
        const [x, y] = at(v, u);
        const i = y * N + x;
        g.tile[i] = Tile.Solid;
        g.surf[i] = S.Barrier;
        g.block[i] = bi;
        c.cells.push(i);
      }
    } else if (kind === "channel") {
      for (const v of rows) for (let u = u0; u < u1; u++) {
        const [x, y] = at(v, u);
        const i = y * N + x;
        if (!island[i]) continue;
        g.tile[i] = Tile.Water;
        g.surf[i] = S.Water;
        g.elev[i] = 0;
        c.cells.push(i);
      }
    } else if (kind === "bridge") {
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

  wallLockedShores(g);
  shoreSlope(g);
}

function dropFragments(g: OpenGen, sink: (i: number) => void): void {
  const { N } = g;
  const island = g.island!;
  const comp = new Int32Array(N * N).fill(-1);
  const pieces: { d: number; tiles: number[] }[] = [];
  const stack: number[] = [];
  for (let i = 0; i < N * N; i++) {
    if (island[i] || comp[i] >= 0) continue;
    const d = g.owner[i]!;
    const tiles: number[] = [];
    comp[i] = pieces.length;
    stack.push(i);
    while (stack.length) {
      const c = stack.pop()!;
      tiles.push(c);
      const x = c % N, y = (c - x) / N;
      for (const [dx, dy] of N4) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= N || ny >= N) continue;
        const j = ny * N + nx;
        if (island[j] || comp[j] >= 0 || g.owner[j] !== d) continue;
        comp[j] = pieces.length;
        stack.push(j);
      }
    }
    pieces.push({ d, tiles });
  }
  const biggest = new Map<number, number>();
  pieces.forEach((p, k) => { const b = biggest.get(p.d); if (b === undefined || p.tiles.length > pieces[b]!.tiles.length) biggest.set(p.d, k); });
  pieces.forEach((p, k) => { if (biggest.get(p.d) !== k) for (const i of p.tiles) sink(i); });
}

function wallLockedShores(g: OpenGen): void {
  const { N } = g;
  const island = g.island!;
  for (let y = BORDER; y < N - BORDER; y++)
    for (let x = BORDER; x < N - BORDER; x++) {
      const i = y * N + x;
      if (island[i] || g.corridor[i] || (g.tile[i] !== Tile.Empty && g.tile[i] !== Tile.Water) || !g.district(i).locked) continue;
      let shore = false;
      for (let dy = -2; dy <= 2 && !shore; dy++) for (let dx = -2; dx <= 2; dx++) if (island[(y + dy) * N + x + dx] && !g.corridor[(y + dy) * N + x + dx]) { shore = true; break; }
      if (shore) { g.setSolid(i, S.Barrier); g.keep[i] = 0; }
    }
  for (let y = BORDER; y < N - BORDER; y++)
    for (let x = BORDER; x < N - BORDER; x++) {
      const i = y * N + x;
      if (island[i] || !g.corridor[i] || g.tile[i] !== Tile.Empty || !g.district(i).locked) continue;
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          const j = (y + dy) * N + x + dx;
          if (island[j] && !g.corridor[j] && g.tile[j] === Tile.Water) { g.setSolid(j, S.Barrier); g.keep[j] = 0; }
        }
    }
}

export function joinCarNetwork(g: OpenGen): void {
  if (!g.hasVehicles) return;
  const { N } = g;
  const street = roadOf(g, "street");
  const all = new Set(g.districts.map((d) => d.idx));
  for (let round = 0; round < 6; round++) {
    const gr = buildGraph(g.segs.filter((s) => s.kind === "street" || s.kind === "avenue"), []);
    const comps = components(gr);
    if (comps.length <= 1) return;
    const main = comps[0]!;
    const onBridge = (n: number) => { const p = gr.nodes[n]!; return g.corridor[Math.floor(p.y) * N + Math.floor(p.x)] === 1; };
    let fixed = false;
    for (const comp of comps.slice(1)) {
      if (comp.length < 8 && !comp.some(onBridge)) continue;
      let best: [number, number] | undefined, bd = Infinity;
      for (const a of comp) for (const b of main) {
        const na = gr.nodes[a]!, nb = gr.nodes[b]!;
        const d = dist(na.x, na.y, nb.x, nb.y);
        if (d < bd) { bd = d; best = [a, b]; }
      }
      if (!best) continue;
      const A = gr.nodes[best[0]]!, B = gr.nodes[best[1]]!;
      if (connect(g, A.x, A.y, B.x, B.y, { allowed: all, ground: 3 }, street.kind, street.w, false, true)) fixed = true;
    }
    if (!fixed) return;
  }
}

const BITE = 3;

export function mendRoadBites(g: OpenGen, roads: RoadGraph): void {
  const island = g.island;
  if (!island) return;
  const { N } = g;
  for (const e of roads.edges) {
    if (e.kind === "water") continue;
    const A = roads.nodes[e.a]!, B = roads.nodes[e.b]!;
    const len = Math.sqrt((B.x - A.x) * (B.x - A.x) + (B.y - A.y) * (B.y - A.y));
    const n = Math.max(1, Math.ceil(len * 2));
    const bite: number[] = [];
    for (let k = 0; k <= n; k++) {
      const x = Math.floor(A.x + ((B.x - A.x) * k) / n), y = Math.floor(A.y + ((B.y - A.y) * k) / n);
      if (!g.inner(x, y)) continue;
      const i = y * N + x;
      if (g.tile[i] === Tile.Water && island[i] && !g.corridor[i] && !bite.includes(i)) bite.push(i);
    }
    if (!bite.length || bite.length > BITE) continue;
    for (const i of bite) {
      g.setGround(i, e.kind === "path" ? S.Path : S.Road);
      island[i] = 0;
      g.keep[i] = 1;
      g.net[i] = 1;
      g.elev[i] = 1;
    }
  }
}
