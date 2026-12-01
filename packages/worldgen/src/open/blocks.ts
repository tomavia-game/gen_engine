/**
 * Nature and blocks.
 *
 * `scatterTrees`: districts whose trees are not blocks get Solid trees (with
 * tall decor) in forest fields from a noise field, never touching each other so
 * the woods stay walkable; barren biomes get boulders instead.
 *
 * `placeBlocks` (games with blocks): each block with `abundance > 0` is
 * scattered on free natural ground of its districts at BLOCKS.density: trees by
 * a forest noise field with spacing, rock and ore in clusters of 3 to 8 (ore
 * near cliffs and high ground), plants and the rest scattered. Roads, clearings
 * and crossings stay clear. Pockets walled in by blocks are opened again. Then a
 * supply pass makes sure natural blocks yield at least three times what the
 * recipes and objectives need, adding clusters near the district centre.
 */
import { BLOCKS, Tile, slot, type Block } from "@gen/spec";
import { demandOfSpec } from "./demand";
import { valueNoise } from "./noise";
import { S, dist, type District, type OpenGen } from "./gen";
import { linkPockets, reachFrom } from "./reach";

const WOODED = new Set(["forest", "meadow", "autumn_woods", "jungle", "swamp", "village", "farm", "mountain", "snow", "haunted", "candyland", "suburbs"]);
const BARREN = new Set(["desert", "volcano", "cave", "crystal_cave", "ruins", "alien", "beach"]);
const TREE_SHARE = [0, 0.012, 0.025, 0.04, 0.06, 0.085];

/** Supply against demand per item, for the world check. */
export interface Supply {
  item: string;
  supply: number;
  demand: number;
}

const supplies = new WeakMap<OpenGen, Supply[]>();
export const supplyOf = (g: OpenGen) => supplies.get(g) ?? [];

function hasTreeBlocks(g: OpenGen, d: District): boolean {
  return (g.spec.blocks ?? []).some((b) => b.kind === "tree" && b.abundance > 0 && b.regions.includes(d.id));
}

function freeCells(g: OpenGen, d: District): number[] {
  const out: number[] = [];
  for (let y = d.y0; y < d.y1; y++) for (let x = d.x0; x < d.x1; x++) { const i = y * g.N + x; if (g.owner[i] === d.idx && g.freeGround(i)) out.push(i); }
  return out;
}

/** No block or tree on any of the 8 neighbours. */
function lonely(g: OpenGen, i: number): boolean {
  const { N } = g;
  const x = i % N;
  for (let dy = -1; dy <= 1; dy++)
    for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dy) continue;
      if (x + dx < 0 || x + dx >= N) return false;
      const j = i + dy * N + dx;
      if (g.block[j] || (g.tile[j] === Tile.Solid && g.surf[j] === S.Forest) || g.keep[j]) return false;
    }
  return true;
}

/**
 * Items ordered by descending score with a bucket sort (linear time; ties and
 * near-ties keep their input order), for ranking thousands of candidate cells.
 */
export function rankDesc<T>(items: T[], score: Float64Array): T[] {
  const n = items.length;
  if (!n) return [];
  let lo = Infinity, hi = -Infinity;
  for (let k = 0; k < n; k++) { const v = score[k]!; if (v < lo) lo = v; if (v > hi) hi = v; }
  const B = 4096;
  const scale = hi > lo ? (B - 1) / (hi - lo) : 0;
  const count = new Int32Array(B + 1);
  const bucket = new Int32Array(n);
  for (let k = 0; k < n; k++) { const b = B - 1 - Math.floor((score[k]! - lo) * scale); bucket[k] = b; count[b + 1]++; }
  for (let b = 0; b < B; b++) count[b + 1] += count[b]!;
  const out = new Array<T>(n);
  for (let k = 0; k < n; k++) out[count[bucket[k]!]!++] = items[k]!;
  return out;
}

/** Candidates ranked by a forest noise field (with jitter), for trees. */
function forestOrder(g: OpenGen, cells: number[], seed: number, rng: ReturnType<OpenGen["rng"]["fork"]>): number[] {
  const N = g.N;
  const score = new Float64Array(cells.length);
  cells.forEach((i, k) => { const x = i % N, y = (i - x) / N; score[k] = valueNoise(x, y, 26, seed) * 0.8 + valueNoise(x, y, 7, seed + 9) * 0.2 + rng.range(0, 0.08); });
  return rankDesc(cells, score);
}

