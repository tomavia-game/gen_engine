/**
 * Geometry of one 32 x 32 chunk of an open area, as plain arrays: smooth
 * ground with elevation (roads, sidewalks and natural floors are layers of one
 * texture array), water beds and surfaces, cliffs and border rock, extruded
 * buildings (plinth, facade storeys, cornice, parapet, roof boxes), solid
 * block cubes, and lane paint and zebra crossings from the road graph.
 * Upright blocks (trees, plants, stations, lights) come back as a list for the
 * card batches. Everything opaque shares one material, so a chunk is one draw
 * call plus one for its water.
 *
 * Coordinates: sim (x, y) maps to three (x, height, y), as everywhere in render3d.
 */
import { Tile, type Area, type Block, type Building, type RoadGraph } from "@gen/spec";
import { Geo, K } from "./geo";
import { FACADE_W } from "./fallbackArt";
import { OpenHeights, TC } from "./heights";
import { RAIL_H, SKY_DECK, SKY_DEPTH, type SkyVoid } from "./skyVoid";

/** Storey height in tiles: a walker is about 1.4 tiles tall, so a storey reads at about 1.5 times that. */
export const FLOOR_H = 1.9;
/** Solid block heights by block kind, in tiles. */
export const BLOCK_H: Record<string, number> = { rock: 1.05, ore: 1.05, soil: 0.9, built: 1.6, seal: 2.4, station: 1.0 };
/** Kinds always drawn as cubes; stations are cubes until they have art, trees, plants and lights are cards. */
export const CUBE_KINDS = new Set(["rock", "ore", "soil", "built", "seal"]);

/** Height of a block cube: placed things that do not block (beds, rugs) stay low. */
export const blockHeight = (def: Block): number => (def.solid ? BLOCK_H[def.kind] ?? 1 : 0.55);

export interface ChunkEnv {
  area: Area;
  heights: OpenHeights;
  /** Layer index of a layer id (unknown ids give a neutral layer). */
  layer(id: string): number;
  /** Tile and block index after edits. */
  tileAt(i: number): number;
  blockAt(i: number): number;
  /** Block definition by block index (index 0 is none). */
  blockDef(b: number): Block | undefined;
  /** District biome of a tile (for rock and fallback ground). */
  biomeAt(x: number, y: number): string;
  /** Whether a block draws as a cube (else as a card). */
  asCube(def: Block): boolean;
  /** Tiles of a raised bridge: open water between stone quays instead of the deck (gates.ts). */
  gap?(i: number): boolean;
  /**
   * Open sky between islands (skyVoid.ts): its tiles get no bed and no water surface, the land
   * around them hangs a rock underside. Absent for every world without open sky.
   */
  sky?: SkyVoid | null;
}

export interface BlockCard {
  /** Tile index. */
  i: number;
  x: number;
  y: number;
  /** Ground height under it. */
  z: number;
  def: Block;
}

export interface ChunkData {
  opaque: ReturnType<Geo["arrays"]>;
  water: ReturnType<Geo["arrays"]> | null;
  cards: BlockCard[];
  /** Bounding box in three coordinates, for culling. */
  box: { x0: number; x1: number; y0: number; y1: number; z0: number; z1: number };
}

/** Lane paint and crossings, precomputed once per area from the road graph. */
export interface Decal {
  /** Quad corners in sim coordinates, counter-clockwise from above. */
  p: [number, number][];
  /** Texture u at each corner (along the paint), v across. */
  uv: [number, number][];
  layer: string;
}

const h01 = (x: number, y: number, s: number): number => {
  let h = Math.imul((x | 0) ^ 0x27d4eb2d, 0x9e3779b1) ^ Math.imul((y | 0) + 0x165667b1, 0x85ebca77) ^ Math.imul(s | 0, 0xc2b2ae3d);
  h ^= h >>> 15;
  h = Math.imul(h, 0x2c1b3c6d);
  h ^= h >>> 12;
  return (h >>> 0) / 4294967296;
};

/** Decals for a road graph: centre lines, lane lines and zebra crossings at junctions. */
/**
 * `painted` says whether an edge gets lane paint and crossings at all (its district's style is a
 * modern one, PAINTED_ROAD_STYLES); absent, every road is painted as before.
 */
