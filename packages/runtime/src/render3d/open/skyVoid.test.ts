/**
 * Open sky between floating islands (assets/skyFloor.ts, skyVoid.ts): built from
 * the real generator, a sky-islands world draws no water on its channel and hangs
 * rock undersides and bridge decks instead; the same world with a sea biome, and
 * both reference fixtures, draw exactly what they drew before (golden hashes of
 * the chunk geometry, recorded from the renderer before open sky existed).
 */
import { describe, expect, it } from "vitest";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import { Tile, type Area, type BuiltWorld, type GameSpec, type SimEvent } from "@gen/spec";
import { buildWorld } from "@gen/worldgen";
import { skyMask, skyTest } from "../../assets/skyFloor";
import { mockOpenState, mockOpenWorld } from "../../render2d/open/mock";
import { addFleshMock } from "../../render2d/open/flesh2d/mock";
import { emptyPlan, planFlesh } from "../../render2d/open/flesh2d/plan";
import { fleshEvent, type FleshFx } from "../../render2d/open/flesh2d/events";
import { classifyArea, Cell } from "../../render2d/open/classify";
import { chunkPixels, paletteFor } from "../../ui/open/geo";
import { buildChunk, CUBE_KINDS, type ChunkEnv } from "./chunk";
import { OpenHeights } from "./heights";
import { SKY_LIP, SkyVoid } from "./skyVoid";

function islands(spec: GameSpec, patch: (s: GameSpec) => void = () => {}): GameSpec {
  const s = structuredClone(spec);
  s.open!.layout = "islands";
  patch(s);
  return s;
}

/** Like stream K's "sky_vale" probe (packages/worldgen/src/open/islands.test.ts). */
const SKY = islands(OPEN_FIXTURES.open_sundered_vale!, (s) => {
  s.open!.size = "L";
  s.regions.find((r) => r.id === "greenhollow")!.biome = "sky_islands";
});
const SEA = islands(OPEN_FIXTURES.open_sundered_vale!);

const built = new Map<GameSpec, BuiltWorld>();
const world = (spec: GameSpec) => built.get(spec) ?? built.set(spec, buildWorld(spec, 1)).get(spec)!;

function env(spec: GameSpec, withSky: boolean): ChunkEnv {
  const w = world(spec);
  const area = w.areas.open!;
  const defs = (w.blocks ?? []).map((id) => spec.blocks?.find((b) => b.id === id));
  const heights = new OpenHeights(area, (i) => !!defs[area.open!.block[i]!]?.solid);
  const e: ChunkEnv = {
    area,
    heights,
    layer: (id) => (id.endsWith(":wall") ? 7 : id.endsWith(":sky") ? 99 : 1),
    tileAt: (i) => area.tiles[i]!,
    blockAt: (i) => area.open!.block[i]!,
    blockDef: (b) => defs[b],
    biomeAt: () => area.biome,
    asCube: (d) => CUBE_KINDS.has(d.kind),
  };
  if (withSky) e.sky = SkyVoid.of(area, heights);
  return e;
}

function chunks(e: ChunkEnv) {
  const C = e.area.open!.chunk;
  const out = [];
  for (let cy = 0; cy < Math.ceil(e.area.h / C); cy++)
    for (let cx = 0; cx < Math.ceil(e.area.w / C); cx++) out.push(buildChunk(e, cx, cy, [], []));
  return out;
}

/** FNV hash of every chunk's opaque and water positions, layers and kinds (rounded). */
function geoHash(e: ChunkEnv): string {
  let h = 0x811c9dc5;
  const eat = (v: number) => {
    const k = Math.round(v * 1000);
    h = Math.imul(h ^ (k & 0xffff), 0x01000193) >>> 0;
    h = Math.imul(h ^ (k >>> 16), 0x01000193) >>> 0;
  };
  for (const c of chunks(e)) {
    for (const a of [c.opaque, c.water]) {
      eat(a?.count ?? -1);
      if (!a) continue;
      for (const v of a.pos) eat(v);
      for (const v of a.layer) eat(v);
      for (const v of a.meta) eat(v);
    }
  }
  return h.toString(16).padStart(8, "0");
}

/** Tiles under the centroid of each triangle. */
function triTiles(a: { pos: Float32Array; count: number }, w: number): number[] {
  const out: number[] = [];
  for (let t = 0; t < a.count; t += 3) {
    const x = (a.pos[t * 3]! + a.pos[t * 3 + 3]! + a.pos[t * 3 + 6]!) / 3;
    const z = (a.pos[t * 3 + 2]! + a.pos[t * 3 + 5]! + a.pos[t * 3 + 8]!) / 3;
    out.push(Math.floor(z) * w + Math.floor(x));
  }
  return out;
}

const count = (m: Uint8Array | null) => (m ? m.reduce((s, v) => s + v, 0) : 0);