export function scatterTrees(g: OpenGen): void {
  for (const d of g.districts) {
    if ((d.urban && d.style !== "village") || hasTreeBlocks(g, d)) continue;
    const biome = d.region.biome;
    if (!WOODED.has(biome) && !BARREN.has(biome) && d.style !== "wilds" && d.style !== "park" && d.style !== "highlands" && d.style !== "farmland" && d.style !== "village") continue;
    const rng = g.rng.fork("trees", d.id);
    const seed = rng.int(1, 1 << 30);
    const cells = freeCells(g, d);
    const density = d.region.district?.density ?? 3;
    const barren = BARREN.has(biome) || d.style === "wasteland";
    const want = Math.round(cells.length * (TREE_SHARE[density] ?? 0.04) * (barren ? 0.7 : 1));
    let n = 0;
    for (const i of forestOrder(g, cells, seed, rng)) {
      if (n >= want) break;
      if (!lonely(g, i)) continue;
      const x = i % g.N, y = (i - x) / g.N;
      g.tile[i] = Tile.Solid;
      g.surf[i] = S.Forest;
      g.deco(slot.prop(biome, barren ? "rock" : "tall"), x + 0.5, y + 0.9, 3, { scale: rng.range(1, 1.5), sway: !barren });
      n++;
    }
  }
}

export function placeBlocks(g: OpenGen, sx: number, sy: number): void {
  const defs = (g.spec.blocks ?? []).filter((b) => b.abundance > 0 && b.regions.some((r) => g.byId.has(r)));
  if (!defs.length) return;
  const order = ["tree", "rock", "ore", "plant", "soil", "light", "station", "built", "seal"];
  defs.sort((a, z) => order.indexOf(a.kind) - order.indexOf(z.kind));
  const freeCount = new Map<number, number>();
  for (const d of g.districts) freeCount.set(d.idx, freeCells(g, d).length);
  for (const def of defs) {
    const bi = g.blockIds.indexOf(def.id);
    for (const rid of def.regions) {
      const d = g.byId.get(rid);
      if (!d) continue;
      const rng = g.rng.fork("blocks", def.id, d.id);
      const count = Math.round((BLOCKS.density[def.abundance] ?? 0) * freeCount.get(d.idx)!);
      scatter(g, d, def, bi, count, rng);
    }
  }
  // Blocks never wall off land: cut the cheapest way back in through natural blocks.
  linkPockets(g, sx, sy, (i) => g.block[i] > 0 && !g.gate[i] && g.tile[i] === Tile.Solid, (i) => { g.block[i] = 0; g.tile[i] = Tile.Empty; }, 1);
  supplyPass(g, sx, sy, defs);
}

function scatter(g: OpenGen, d: District, def: Block, bi: number, count: number, rng: ReturnType<OpenGen["rng"]["fork"]>): number {
  if (count <= 0) return 0;
  const N = g.N;
  const cells = freeCells(g, d);
  const put = (i: number) => {
    g.block[i] = bi;
    if (def.solid) g.tile[i] = Tile.Solid;
  };
  let n = 0;
  if (def.kind === "tree") {
    const seed = rng.int(1, 1 << 30);
    for (const i of forestOrder(g, cells, seed, rng)) {
      if (n >= count) break;
      if (!lonely(g, i)) continue;
      put(i);
      n++;
    }
    return n;
  }
  if (def.kind === "rock" || def.kind === "ore") {
    // Cluster centres favour high ground and cliffs (ore strongly so).
    const ore = def.kind === "ore";
    const cand = cells.filter((_, k) => k % 3 === 0);
    const sc = new Float64Array(cand.length);
    cand.forEach((i, k) => {
      const x = i % N, y = (i - x) / N;
      let s = g.elev[i]! * (ore ? 0.6 : 0.3) + rng.range(0, 3);
      for (let r = 2; r <= 6; r += 2) for (const [dx, dy] of [[r, 0], [-r, 0], [0, r], [0, -r]] as const) if (g.inside(x + dx, y + dy) && g.surf[(y + dy) * N + x + dx] === S.Cliff) s += ore ? 2 : 0.7;
      sc[k] = s;
    });
    const centres: number[] = [];
    for (const i of rankDesc(cand, sc)) {
      if (n >= count) break;
      const x = i % N, y = (i - x) / N;
      if (centres.some((c) => dist(c % N, Math.floor(c / N), x, y) < 7)) continue;
      centres.push(i);
      n += cluster(g, i, Math.min(count - n, rng.int(3, 8)), rng, put);
    }
    return n;
  }
  // Plants and the rest: scattered singles, a little clumped by noise.
  const seed = rng.int(1, 1 << 30);
  const sc = new Float64Array(cells.length);
  cells.forEach((i, k) => { const x = i % N, y = (i - x) / N; sc[k] = valueNoise(x, y, 12, seed) + rng.range(0, 0.5); });
  for (const i of rankDesc(cells, sc)) {
    if (n >= count) break;
    if (def.solid && !lonely(g, i)) continue;
    if (!def.solid && g.block[i]) continue;
    put(i);
    n++;
  }
  return n;
}

