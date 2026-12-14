/**
 * Islands layout (`spec.open.layout: "islands"`): every district is its own
 * island. Replaces the seal step on such worlds.
 *
 * A channel is cut along every border between two districts and inside the
 * world's edge: a tile is channel when it lies closer than a noisy half-width
 * (3 to 5 tiles, so channels run 6 to 10 wide) to another district or to the
 * edge, and 4 near a crossing so bridges are straight and of one length. Land
 * cut off from its district's main island by the channel goes under too, so
 * each district is exactly one island. The channel is water with the barrier
 * surface (like a sealed district's moat): roads, paths, piers and repairs
 * never bridge it on their own, only crossings do.
 *
 * Every connection of the spec, gated or not, gets a crossing: a corridor
 * perpendicular to the shared border whose channel part is a bridge. What a gate
 * means on a bridge:
 * - key, flag, quest, boss, rep: a lifting bridge, a gate door over the gated
 *   island's half of the span (the renderers draw a door over water as one);
 * - tool: a wall of the seal block across the gated island's half of the span;
 * - vehicle: no bridge at all, the corridor's channel stays open water with a
 *   water road across it (a boat, or a hover vehicle, crosses);
 * - none: a plain bridge.
 * The pair, its gated side and its gate follow the seal step's rules exactly, so
 * the same districts are locked on land and on islands.
 *
 * The shore of every locked island is walled (cliffs or walls) except at its
 * crossings, so neither a swimmer nor a boat or hover vehicle in the channel
 * gets round a gate by landing elsewhere.
 *
 * The channel is open sky rather than sea when any district's biome is airy
 * (`sky_islands`): its tiles stay Water for the simulation, and their floor
 * material is `terrain:<biome>:sky` (finish.ts), which tells a renderer to draw
 * the void and the islands' undersides instead of a water bed and surface.
 */
import { Tile, type Region, type RoadGraph } from "@gen/spec";
import { valueNoise } from "./noise";
import { BORDER, N4, S, dist, type Crossing, type District, type Gate, type OpenGen } from "./gen";
import { chooseEdge, corridorTile, crossingWidth, sealBlock } from "./seals";
import { shoreSlope } from "./terrain";
import { districtConns } from "./districts";
import { buildGraph, components } from "./graph";
import { connect, roadOf } from "./roads";

/** Biomes whose channels are open sky. */
export const AIRY = new Set(["sky_islands"]);

/** Half-width of the channel on each side of a border near a crossing (the bridge spans twice this). */
export const BRIDGE_HALF = 4;
/** How far a crossing's corridor runs into each island, from the border line. */
const REACH = BRIDGE_HALF + 4;

/**
 * Does this spec build open-sky channels (islands with a district of an airy biome)? The one reading of the
 * rule, shared by the generator, compile (a crossing by boat over sky asks for a hover vehicle) and verify.
 */
export function skyChannels(spec: { open?: { layout?: string }; regions: readonly Pick<Region, "layout" | "biome">[] }): boolean {
  return spec.open?.layout === "islands" && spec.regions.some((r) => r.layout === "top_open" && AIRY.has(r.biome));
}

export function isIslands(g: Pick<OpenGen, "spec">): boolean {
  return g.spec.open?.layout === "islands";
}

interface Pair { d: District; q: District; gate?: Gate }

/** Every connected pair, with the seal step's gated side and gate (none between two unlocked districts). */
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

  // The channel.
  const seed = rng.int(1, 1 << 30);
  const sink = (i: number) => { g.tile[i] = Tile.Water; g.surf[i] = S.Barrier; g.elev[i] = 0; g.keep[i] = 0; g.block[i] = 0; island[i] = 1; };
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const i = y * N + x;
      if (!g.inner(x, y)) {
        // The world's edge is open water (or sky) too, beyond which nothing is walkable.
        g.tile[i] = Tile.Water; g.surf[i] = S.Water; g.elev[i] = 0; island[i] = 1;
        continue;
      }
      let hw = 3 + Math.floor(valueNoise(x, y, 14, seed) * 2.99);
      for (const c of near) if (dist(x, y, c.x, c.y) < c.r) { hw = BRIDGE_HALF; break; }
      const de = Math.min(x - BORDER, y - BORDER, N - 1 - BORDER - x, N - 1 - BORDER - y);
      if (bdist[i]! < hw || de < hw) sink(i);
    }
  dropFragments(g, sink);

  // Crossings.
  for (const { p, e } of planned) {
    if (!e) continue;
    const w = crossingWidth(g, p.d, p.q);
    const kind: Crossing["kind"] = !p.gate ? "open" : p.gate.kind === "tool" ? "seal" : p.gate.kind === "vehicle" ? "channel" : "bridge";
    const c: Crossing = { d: p.d.idx, q: p.q.idx, gate: p.gate, kind, outer: { x: 0, y: 0 }, inner: { x: 0, y: 0 }, nx: e.nx, ny: e.ny, mx: e.mx, my: e.my, width: w, cells: [] };
    const at = (v: number, u: number) => corridorTile(c, v, u);
    const u0 = -Math.floor(w / 2), u1 = u0 + w;
    // The span: the run of channel rows the corridor's middle crosses at the border line.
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
    // The gate covers the gated island's half of the span, from the border line to its shore (a
    // channel: the whole span): a boat or hover vehicle in the channel beside the bridge could otherwise
    // climb onto the deck between the gate and the gated shore and go round it. On the gated side, as on
    // land: what owns a gate is the district its tiles belong to.
    // The gated half runs from the border line while any tile across the corridor's width is channel (the
    // shore is noisy: beside the middle's shore the deck can run on over a bay of the channel).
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

  // Walled whether or not the player can swim: a boat or hover vehicle in the channel would land there too.
  wallLockedShores(g);
  shoreSlope(g);
}

/** Land of a district apart from its largest piece (cut off by the channel) goes under: one island each. */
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

/**
 * A locked island's shore becomes a wall two tiles deep beside every stretch of channel but its crossings: a
 * swimmer, a boat or a hover vehicle in the channel (one body of water round every island) would otherwise
 * land and get round the gate. A river or lake of the island that meets the channel is walled across its
 * mouth the same way, so no boat sails up it.
 */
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
  // A crossing's own road on a locked island meets the channel beside the bridge (or the seal) too: the
  // channel tiles touching it become rock, so nothing comes ashore past the gate onto the road.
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

/**
 * Cars cross by bridge or not at all, so on islands the network cars follow (streets and
 * avenues) must reach across: a piece of it holding a bridge's road, or a sizeable piece
 * (a district's grid the arterial joined through lanes only), is joined to the largest
 * piece by a fresh street, routed through the corridors (the channel blocks every other
 * way). Runs after the arterials, before lots and buildings, so a new street displaces nothing.
 */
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

/** Most channel tiles a road's centreline may cross and still be mended: a bite of the shore, not a crossing. */
const BITE = 3;

/**
 * A road laid along a shore can run its centreline over a tile or two of the channel (a bite of the noisy
 * shore beside a bridgehead): `carveSeg` never paves the channel, so the tile stays water under the road.
 * The simulation drops every road edge with water on its line (vehicles/roads.ts), which split the car
 * network there: a car sent across town found no route and drove straight into the channel (islands probe,
 * city m5b_ledger seed 2). Such a bite is paved as land. A road over more of the channel is no bite and is
 * left alone; the channel between two districts stays wider than a bite, so no district reaches another.
 */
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