export function roadDecals(roads: RoadGraph, painted?: (e: RoadGraph["edges"][number]) => boolean): Decal[] {
  const out: Decal[] = [];
  const deg = new Array(roads.nodes.length).fill(0);
  const wAt = new Array(roads.nodes.length).fill(0);
  for (const e of roads.edges) {
    if (e.kind === "path" || e.kind === "water") continue;
    deg[e.a]++;
    deg[e.b]++;
    wAt[e.a] = Math.max(wAt[e.a], e.w);
    wAt[e.b] = Math.max(wAt[e.b], e.w);
  }
  const strip = (ax: number, ay: number, bx: number, by: number, off: number, hw: number, layer: string, u0: number, period: number) => {
    const len = Math.hypot(bx - ax, by - ay);
    if (len < 0.5) return;
    const ux = (bx - ax) / len, uy = (by - ay) / len;
    const nx = -uy, ny = ux;
    // Pieces of at most 4 tiles so each lands in one chunk.
    for (let s = 0; s < len - 0.01; s += 4) {
      const e = Math.min(len, s + 4);
      const p0x = ax + ux * s + nx * off, p0y = ay + uy * s + ny * off;
      const p1x = ax + ux * e + nx * off, p1y = ay + uy * e + ny * off;
      out.push({
        p: [[p0x - nx * hw, p0y - ny * hw], [p0x + nx * hw, p0y + ny * hw], [p1x + nx * hw, p1y + ny * hw], [p1x - nx * hw, p1y - ny * hw]],
        uv: [[(u0 + s) / period, 0], [(u0 + s) / period, 1], [(u0 + e) / period, 1], [(u0 + e) / period, 0]],
        layer,
      });
    }
  };
  for (const e of roads.edges) {
    if (e.kind === "path" || e.kind === "water") continue;
    if (painted && !painted(e)) continue;
    const a = roads.nodes[e.a]!, b = roads.nodes[e.b]!;
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    if (len < 1) continue;
    const ux = (b.x - a.x) / len, uy = (b.y - a.y) / len;
    // Paint stops short of junctions, where the crossings go.
    const ta = deg[e.a] >= 3 ? wAt[e.a] / 2 + 2.6 : 0.5, tb = deg[e.b] >= 3 ? wAt[e.b] / 2 + 2.6 : 0.5;
    if (len - ta - tb < 1) continue;
    const ax = a.x + ux * ta, ay = a.y + uy * ta, bx = b.x - ux * tb, by = b.y - uy * tb;
    if (e.kind === "avenue") {
      strip(ax, ay, bx, by, -0.14, 0.07, "marking:yellow", 0, 4);
      strip(ax, ay, bx, by, 0.14, 0.07, "marking:yellow", 0, 4);
      strip(ax, ay, bx, by, -e.w / 4, 0.08, "marking:white", 0, 3);
      strip(ax, ay, bx, by, e.w / 4, 0.08, "marking:white", 0, 3);
    } else strip(ax, ay, bx, by, 0, 0.08, "marking:white", 0, 3);
    // Zebra crossings across the road near each busy junction.
    for (const [n, sgn] of [[e.a, 1], [e.b, -1]] as const) {
      if (deg[n] < 3) continue;
      const o = roads.nodes[n]!;
      const d = wAt[n] / 2 + 1.1;
      const cx = o.x + ux * d * sgn, cy = o.y + uy * d * sgn;
      const nx = -uy, ny = ux, hw = e.w / 2 - 0.2, hd = 0.8;
      out.push({
        p: [[cx - nx * hw - ux * hd, cy - ny * hw - uy * hd], [cx + nx * hw - ux * hd, cy + ny * hw - uy * hd], [cx + nx * hw + ux * hd, cy + ny * hw + uy * hd], [cx - nx * hw + ux * hd, cy - ny * hw + uy * hd]],
        uv: [[0, 0], [(hw * 2) / 2.4, 0], [(hw * 2) / 2.4, 1], [0, 1]],
        layer: "zebra",
      });
    }
  }
  return out;
}

/** Facade variant of a building (several looks share one facade slot). */
export const facadeVariant = (b: Building): number => Math.floor(h01(b.rect.x, b.rect.y, 3) * 3);

