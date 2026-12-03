/**
 * X1 exploration: walkable roofs and the ways up (docs/FLESHOUT.md).
 *
 * - Chosen buildings (EXPLORE.roofs share of those with a flat roof and at most
 *   EXPLORE.maxRoofFloors storeys) get `walkRoof` and a `Climb` on a wall tile the
 *   player reaches from the street: a ladder, a drainpipe or vines by district style.
 * - A flat neighbour within a running jump (EXPLORE.roofGap tiles of street, at most
 *   EXPLORE.roofStep storeys up or down) of a chosen roof becomes walkable too: it is
 *   reached by jumping across, and left by dropping down or jumping back.
 * - Zip lines join two walkable roofs EXPLORE.zipMin to zipMax apart, one way and
 *   downhill (from the taller roof), when no taller building stands under the cable.
 *
 * Only buildings the 3D renderer draws with a flat roof are chosen (`flatRoof` mirrors
 * its rule), so the player never walks on a pitched roof.
 */
import { EXPLORE, Tile, type Building, type Climb } from "@gen/spec";
import { S, dist, type OpenGen } from "./gen";
import type { Rng } from "../rng";

/** Biomes the renderer draws with flat roofs at any height (render3d/open/chunk.ts roofRise). */
const FLAT_BIOMES = new Set(["downtown", "factory", "harbor", "lab", "city"]);

/** The renderer draws a flat roof with a parapet: three storeys or more, or a city biome. */
export function flatRoof(b: Building): boolean {
  const biome = b.facade.split(":")[1] ?? "";
  return b.floors > 2 || FLAT_BIOMES.has(biome);
}

/** Climb kind by district style: fire-escape ladders in working and central districts, pipes on old and suburban walls, vines elsewhere. */
export function climbKind(style: string): string {
  if (style === "downtown" || style === "industrial" || style === "harbor") return "ladder";
  if (style === "oldtown" || style === "residential") return "pipe";
  return "vines";
}

export interface RoofPlan {
  climbs: Climb[];
  /** Indexes of buildings with walkable roofs. */
  roofs: number[];
}

/** Building index + 1 per tile (0 for none). */
export function buildingMap(g: OpenGen): Int32Array {
  const { N } = g;
  const m = new Int32Array(N * N);
  g.buildings.forEach((b, k) => {
    for (let y = b.rect.y; y < b.rect.y + b.rect.h; y++)
      for (let x = b.rect.x; x < b.rect.x + b.rect.w; x++) if (g.inside(x, y)) m[y * N + x] = k + 1;
  });
  return m;
}

/**
 * Choose roofs and place their ways up. `reach` is the walkable ground reached from the
 * start with gates open; `avoid` marks tiles kept free (doors and their fronts).
 */
export function placeRoofs(g: OpenGen, rng: Rng, reach: Uint8Array, avoid: Uint8Array, bmap: Int32Array): RoofPlan {
  const tier = g.spec.open?.explore?.roofs ?? 0;
  const share = EXPLORE.roofs[tier] ?? 0;
  const out: RoofPlan = { climbs: [], roofs: [] };
  if (share <= 0) return out;
  const { N } = g;
  const cand: number[] = [];
  g.buildings.forEach((b, k) => {
    if (b.poi || b.floors > EXPLORE.maxRoofFloors || !flatRoof(b) || b.rect.w < 3 || b.rect.h < 3) return;
    cand.push(k);
  });
  shuffle(cand, rng);
  const want = Math.min(cand.length, Math.max(1, Math.round(cand.length * share)));
  const chosen = new Set<number>();
  for (const k of cand) {
    if (chosen.size >= want) break;
    const b = g.buildings[k]!;
    const spot = wallSpot(g, b, rng, reach, avoid);
    if (!spot) continue;
    const district = g.districts[g.owner[spot.oy * N + spot.ox]!]!;
    out.climbs.push({ kind: climbKind(district.style), x: spot.ox + 0.5, y: spot.oy + 0.5, to: { x: spot.ix + 0.5, y: spot.iy + 0.5 }, building: k });
    avoid[spot.oy * N + spot.ox] = 1;
    chosen.add(k);
    b.walkRoof = true;
  }
  // Flat neighbours within a running jump join in: reached by jumping across.
  for (const k of cand) {
    if (chosen.has(k)) continue;
    const b = g.buildings[k]!;
    for (const j of chosen) {
      const c = g.buildings[j]!;
      if (Math.abs(c.floors - b.floors) > EXPLORE.roofStep) continue;
      if (jumpGap(b, c) <= Math.floor(EXPLORE.roofGap) && hasDropSide(g, b, bmap)) {
        b.walkRoof = true;
        break;
      }
    }
  }
  g.buildings.forEach((b, k) => { if (b.walkRoof) out.roofs.push(k); });
  zipLines(g, rng, out, bmap);
  return out;
}

/**
 * Street tiles between two footprints along x or y when they face each other (overlapping
 * on the other axis by two tiles or more), else Infinity. 0 when they touch.
 */
export function jumpGap(a: Building, b: Building): number {
  const A = a.rect, B = b.rect;
  const oy = Math.min(A.y + A.h, B.y + B.h) - Math.max(A.y, B.y);
  const ox = Math.min(A.x + A.w, B.x + B.w) - Math.max(A.x, B.x);
  if (oy >= 2) {
    if (B.x >= A.x + A.w) return B.x - (A.x + A.w);
    if (A.x >= B.x + B.w) return A.x - (B.x + B.w);
  }
  if (ox >= 2) {
    if (B.y >= A.y + A.h) return B.y - (A.y + A.h);
    if (A.y >= B.y + B.h) return A.y - (B.y + B.h);
  }
  return Infinity;
}

