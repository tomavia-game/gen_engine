/**
 * A block layer for the open core's hand-built test world (`openTestWorld`), until the
 * real generator (W1, packages/worldgen/src/open) lands: natural blocks scattered on free
 * ground of their districts at BLOCKS.density[abundance], and every district behind a
 * `tool` gate walled in (three tiles thick) with one crossing of the matching seal block.
 * Not a generator: no clusters, no supply pass. Tests only.
 */
import { BLOCKS, Tile, districtAt, type Area, type Block, type BuiltWorld, type GameSpec } from "@gen/spec";
import { blockIds } from "./data";

function rng(seed: number): () => number {
  let s = seed | 0 || 1;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface LayerOptions {
  /** Multiply every block's density (default 1). */
  density?: number;
  /** Wall in districts behind tool gates (default true). */
  seals?: boolean;
}

/** Add a block layer to a test world in place and return it. */
export function withBlocks(spec: GameSpec, world: BuiltWorld, seed = 1, opts: LayerOptions = {}): BuiltWorld {
  const area = Object.values(world.areas).find((a) => a.open);
  if (!area?.open) throw new Error("withBlocks: world has no open area");
  const ids = blockIds(spec, undefined);
  world.blocks = [...ids];
  const index = new Map(ids.map((id, i) => [id, i] as const));
  const W = area.w;
  const H = area.h;
  const block = area.open.block;
  const clear = clearMask(area);
  const rand = rng(seed * 104729 + 7);
  const mul = opts.density ?? 1;

  if (opts.seals !== false) seal(spec, area, index, clear);

  for (const b of spec.blocks ?? []) {
    if (!b.abundance || !b.regions.length) continue;
    const p = Math.min(0.5, BLOCKS.density[Math.min(5, b.abundance)]! * mul);
    const idx = index.get(b.id)!;
    for (let y = 5; y < H - 5; y++) {
      for (let x = 5; x < W - 5; x++) {
        const c = y * W + x;
        if (block[c] || area.tiles[c] !== Tile.Empty || clear[c]) continue;
        if (!b.regions.includes(districtAt(area, x + 0.5, y + 0.5))) continue;
        if (rand() >= p) continue;
        put(area, c, b, idx);
      }
    }
  }
  return world;
}

function put(area: Area, c: number, b: Block, idx: number): void {
  area.open!.block[c] = idx;
  if (b.solid) area.tiles[c] = Tile.Solid;
}

/** Roads, POI clearings, spawns, anchors and exits stay free of blocks. */
function clearMask(area: Area): Uint8Array {
  const W = area.w;
  const m = new Uint8Array(W * area.h);
  const disc = (x: number, y: number, r: number) => {
    for (let yy = Math.floor(y - r); yy <= Math.ceil(y + r); yy++)
      for (let xx = Math.floor(x - r); xx <= Math.ceil(x + r); xx++) {
        if (xx < 0 || yy < 0 || xx >= W || yy >= area.h) continue;
        if ((xx + 0.5 - x) ** 2 + (yy + 0.5 - y) ** 2 <= r * r) m[yy * W + xx] = 1;
      }
  };
  const o = area.open!;
  for (const e of o.roads.edges) {
    const p = o.roads.nodes[e.a]!;
    const q = o.roads.nodes[e.b]!;
    const n = Math.max(1, Math.ceil(Math.sqrt((q.x - p.x) ** 2 + (q.y - p.y) ** 2) * 2));
    for (let i = 0; i <= n; i++) disc(p.x + ((q.x - p.x) * i) / n, p.y + ((q.y - p.y) * i) / n, e.w / 2 + 1);
  }
  for (const poi of o.pois) disc(poi.x, poi.y, 6);
  for (const s of area.spawns) disc(s.x, s.y, 1.5);
  for (const k of Object.keys(area.anchors)) disc(area.anchors[k]!.x, area.anchors[k]!.y, 3);
  for (const ex of area.exits) disc(ex.rect.x + ex.rect.w / 2, ex.rect.y + ex.rect.h / 2, 2);
  return m;
}

/**
 * Wall in each district entered through a tool gate: a 3-thick ring of solid rock just
 * inside its rectangle, with a 3 x 3 crossing of the matching seal block in the middle of
 * the side that faces an open neighbour (the gate's own district when it touches it).
 */
function seal(spec: GameSpec, area: Area, index: Map<string, number>, clear: Uint8Array): void {
  const o = area.open!;
  const W = area.w;
  const sealed = new Map<string, { from: string; block: Block }>();
  for (const r of spec.regions) {
    for (const c of r.connections) {
      if (c.gate?.kind !== "tool") continue;
      const b = (spec.blocks ?? []).find((x) => x.kind === "seal" && x.tool === c.gate!.ref && (x.tier ?? 0) === c.gate!.n);
      if (b) sealed.set(c.to, { from: r.id, block: b });
    }
  }
  for (const [region, { from, block }] of sealed) {
    const d = o.districts.find((x) => x.regionId === region);
    if (!d) continue;
    const { x: rx, y: ry, w: rw, h: rh } = d.rect;
    const x0 = Math.max(4, rx);
    const y0 = Math.max(4, ry);
    const x1 = Math.min(W - 5, rx + rw - 1);
    const y1 = Math.min(area.h - 5, ry + rh - 1);
    for (let y = y0; y <= y1; y++)
      for (let x = x0; x <= x1; x++) {
        if (x - x0 < 3 || x1 - x < 3 || y - y0 < 3 || y1 - y < 3) {
          area.tiles[y * W + x] = Tile.Solid;
          o.block[y * W + x] = 0;
        }
      }
    // The crossing side: outside it lies the gate's district, else an unsealed one.
    const mx = Math.floor((x0 + x1) / 2);
    const my = Math.floor((y0 + y1) / 2);
    const sides = [
      { x: mx, y: y0, ox: 0, oy: -1 },
      { x: x1, y: my, ox: 1, oy: 0 },
      { x: mx, y: y1, ox: 0, oy: 1 },
      { x: x0, y: my, ox: -1, oy: 0 },
    ];
    const outside = (s: (typeof sides)[number]) => districtAt(area, s.x + s.ox * 4 + 0.5, s.y + s.oy * 4 + 0.5);
    const side =
      sides.find((s) => outside(s) === from) ?? sides.find((s) => !sealed.has(outside(s)) && outside(s) !== region) ?? sides[0]!;
    const idx = index.get(block.id)!;
    for (let k = -1; k <= 1; k++) {
      for (let t = 0; t < 3; t++) {
        // t steps inward from the outer edge of the ring.
        const x = side.ox ? side.x - side.ox * t : side.x + k;
        const y = side.oy ? side.y - side.oy * t : side.y + k;
        put(area, y * W + x, block, idx);
        clear[y * W + x] = 1;
      }
      // Keep the approach on both sides open.
      for (let t = 1; t <= 4; t++) {
        for (const sgn of [1, -1]) {
          const base = sgn > 0 ? t : 2 + t;
          const x = side.ox ? side.x + side.ox * (sgn > 0 ? base : -base) : side.x + k;
          const y = side.oy ? side.y + side.oy * (sgn > 0 ? base : -base) : side.y + k;
          const c = y * W + x;
          if (x > 4 && y > 4 && x < W - 5 && y < area.h - 5 && !o.block[c]) {
            area.tiles[c] = Tile.Empty;
            clear[c] = 1;
          }
        }
      }
    }
  }
}

/** The crossing cells (seal blocks) of a sealed district in a world from `withBlocks`. */
export function sealCells(world: BuiltWorld, sealBlock: string): number[] {
  const area = Object.values(world.areas).find((a) => a.open)!;
  const idx = world.blocks!.indexOf(sealBlock);
  const out: number[] = [];
  area.open!.block.forEach((b, i) => b === idx && out.push(i));
  return out;
}