export function buildChunk(env: ChunkEnv, cx: number, cy: number, buildings: readonly Building[], decals: readonly Decal[]): ChunkData {
  const { area, heights: H } = env;
  const C = area.open?.chunk ?? 32;
  const x0 = cx * C, y0 = cy * C, x1 = Math.min(area.w, x0 + C), y1 = Math.min(area.h, y0 + C);
  const g = new Geo(C * C * 8);
  const wat = new Geo(256);
  const cards: BlockCard[] = [];
  const W = area.w;
  let zlo = Infinity, zhi = -Infinity;
  const span = (z: number) => {
    if (z < zlo) zlo = z;
    if (z > zhi) zhi = z;
  };
  const cornerN = (x: number, y: number): [number, number, number] => {
    const dx = H.c(x - 1, y) - H.c(x + 1, y), dy = H.c(x, y - 1) - H.c(x, y + 1);
    const l = Math.hypot(dx, 2, dy);
    return [dx / l, 2 / l, dy / l];
  };
  const floorLayer = (i: number): number => {
    const fi = area.floor?.[i] ?? 0;
    const key = area.materials[fi]?.key;
    return env.layer(key || `terrain:${env.biomeAt(i % W, Math.floor(i / W))}:floor`);
  };
  const rockLayer = (i: number, x: number, y: number): number => {
    const key = area.materials[area.mat[i] ?? 0]?.key;
    return env.layer(key || `terrain:${env.biomeAt(x, y)}:wall`);
  };
  const cls = (x: number, y: number): number => {
    if (x < 0 || y < 0 || x >= W || y >= area.h) return TC.Rock;
    const i = y * W + x;
    const c = H.cls[i]!;
    if (c === TC.Building || c === TC.Water) return c;
    const b = env.blockAt(i);
    const def = b ? env.blockDef(b) : undefined;
    if (def && def.solid && env.asCube(def) && env.tileAt(i) === Tile.Solid) return TC.Block;
    if (c === TC.Rock && env.tileAt(i) === Tile.Solid) return TC.Rock;
    return TC.Ground;
  };
  // Ground texture repeats: 4 tiles for natural floors, the art's own size otherwise.
  const REP = 4;
  const V = env.sky ?? null;
  const skyRock = (x: number, y: number) => env.layer(`terrain:${env.biomeAt(x, y)}:wall`);
  /**
   * The underside of a land tile over open sky, and its rim walls where it meets the void. Walls
   * follow the rock sides' winding (facing the sky tile); the underside faces down.
   */
  /** How deep a vertex hangs below its ground, 0 at the rim to 1 at the deepest (K.Under's seed). */
  const dep = (top: number, v: number) => Math.min(1, Math.max(0, (top - v) / SKY_DEPTH));
  const hang = (x: number, y: number) => {
    if (!V || V.sky(x, y)) return;
    // A rock or block tile already draws its own side a little below the corner (0.3 and 0.25): the
    // wall starts where that side stops, so the two never share a plane (no z-fighting at the rim).
    const tc = cls(x, y);
    const base = Math.min(H.c(x, y), H.c(x + 1, y), H.c(x, y + 1), H.c(x + 1, y + 1));
    const deck = V.deck[y * W + x] === 1 && tc === TC.Ground;
    const wall = (nx: number, ny: number, ax: number, ay: number, bx: number, by: number) => {
      if (!V.sky(x + nx, y + ny) || env.gap?.((y + ny) * W + x + nx)) return;
      const ca = H.c(ax, ay), cb = H.c(bx, by);
      const ta = tc === TC.Rock ? ca - 0.3 : tc === TC.Block ? base - 0.25 : ca;
      const tb = tc === TC.Rock ? cb - 0.3 : tc === TC.Block ? base - 0.25 : cb;
      const ua = Math.min(V.u(ax, ay), ta - 0.05), ub = Math.min(V.u(bx, by), tb - 0.05);
      const L = skyRock(x, y);
      const ua3 = (ax + ay) / 3, ub3 = (bx + by) / 3;
      g.quad([ax, ua, ay, ua3, -ua / 3, dep(ca, ua)], [bx, ub, by, ub3, -ub / 3, dep(cb, ub)], [bx, tb, by, ub3, -tb / 3, dep(cb, tb)], [ax, ta, ay, ua3, -ta / 3, dep(ca, ta)], L, K.Under, 0);
      span(Math.min(ua, ub));
      // A bridge deck over the void gets a low parapet on its open sides, so it reads as a bridge
      // with nothing under it rather than a strip of road hanging in the air.
      if (deck) {
        const r = RAIL_H;
        g.quad([ax, ca, ay, 0, 0], [bx, cb, by, 1, 0], [bx, cb + r, by, 1, r], [ax, ca + r, ay, 0, r], L, K.Trim, 0);
        span(Math.max(ca, cb) + r);
      }
    };
    wall(0, 1, x, y + 1, x + 1, y + 1);
    wall(1, 0, x + 1, y + 1, x + 1, y);
    wall(0, -1, x + 1, y, x, y);
    wall(-1, 0, x, y, x, y + 1);
    if (!V.hangs(x, y)) return;
    const u00 = V.u(x, y), u10 = V.u(x + 1, y), u01 = V.u(x, y + 1), u11 = V.u(x + 1, y + 1);
    const d00 = dep(H.c(x, y), u00), d10 = dep(H.c(x + 1, y), u10), d01 = dep(H.c(x, y + 1), u01), d11 = dep(H.c(x + 1, y + 1), u11);
    g.quad([x, u00, y, x / 3, y / 3, d00], [x + 1, u10, y, (x + 1) / 3, y / 3, d10], [x + 1, u11, y + 1, (x + 1) / 3, (y + 1) / 3, d11], [x, u01, y + 1, x / 3, (y + 1) / 3, d01], skyRock(x, y), K.Under, 0);
    span(Math.min(u00, u10, u01, u11));
  };

  for (let y = y0; y < y1; y++)
    for (let x = x0; x < x1; x++) {
      const i = y * W + x;
      const c = cls(x, y);
      // Open sky: nothing at all on the tile; the land around it hangs its underside into it.
      if (V && V.mask[i]) continue;
      if (V && !env.gap?.(i)) hang(x, y);
      if (c === TC.Building) continue;
      const h00 = H.c(x, y), h10 = H.c(x + 1, y), h01 = H.c(x, y + 1), h11 = H.c(x + 1, y + 1);
      if (V && env.gap?.(i)) {
        // A raised bridge over open sky: the deck ends show their thickness into the gap, and the
        // void shows through it (no quay floor, no water).
        const gapAt = (tx: number, ty: number) => tx >= 0 && ty >= 0 && tx < W && ty < area.h && !!env.gap?.(ty * W + tx);
        const L = skyRock(x, y);
        const end = (nx: number, ny: number, ax: number, ay: number, bx: number, by: number) => {
          if (gapAt(x + nx, y + ny) || V.sky(x + nx, y + ny)) return;
          const ta = H.c(ax, ay), tb = H.c(bx, by);
          const ua = V.u(ax, ay), ub = V.u(bx, by);
          const la = Number.isNaN(ua) ? ta - SKY_DECK : ua, lb = Number.isNaN(ub) ? tb - SKY_DECK : ub;
          g.quad([bx, lb, by, 0, 0], [ax, la, ay, 1, 0], [ax, ta, ay, 1, (ta - la) / 2], [bx, tb, by, 0, (tb - lb) / 2], L, K.Rock, 0);
          span(Math.min(la, lb));
        };
        end(0, 1, x, y + 1, x + 1, y + 1);
        end(1, 0, x + 1, y + 1, x + 1, y);
        end(0, -1, x + 1, y, x, y);
        end(-1, 0, x, y, x, y + 1);
        continue;
      }
      if (env.gap?.(i)) {
        // A raised bridge: the deck is up, so the gap shows water below stone quay walls.
        const lo = Math.min(h00, h10, h01, h11) - 1.1;
        const L = rockLayer(i, x, y);
        const gapAt = (tx: number, ty: number) => tx >= 0 && ty >= 0 && tx < W && ty < area.h && !!env.gap?.(ty * W + tx);
        const wall = (nx: number, ny: number, ax: number, ay: number, bx: number, by: number, ta: number, tb: number) => {
          if (gapAt(x + nx, y + ny)) return;
          // Facing into the gap (toward this tile's centre).
          g.quad([bx, lo, by, 0, 0], [ax, lo, ay, 1, 0], [ax, ta, ay, 1, (ta - lo) / 2], [bx, tb, by, 0, (tb - lo) / 2], L, K.Rock, 0);
        };
        wall(0, 1, x, y + 1, x + 1, y + 1, h01, h11);
        wall(1, 0, x + 1, y + 1, x + 1, y, h11, h10);
        wall(0, -1, x + 1, y, x, y, h10, h00);
        wall(-1, 0, x, y, x, y + 1, h00, h01);
        g.quad([x, lo - 0.4, y, 0, 0], [x, lo - 0.4, y + 1, 0, 1], [x + 1, lo - 0.4, y + 1, 1, 1], [x + 1, lo - 0.4, y, 1, 0], L, K.Rock, 0);
        const s = lo + 0.55;
        wat.quad([x, s, y, 0.5, 0], [x, s, y + 1, 0.5, 0], [x + 1, s, y + 1, 0.5, 0], [x + 1, s, y, 0.5, 0], 0, 0, 0);
        span(lo - 0.4);
        continue;
      }
      if (c === TC.Rock) {
        // Cliff or border rock: a raised, slightly ragged box with walls where it meets lower ground.
        const L = rockLayer(i, x, y);
        // Tops live on corners (highest rock tile touching each corner), so neighbouring rocks meet without gaps.
        const top = (cx2: number, cy2: number) => {
          let hi = H.c(cx2, cy2);
          for (let dy = -1; dy <= 0; dy++)
            for (let dx = -1; dx <= 0; dx++) {
              const tx = cx2 + dx, ty = cy2 + dy;
              if (tx >= 0 && ty >= 0 && tx < W && ty < area.h && H.cls[ty * W + tx] === TC.Rock) hi = Math.max(hi, H.tile[ty * W + tx]!);
            }
          return hi + 1.1 + h01f(cx2, cy2) * 0.9;
        };
        const t00 = top(x, y), t10 = top(x + 1, y), t01 = top(x, y + 1), t11 = top(x + 1, y + 1);
        g.quad([x, t00, y, x / 3, y / 3], [x, t01, y + 1, x / 3, (y + 1) / 3], [x + 1, t11, y + 1, (x + 1) / 3, (y + 1) / 3], [x + 1, t10, y, (x + 1) / 3, y / 3], L, K.Rock, 0);
        span(t00);
        const side = (nx: number, ny: number, ax: number, ay: number, bx: number, by: number, ta: number, tb: number, ba: number, bb: number) => {
          if (cls(x + nx, y + ny) === TC.Rock) return;
          const ua = (ax + ay) / 3, ub = (bx + by) / 3;
          g.quad([ax, ba - 0.3, ay, ua, -ba / 3], [bx, bb - 0.3, by, ub, -bb / 3], [bx, tb, by, ub, -tb / 3], [ax, ta, ay, ua, -ta / 3], L, K.Rock, 0);
          span(Math.min(ba, bb) - 0.3);
        };
        side(0, 1, x, y + 1, x + 1, y + 1, t01, t11, h01, h11);
        side(1, 0, x + 1, y + 1, x + 1, y, t11, t10, h11, h10);
        side(0, -1, x + 1, y, x, y, t10, t00, h10, h00);
        side(-1, 0, x, y, x, y + 1, t00, t01, h00, h01);
        continue;
      }
      // Ground (or a water bed): smooth normals from the corner heights.
      // Water beds take the tile's own floor, so banks slope down as grass or sand rather than a dark wall.
      const L = floorLayer(i);
      const n00 = cornerN(x, y), n10 = cornerN(x + 1, y), n01 = cornerN(x, y + 1), n11 = cornerN(x + 1, y + 1);
      g.quadSmooth(
        [x, h00, y, x / REP, y / REP, ...n00],
        [x, h01, y + 1, x / REP, (y + 1) / REP, ...n01],
        [x + 1, h11, y + 1, (x + 1) / REP, (y + 1) / REP, ...n11],
        [x + 1, h10, y, (x + 1) / REP, y / REP, ...n10],
        L, K.Ground, 0,
      );
      span(h00);
      if (c === TC.Water) {
        const s = H.waterAt(x, y);
        // u carries the distance to the shore at each corner (0 at the bank, 1 four tiles out) for the
        // water shader's depth tint and shore foam.
        const sh = (qx: number, qy: number) => shoreAt(H, qx, qy);
        wat.quad([x, s, y, sh(x, y), 0], [x, s, y + 1, sh(x, y + 1), 0], [x + 1, s, y + 1, sh(x + 1, y + 1), 0], [x + 1, s, y, sh(x + 1, y), 0], 0, 0, 0);
        span(s);
        continue;
      }
      const b = env.blockAt(i);
      const def = b ? env.blockDef(b) : undefined;
      if (!def) continue;
      if (env.asCube(def)) cube(g, env, x, y, def, cls, span);
      else cards.push({ i, x: x + 0.5, y: y + 0.5, z: H.at(x + 0.5, y + 0.5), def });
    }

  // A building belongs to the chunk of its centre but may reach into its neighbours, whose ground
  // leaves its tiles to it: the chunk's culling box must cover the whole footprint, or the building
  // (and the floor under it) is culled while the neighbour shows a hole to the sky where it stood.
  let bx0 = x0, bx1 = x1, by0 = y0, by1 = y1;
  for (const b of buildings) {
    building(g, env, b, span);
    bx0 = Math.min(bx0, b.rect.x - 1);
    by0 = Math.min(by0, b.rect.y - 1);
    bx1 = Math.max(bx1, b.rect.x + b.rect.w + 1);
    by1 = Math.max(by1, b.rect.y + b.rect.h + 1);
  }

  for (const d of decals) {
    for (const [px, py] of d.p) {
      bx0 = Math.min(bx0, px);
      bx1 = Math.max(bx1, px);
      by0 = Math.min(by0, py);
      by1 = Math.max(by1, py);
    }
    const q = d.p.map(([px, py], k) => [px, H.at(px, py) + 0.035, py, d.uv[k]![0], d.uv[k]![1]]);
    g.quad(q[0]!, q[1]!, q[2]!, q[3]!, env.layer(d.layer), K.Decal, 0);
  }

  return {
    opaque: g.arrays(),
    water: wat.n ? wat.arrays() : null,
    cards,
    box: { x0: bx0, x1: bx1, y0: by0, y1: by1, z0: Number.isFinite(zlo) ? zlo : 0, z1: Number.isFinite(zhi) ? zhi : 1 },
  };
}