describe("open sky between islands", () => {
  it("only a sky_islands islands world has open sky; sea islands and land fixtures have none", () => {
    const sky = skyMask(world(SKY).areas.open!);
    expect(count(sky)).toBeGreaterThan(500);
    expect(skyMask(world(SEA).areas.open!)).toBeNull();
    expect(skyMask(world(OPEN_FIXTURES.open_saltmarrow!).areas.open!)).toBeNull();
    expect(skyMask(world(OPEN_FIXTURES.open_sundered_vale!).areas.open!)).toBeNull();
  });

  it("a sky channel gets no water bed or surface, and the islands hang undersides into it", () => {
    const e = env(SKY, true);
    const a = e.area, V = e.sky!;
    let water = 0, under = 0, deckUnder = 0, onSky = 0;
    for (const c of chunks(e)) {
      if (c.water) for (const i of triTiles(c.water, a.w)) if (V.mask[i]) water++;
      for (let k = 0; k < c.opaque.count; k++) {
        const y = c.opaque.pos[k * 3 + 1]!;
        const ti = Math.floor(c.opaque.pos[k * 3 + 2]!) * a.w + Math.floor(c.opaque.pos[k * 3]!);
        if (c.opaque.meta[k * 2] === 8 && c.opaque.nrm[k * 3 + 1]! < -0.3) under++;
        if (V.deck[ti] && c.opaque.nrm[k * 3 + 1]! < -0.9 && y > e.heights.tile[ti]! - 1.2) deckUnder++;
      }
      // Nothing is drawn on a sky tile itself: every triangle's centroid sits over land (walls sit on the edge).
      for (const i of triTiles(c.opaque, a.w)) if (V.mask[i] && i >= 0 && i < a.w * a.h) onSky++;
    }
    expect(water, "no water over open sky").toBe(0);
    expect(under, "downward-facing rock under the islands").toBeGreaterThan(1000);
    expect(deckUnder, "bridges are thin decks, not hanging rock").toBeGreaterThan(0);
    // Bridges have parapets: trim-kind faces rising above a deck tile's ground.
    let rails = 0;
    for (const c of chunks(e))
      for (let k = 0; k < c.opaque.count; k++) if (c.opaque.meta[k * 2] === 5 && c.opaque.layer[k] === 7) rails++;
    expect(rails, "bridge parapets").toBeGreaterThan(0);
    // Walls are vertical faces on the tile edge: their centroids land on either side, so some fall on sky tiles.
    expect(onSky).toBeGreaterThan(0);
    // The skirt hangs well below the island: its lowest point is at least the lip plus the taper below the ground.
    let lowest = Infinity, ground = Infinity;
    for (const c of chunks(e)) for (let k = 0; k < c.opaque.count; k++) lowest = Math.min(lowest, c.opaque.pos[k * 3 + 1]!);
    for (let i = 0; i < a.w * a.h; i++) if (!V.mask[i]) ground = Math.min(ground, e.heights.tile[i]!);
    expect(lowest).toBeLessThan(ground - SKY_LIP - 6);
  });

  it("the sky world without open sky would draw its channel as water (the floor material is the only switch)", () => {
    const e = env(SKY, false);
    const V = SkyVoid.of(e.area, e.heights)!;
    let water = 0;
    for (const c of chunks(e)) if (c.water) for (const i of triTiles(c.water, e.area.w)) if (V.mask[i]) water++;
    expect(water).toBeGreaterThan(500);
  });

  it("sea islands and both reference worlds draw exactly the geometry they drew before open sky", () => {
    // Recorded with the chunk builder before this change (no `sky` in ChunkEnv).
    const GOLDEN: [string, GameSpec][] = [
      ["sea_islands", SEA],
      ["open_saltmarrow", OPEN_FIXTURES.open_saltmarrow!],
      ["open_sundered_vale", OPEN_FIXTURES.open_sundered_vale!],
    ];
    const got = Object.fromEntries(GOLDEN.map(([name, spec]) => [name, geoHash(env(spec, true))]));
    const plain = Object.fromEntries(GOLDEN.map(([name, spec]) => [name, geoHash(env(spec, false))]));
    expect(got).toEqual(plain);
    expect(got).toEqual(BEFORE);
    // Their sea channel is still water.
    const e = env(SEA, true);
    let water = 0;
    for (const c of chunks(e)) if (c.water) water += c.water.count;
    expect(water).toBeGreaterThan(0);
  });

  it("the 2D grid and the map draw sky cells as sky, not water", () => {
    const spec = SKY;
    const w = world(spec);
    const a: Area = w.areas.open!;
    const mask = skyMask(a)!;
    const grid = classifyArea(a, w, spec);
    let sky = 0, wrong = 0;
    for (let i = 0; i < a.w * a.h; i++) {
      if (grid.kind[i] === Cell.Sky) sky++;
      if (mask[i] && grid.kind[i] !== Cell.Sky && !grid.block[i]) wrong++;
    }
    expect(sky).toBeGreaterThan(500);
    expect(wrong).toBe(0);
    const sea = classifyArea(world(SEA).areas.open!, world(SEA), SEA);
    expect([...sea.kind].some((k) => k === Cell.Sky)).toBe(false);
    expect([...sea.kind].some((k) => k === Cell.Water)).toBe(true);
    // Map pixels of a chunk with sky: none of its sky tiles uses the water colour.
    const pal = paletteFor("dark");
    const C = a.open!.chunk, cols = Math.ceil(a.w / C);
    const first = mask.findIndex((v) => v === 1);
    const chunk = Math.floor(Math.floor(first / a.w) / C) * cols + Math.floor((first % a.w) / C);
    const px = chunkPixels(a, [], pal, chunk, 1);
    const x0 = (chunk % cols) * C, y0 = Math.floor(chunk / cols) * C;
    let waterPx = 0, skyPx = 0;
    for (let y = y0; y < Math.min(a.h, y0 + C); y++)
      for (let x = x0; x < Math.min(a.w, x0 + C); x++) {
        if (!mask[y * a.w + x] || a.tiles[y * a.w + x] !== Tile.Water) continue;
        const k = ((y - y0) * px.w + (x - x0)) * 4;
        const rgb = [px.data[k], px.data[k + 1], px.data[k + 2]];
        if (rgb.join() === pal.water.join() || rgb.join() === pal.deep.join()) waterPx++;
        else skyPx++;
      }
    expect(waterPx).toBe(0);
    expect(skyPx).toBeGreaterThan(0);
  });
});