/** A blob of up to n blocks grown from a cell over free ground. */
function cluster(g: OpenGen, start: number, n: number, rng: ReturnType<OpenGen["rng"]["fork"]>, put: (i: number) => void): number {
  const N = g.N;
  const cells = [start];
  const inBlob = new Set(cells);
  let k = 0;
  while (cells.length < n && k++ < n * 6) {
    const c = rng.pick(cells);
    const x = c % N;
    const opts = [x < N - 1 ? c + 1 : -1, x > 0 ? c - 1 : -1, c + N, c - N].filter((j) => j >= 0 && j < N * N && !inBlob.has(j) && g.freeGround(j) && g.owner[j] === g.owner[start]);
    if (!opts.length) continue;
    const j = rng.pick(opts);
    cells.push(j);
    inBlob.add(j);
  }
  for (const c of cells) put(c);
  return cells.length;
}

function supplyPass(g: OpenGen, sx: number, sy: number, defs: Block[]): void {
  const N = g.N;
  const need = demandOfSpec(g.spec);
  const reach = reachFrom(g, sx, sy, true);
  const reachable = (i: number) => {
    if (reach[i]) return true;
    const x = i % N;
    return (x > 0 && reach[i - 1] === 1) || (x < N - 1 && reach[i + 1] === 1) || reach[i - N] === 1 || reach[i + N] === 1;
  };
  const count = new Map<string, number>();
  const idOf = new Map(defs.map((b) => [g.blockIds.indexOf(b.id), b]));
  for (let i = 0; i < N * N; i++) {
    const def = idOf.get(g.block[i]!);
    if (!def || !reachable(i)) continue;
    for (const dr of def.drops) count.set(dr.item, (count.get(dr.item) ?? 0) + dr.n);
  }
  const out: Supply[] = [];
  for (const [item, demand] of [...need].sort((a, z) => (a[0] < z[0] ? -1 : 1))) {
    const src = defs.find((b) => b.drops.some((x) => x.item === item));
    if (!src) continue;
    let have = count.get(item) ?? 0;
    const per = src.drops.find((x) => x.item === item)!.n;
    const d = src.regions.map((r) => g.byId.get(r)).find((x): x is District => !!x);
    if (d && have < 3 * demand) {
      const rng = g.rng.fork("supply", item);
      const bi = g.blockIds.indexOf(src.id);
      for (let tries = 0; have < 3 * demand && tries < 60; tries++) {
        const r = 8 + tries;
        const x = Math.floor(d.cx + rng.range(-r, r)), y = Math.floor(d.cy + rng.range(-r, r));
        if (!g.inner(x, y)) continue;
        const i = y * N + x;
        if (g.owner[i] !== d.idx || !g.freeGround(i) || !reach[i]) continue;
        const added: number[] = [];
        cluster(g, i, 5, rng, (j) => { g.block[j] = bi; if (src.solid) g.tile[j] = Tile.Solid; added.push(j); });
        have += added.length * per;
      }
    }
    out.push({ item, supply: have, demand });
  }
  supplies.set(g, out);
}