/** Tiles of open water over which the shore shading fades out. */
export const SHORE_TILES = 4;

/**
 * Distance from a tile corner to the nearest tile that is not water, as 0 (on the bank) to 1
 * (SHORE_TILES or more out). Outside the area counts as water (the sea runs on into the skirt).
 */
export function shoreAt(H: OpenHeights, cx: number, cy: number): number {
  const R = SHORE_TILES;
  let best = R;
  for (let ty = cy - R - 1; ty <= cy + R; ty++)
    for (let tx = cx - R - 1; tx <= cx + R; tx++) {
      if (tx < 0 || ty < 0 || tx >= H.w || ty >= H.h || H.cls[ty * H.w + tx] === TC.Water) continue;
      const dx = Math.max(tx - cx, cx - (tx + 1), 0), dy = Math.max(ty - cy, cy - (ty + 1), 0);
      const d = Math.hypot(dx, dy);
      if (d < best) best = d;
    }
  return best / R;
}

/** Per-corner jitter shared by neighbouring rocks, in [-0.5, 0.5]. */
const h01f = (x: number, y: number): number => h01(x, y, 17) - 0.5;

function cube(g: Geo, env: ChunkEnv, x: number, y: number, def: Block, cls: (x: number, y: number) => number, span: (z: number) => void): void {
  const H = env.heights;
  const L = env.layer(`block:${def.id}`);
  const kind = def.light ? K.Glow : K.Rock;
  const hgt = blockHeight(def);
  const natural = def.kind === "rock" || def.kind === "ore" || def.kind === "soil";
  const base = Math.min(H.c(x, y), H.c(x + 1, y), H.c(x, y + 1), H.c(x + 1, y + 1));
  // Natural rock is ragged and shares corners with its neighbours; built blocks are true cubes.
  const top = (cx: number, cy: number) => base + hgt + (natural ? h01f(cx, cy) * 0.35 : 0);
  const inset = natural ? 0 : 0.02;
  const ax = x + inset, bx = x + 1 - inset, ay = y + inset, by = y + 1 - inset;
  const t00 = top(x, y), t10 = top(x + 1, y), t01 = top(x, y + 1), t11 = top(x + 1, y + 1);
  // Natural blocks show half their art per face, offset by position, so stones and ore read at block
  // size (the whole image on one face shrinks to a flat average in the distance) and neighbours differ.
  const S = natural ? 0.5 : 1;
  const u0 = natural ? (x & 1) * 0.5 : 0, v0 = natural ? (y & 1) * 0.5 : 0;
  g.quad([ax, t00, ay, u0, v0], [ax, t01, by, u0, v0 + S], [bx, t11, by, u0 + S, v0 + S], [bx, t10, ay, u0 + S, v0], L, kind, 0);
  span(Math.max(t00, t10, t01, t11));
  const bot = base - 0.25;
  const side = (nx: number, ny: number, pax: number, pay: number, pbx: number, pby: number, ta: number, tb: number) => {
    // A neighbouring cube of the same height hides this face.
    if (natural && cls(x + nx, y + ny) === TC.Block) return;
    g.quad([pax, bot, pay, u0, v0 + S], [pbx, bot, pby, u0 + S, v0 + S], [pbx, tb, pby, u0 + S, v0 + S - (S * (tb - bot)) / hgt], [pax, ta, pay, u0, v0 + S - (S * (ta - bot)) / hgt], L, kind, 0);
  };
  side(0, 1, ax, by, bx, by, t01, t11);
  side(1, 0, bx, by, bx, ay, t11, t10);
  side(0, -1, bx, ay, ax, ay, t10, t00);
  side(-1, 0, ax, ay, ax, by, t00, t01);
  span(bot);
}