describe("nothing that sits on water is drawn over open sky", () => {
  const a: Area = world(SKY).areas.open!;
  const mask = skyMask(a)!;
  const i = mask.findIndex((v) => v === 1);
  const at = { x: (i % a.w) + 0.5, y: Math.floor(i / a.w) + 0.5 };
  const sky = skyTest(a)!;
  const vale = OPEN_FIXTURES.open_sundered_vale!;
  const vw = mockOpenWorld(vale);
  vw.areas.open!.anchors.start = { x: 60, y: 50 };
  const fishingAt = (x: number, y: number) => {
    const s = addFleshMock(vale, vw, mockOpenState(vale, vw, 10));
    const f = s.open!.needs!.fishing!;
    return { ...s, open: { ...s.open!, needs: { ...s.open!.needs!, fishing: { ...f, x, y } } } };
  };
  const rec = (): FleshFx & { calls: string[] } => {
    const calls: string[] = [];
    const r = (n: string) => () => void calls.push(n);
    return { calls, lights: [], dust: r("dust"), sparks: r("sparks"), ring: r("ring"), glow: r("glow"), stars: r("stars"), debris: r("debris"), droplets: r("droplets"), handle: () => {} };
  };

  it("skyTest is the mask, and null for a world without open sky", () => {
    expect(sky(at.x, at.y)).toBe(true);
    expect(skyTest(world(SEA).areas.open!)).toBeNull();
    let land = -1;
    for (let k = 0; k < a.w * a.h && land < 0; k++) if (!mask[k]) land = k;
    expect(sky((land % a.w) + 0.5, Math.floor(land / a.w) + 0.5)).toBe(false);
  });

  it("2D: no fishing line or bobber over a sky tile, the line as before elsewhere", () => {
    const s = fishingAt(at.x, at.y);
    expect(planFlesh(s, emptyPlan(), sky).line.on).toBe(false);
    expect(planFlesh(s, emptyPlan()).line.on).toBe(true);
    const f = addFleshMock(vale, vw, mockOpenState(vale, vw, 10)).open!.needs!.fishing!;
    expect(planFlesh(fishingAt(f.x, f.y), emptyPlan(), () => false).line.on).toBe(true);
  });

  it("2D: no fishing splash over a sky tile (a catch still sparkles at the player)", () => {
    const s = fishingAt(at.x, at.y);
    for (const state of ["cast", "bite", "miss", "catch"] as const) {
      const fx = rec();
      fleshEvent(fx, { t: "fish", state, item: "trout" } as SimEvent, { state: s, spec: vale, water: 0x2f7f9a, bobber: null, sky });
      expect(fx.calls.filter((c) => c === "droplets" || c === "ring"), state).toEqual([]);
      if (state === "catch") expect(fx.calls).toContain("stars");
      const wet = rec();
      fleshEvent(wet, { t: "fish", state, item: "trout" } as SimEvent, { state: s, spec: vale, water: 0x2f7f9a, bobber: null });
      expect(wet.calls.some((c) => c === "droplets" || c === "ring"), state).toBe(true);
    }
  });
});

// sea_islands was 3a3532bd until the islands generator tightened its shores (stream K, 1fa296a6: shore walls on
// locked islands, rock beside crossings); the two reference worlds are land and did not move.
const BEFORE: Record<string, string> = { sea_islands: "72541fbc", open_saltmarrow: "5e107bc7", open_sundered_vale: "963f4b9d" };