/** Some edge tile of the roof has walkable street beside it, so the player can always drop off. */
function hasDropSide(g: OpenGen, b: Building, bmap: Int32Array): boolean {
  const { N } = g;
  const { x, y, w, h } = b.rect;
  for (let xx = x; xx < x + w; xx++) for (const yy of [y - 1, y + h]) if (g.inner(xx, yy) && g.tile[yy * N + xx] === Tile.Empty && !bmap[yy * N + xx]) return true;
  for (let yy = y; yy < y + h; yy++) for (const xx of [x - 1, x + w]) if (g.inner(xx, yy) && g.tile[yy * N + xx] === Tile.Empty && !bmap[yy * N + xx]) return true;
  return false;
}

/** A wall tile (inside the footprint, on its edge) with reached open ground in front of it, off the carriageway when possible. */
function wallSpot(g: OpenGen, b: Building, rng: Rng, reach: Uint8Array, avoid: Uint8Array): { ix: number; iy: number; ox: number; oy: number } | null {
  const { N } = g;
  const { x, y, w, h } = b.rect;
  const spots: { ix: number; iy: number; ox: number; oy: number; road: boolean }[] = [];
  const consider = (ix: number, iy: number, ox: number, oy: number) => {
    if (!g.inner(ox, oy)) return;
    // Not at a corner: the ladder stands against a wall, with a neighbour wall tile either side.
    if ((ix === x || ix === x + w - 1) && (iy === y || iy === y + h - 1)) return;
    const o = oy * N + ox;
    if (g.tile[o] !== Tile.Empty || !reach[o] || g.gate[o] || g.corridor[o] || avoid[o] || g.block[o]) return;
    if (g.tile[iy * N + ix] !== Tile.Solid) return;
    const s = g.surf[o]!;
    if (s === S.Water || s === S.Bridge || s === S.Pier) return;
    spots.push({ ix, iy, ox, oy, road: s === S.Road });
  };
  for (let xx = x; xx < x + w; xx++) { consider(xx, y, xx, y - 1); consider(xx, y + h - 1, xx, y + h); }
  for (let yy = y; yy < y + h; yy++) { consider(x, yy, x - 1, yy); consider(x + w - 1, yy, x + w, yy); }
  const off = spots.filter((s) => !s.road);
  const pool = off.length ? off : spots;
  if (!pool.length) return null;
  return pool[Math.floor(rng.next() * pool.length)]!;
}

/** Zip lines from taller walkable roofs down to lower ones, at most one from each roof. */
function zipLines(g: OpenGen, rng: Rng, out: RoofPlan, bmap: Int32Array): void {
  const roofs = [...out.roofs];
  shuffle(roofs, rng);
  const lands = new Set<number>();
  for (const a of roofs) {
    const A = g.buildings[a]!;
    let best = -1, bd = Infinity;
    for (const b of out.roofs) {
      if (b === a || lands.has(b)) continue;
      const B = g.buildings[b]!;
      if (B.floors >= A.floors) continue;
      const d = dist(cx(A), cy(A), cx(B), cy(B));
      if (d < EXPLORE.zipMin || d > EXPLORE.zipMax || d >= bd) continue;
      if (!clearUnder(g, A, B, bmap, a, b)) continue;
      bd = d;
      best = b;
    }
    if (best < 0) continue;
    const B = g.buildings[best]!;
    const s = nearestRoofTile(A, cx(B), cy(B));
    const e = nearestRoofTile(B, cx(A), cy(A));
    out.climbs.push({ kind: "zipline", x: s.x, y: s.y, to: e, building: best });
    lands.add(best);
  }
}

const cx = (b: Building) => b.rect.x + b.rect.w / 2;
const cy = (b: Building) => b.rect.y + b.rect.h / 2;

/** No building between the two roofs is as tall as the lower end of the cable. */
function clearUnder(g: OpenGen, A: Building, B: Building, bmap: Int32Array, a: number, b: number): boolean {
  const { N } = g;
  const ax = cx(A), ay = cy(A), bx = cx(B), by = cy(B);
  const d = dist(ax, ay, bx, by);
  const steps = Math.max(2, Math.floor(d * 2));
  for (let k = 1; k < steps; k++) {
    const t = k / steps;
    const x = Math.floor(ax + (bx - ax) * t), y = Math.floor(ay + (by - ay) * t);
    if (!g.inside(x, y)) return false;
    const m = bmap[y * N + x]! - 1;
    if (m < 0 || m === a || m === b) continue;
    if (g.buildings[m]!.floors >= B.floors) return false;
  }
  return true;
}

/** Centre of the roof tile one in from the edge nearest a point (inside the parapet). */
function nearestRoofTile(b: Building, px: number, py: number): { x: number; y: number } {
  const { x, y, w, h } = b.rect;
  const tx = Math.max(x + 1, Math.min(x + w - 2, Math.floor(px)));
  const ty = Math.max(y + 1, Math.min(y + h - 2, Math.floor(py)));
  return { x: tx + 0.5, y: ty + 0.5 };
}

export function shuffle<T>(a: T[], rng: Rng): void {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng.next() * (i + 1));
    const t = a[i]!;
    a[i] = a[j]!;
    a[j] = t;
  }
}