/** Biomes of sheds, warehouses, works and ruins: no lit windows where their art shows none. */
const UNLIT_BIOMES = new Set(["factory", "harbor", "lab", "volcano", "cave", "ruins"]);

/** Storeys from which a building lights at night as an office tower, floor by floor. */
export const TOWER_FLOORS = 7;

/** Whether a building is lived or shopped in, so its windows light at night even if its art has no glass. */
export const litWithoutGlass = (b: Building): boolean => !b.facade.startsWith("prop:") && !UNLIT_BIOMES.has(b.facade.split(":")[1] ?? "");

/** Biomes whose buildings are flat-roofed blocks whatever their height (towers, warehouses, sheds). */
const FLAT_BIOMES = new Set(["downtown", "factory", "harbor", "lab", "city"]);

/**
 * Rise of a building's pitched roof above its walls, 0 for a flat roof with a parapet. Low
 * buildings outside the city centre (houses in the suburbs, cottages, barns) get hipped roofs;
 * a flat-topped box with a parapet reads as a bunker at that size.
 */
export function roofRise(b: Building): number {
  const biome = b.facade.split(":")[1] ?? "";
  // A roof the player can walk on is flat with a parapet (X1, D2), whatever the district.
  if (b.floors > 2 || FLAT_BIOMES.has(biome) || b.walkRoof) return 0;
  return Math.min(b.rect.w, b.rect.h) * 0.42 + 0.3;
}

function building(g: Geo, env: ChunkEnv, b: Building, span: (z: number) => void): void {
  const H = env.heights;
  const { x, y, w, h } = b.rect;
  const { lo, hi } = H.range(x, y, w, h);
  const seed = Math.floor(h01(x, y, 5) * 997);
  const facade = env.layer(`facade:${b.facade}:${facadeVariant(b)}`);
  const roof = env.layer(b.roof);
  const trim = env.layer("trim");
  const top = hi + Math.max(1, b.floors) * FLOOR_H;
  const x0 = x, x1 = x + w, z0 = y, z1 = y + h;
  // Homes and shops light a window rhythm of their own at night when their art shows no glass (1.25);
  // towers light whole office floors, split into panes (1.4).
  const fk = K.Facade + (b.floors >= TOWER_FLOORS ? 0.4 : litWithoutGlass(b) ? 0.25 : 0);
  // A floor inside the walls: hidden while the building stands, it is what a cut-away building shows.
  g.quad([x0, lo + 0.02, z0, 0, 0], [x0, lo + 0.02, z1, 0, h / 2], [x1, lo + 0.02, z1, w / 2, h / 2], [x1, lo + 0.02, z0, w / 2, 0], trim, K.Floor, seed);
  // Walls go around counter-clockwise from above: south, east, north, west.
  const ring: [number, number][] = [[x0, z1], [x1, z1], [x1, z0], [x0, z0], [x0, z1]];
  let along = 0;
  for (let k = 0; k < 4; k++) {
    const [ax, az] = ring[k]!, [bx, bz] = ring[k + 1]!;
    const len = Math.hypot(bx - ax, bz - az);
    const u0 = along / FACADE_W, u1 = (along + len) / FACADE_W;
    // Plinth from below ground to the first storey, then the storeys (v counts storeys down from the top of the image).
    g.quad([ax, lo - 0.6, az, u0 * 2, 0], [bx, lo - 0.6, bz, u1 * 2, 0], [bx, hi, bz, u1 * 2, 0.3], [ax, hi, az, u0 * 2, 0.3], trim, K.Trim, seed);
    g.quad([ax, hi, az, u0, 0], [bx, hi, bz, u1, 0], [bx, top, bz, u1, -b.floors], [ax, top, az, u0, -b.floors], facade, fk, seed);
    along += len;
  }
  const rise = roofRise(b);
  if (rise > 0) {
    hipRoof(g, x0, z0, x1, z1, top, rise, roof, trim, seed);
    span(lo - 0.6);
    span(top + rise);
    return;
  }
  // Cornice band, parapet and roof.
  const o = 0.14, ct = top + 0.42, rt = top + 0.12, ins = 0.3;
  const out: [number, number][] = [[x0 - o, z1 + o], [x1 + o, z1 + o], [x1 + o, z0 - o], [x0 - o, z0 - o], [x0 - o, z1 + o]];
  for (let k = 0; k < 4; k++) {
    const [ax, az] = out[k]!, [bx, bz] = out[k + 1]!;
    const len = Math.hypot(bx - ax, bz - az) / 2;
    g.quad([ax, top - 0.2, az, 0, 0], [bx, top - 0.2, bz, len, 0], [bx, ct, bz, len, 0.3], [ax, ct, az, 0, 0.3], trim, K.Trim, seed);
  }
  // Underside of the cornice overhang.
  g.quad([x0 - o, top - 0.2, z0 - o, 0, 0], [x1 + o, top - 0.2, z0 - o, 1, 0], [x1 + o, top - 0.2, z1 + o, 1, 1], [x0 - o, top - 0.2, z1 + o, 0, 1], trim, K.Trim, seed);
  // Parapet top ring (four strips), inner walls, and the roof surface.
  const ix0 = x0 + ins, ix1 = x1 - ins, iz0 = z0 + ins, iz1 = z1 - ins;
  const rim: [number[], number[], number[], number[]][] = [
    [[x0 - o, ct, z1 + o], [x1 + o, ct, z1 + o], [ix1, ct, iz1], [ix0, ct, iz1]],
    [[x1 + o, ct, z1 + o], [x1 + o, ct, z0 - o], [ix1, ct, iz0], [ix1, ct, iz1]],
    [[x1 + o, ct, z0 - o], [x0 - o, ct, z0 - o], [ix0, ct, iz0], [ix1, ct, iz0]],
    [[x0 - o, ct, z0 - o], [x0 - o, ct, z1 + o], [ix0, ct, iz1], [ix0, ct, iz0]],
  ];
  for (const [a, bb, c, d] of rim) g.quad([...d, 0, 0], [...a, 0, 0.2], [...bb, 1, 0.2], [...c, 1, 0], trim, K.Trim, seed);
  const inner: [number, number][] = [[ix0, iz1], [ix0, iz0], [ix1, iz0], [ix1, iz1], [ix0, iz1]];
  for (let k = 0; k < 4; k++) {
    const [ax, az] = inner[k]!, [bx, bz] = inner[k + 1]!;
    const len = Math.hypot(bx - ax, bz - az) / 2;
    g.quad([ax, rt, az, 0, 0], [bx, rt, bz, len, 0], [bx, ct, bz, len, 0.2], [ax, ct, az, 0, 0.2], trim, K.Trim, seed);
  }
  // Roof art repeats every 2.5 tiles: tiles and gravel at a believable size from the street camera.
  const RR = 2.5;
  g.quad([ix0, rt, iz0, ix0 / RR, iz0 / RR], [ix0, rt, iz1, ix0 / RR, iz1 / RR], [ix1, rt, iz1, ix1 / RR, iz1 / RR], [ix1, rt, iz0, ix1 / RR, iz0 / RR], roof, K.Roof, seed);
  // Roof boxes (stair houses, plant rooms, tanks) break up the skyline of bigger buildings.
  // A walkable roof keeps its deck clear: the exploration layer adds its own vents and tanks.
  if (b.floors >= 3 && w * h >= 24 && !b.walkRoof) {
    const n = 1 + Math.floor(h01(x, y, 9) * 2);
    for (let k = 0; k < n; k++) {
      const bw = 1.2 + h01(x + k, y, 11) * 1.8, bd = 1.2 + h01(x, y + k, 13) * 1.6, bh = 0.8 + h01(x + k, y + k, 15) * 1.2;
      const bx0 = ix0 + 0.3 + h01(x, y, 17 + k) * Math.max(0, ix1 - ix0 - bw - 0.6), bz0 = iz0 + 0.3 + h01(x, y, 19 + k) * Math.max(0, iz1 - iz0 - bd - 0.6);
      box(g, bx0, bz0, Math.min(bw, ix1 - bx0 - 0.1), Math.min(bd, iz1 - bz0 - 0.1), rt, rt + bh, trim, seed);
      span(rt + bh);
    }
  }
  span(lo - 0.6);
  span(ct);
}

/**
 * A hipped roof over a rectangle: eaves overhanging the walls, a ridge along the long side
 * (a pyramid on a square), a fascia band under the eaves. Roof art runs up the slopes.
 */
function hipRoof(g: Geo, x0: number, z0: number, x1: number, z1: number, top: number, rise: number, roof: number, trim: number, seed: number): void {
  const o = 0.3;
  const ex0 = x0 - o, ex1 = x1 + o, ez0 = z0 - o, ez1 = z1 + o;
  const w = ex1 - ex0, d = ez1 - ez0;
  const along = w >= d;
  const half = (along ? d : w) / 2;
  const cx = (ex0 + ex1) / 2, cz = (ez0 + ez1) / 2;
  const rt = top + rise;
  // Ridge ends.
  const ra = along ? [ex0 + half, rt, cz] : [cx, rt, ez0 + half];
  const rb = along ? [ex1 - half, rt, cz] : [cx, rt, ez1 - half];
  const slope = Math.hypot(half, rise);
  const RR = 2.5;
  // Long faces as quads (counter-clockwise from outside), short faces as triangles (a degenerate quad).
  if (along) {
    // South (+z) and north (-z).
    g.quad([ex0, top, ez1, 0, 0], [ex1, top, ez1, w / RR, 0], [rb[0]!, rt, cz, (rb[0]! - ex0) / RR, slope / RR], [ra[0]!, rt, cz, (ra[0]! - ex0) / RR, slope / RR], roof, K.Roof, seed);
    g.quad([ex1, top, ez0, 0, 0], [ex0, top, ez0, w / RR, 0], [ra[0]!, rt, cz, (ex1 - ra[0]!) / RR, slope / RR], [rb[0]!, rt, cz, (ex1 - rb[0]!) / RR, slope / RR], roof, K.Roof, seed);
    g.quad([ex1, top, ez1, 0, 0], [ex1, top, ez0, d / RR, 0], [rb[0]!, rt, cz, half / RR, slope / RR], [rb[0]!, rt, cz, half / RR, slope / RR], roof, K.Roof, seed);
    g.quad([ex0, top, ez0, 0, 0], [ex0, top, ez1, d / RR, 0], [ra[0]!, rt, cz, half / RR, slope / RR], [ra[0]!, rt, cz, half / RR, slope / RR], roof, K.Roof, seed);
  } else {
    // East (+x) and west (-x) long faces.
    g.quad([ex1, top, ez1, 0, 0], [ex1, top, ez0, d / RR, 0], [cx, rt, ra[2]!, (ez1 - ra[2]!) / RR, slope / RR], [cx, rt, rb[2]!, (ez1 - rb[2]!) / RR, slope / RR], roof, K.Roof, seed);
    g.quad([ex0, top, ez0, 0, 0], [ex0, top, ez1, d / RR, 0], [cx, rt, rb[2]!, (rb[2]! - ez0) / RR, slope / RR], [cx, rt, ra[2]!, (ra[2]! - ez0) / RR, slope / RR], roof, K.Roof, seed);
    g.quad([ex0, top, ez1, 0, 0], [ex1, top, ez1, w / RR, 0], [cx, rt, rb[2]!, half / RR, slope / RR], [cx, rt, rb[2]!, half / RR, slope / RR], roof, K.Roof, seed);
    g.quad([ex1, top, ez0, 0, 0], [ex0, top, ez0, w / RR, 0], [cx, rt, ra[2]!, half / RR, slope / RR], [cx, rt, ra[2]!, half / RR, slope / RR], roof, K.Roof, seed);
  }
  // Fascia under the eaves and the soffit closing the overhang.
  const ring: [number, number][] = [[ex0, ez1], [ex1, ez1], [ex1, ez0], [ex0, ez0], [ex0, ez1]];
  for (let k = 0; k < 4; k++) {
    const [ax, az] = ring[k]!, [bx, bz] = ring[k + 1]!;
    const len = Math.hypot(bx - ax, bz - az) / 2;
    g.quad([ax, top - 0.22, az, 0, 0], [bx, top - 0.22, bz, len, 0], [bx, top, bz, len, 0.2], [ax, top, az, 0, 0.2], trim, K.Trim, seed);
  }
  g.quad([ex0, top - 0.22, ez0, 0, 0], [ex1, top - 0.22, ez0, 1, 0], [ex1, top - 0.22, ez1, 1, 1], [ex0, top - 0.22, ez1, 0, 1], trim, K.Trim, seed);
}

/** An axis-aligned box with trim on all five visible faces. */
function box(g: Geo, x: number, z: number, w: number, d: number, y0: number, y1: number, layer: number, seed: number): void {
  if (w <= 0.1 || d <= 0.1) return;
  const x1 = x + w, z1 = z + d;
  const ring: [number, number][] = [[x, z1], [x1, z1], [x1, z], [x, z], [x, z1]];
  for (let k = 0; k < 4; k++) {
    const [ax, az] = ring[k]!, [bx, bz] = ring[k + 1]!;
    const len = Math.hypot(bx - ax, bz - az) / 2;
    g.quad([ax, y0, az, 0, 0], [bx, y0, bz, len, 0], [bx, y1, bz, len, (y1 - y0) / 2], [ax, y1, az, 0, (y1 - y0) / 2], layer, K.Trim, seed);
  }
  g.quad([x, y1, z, 0, 0], [x, y1, z1, 0, d / 2], [x1, y1, z1, w / 2, d / 2], [x1, y1, z, w / 2, 0], layer, K.Trim, seed);
}
