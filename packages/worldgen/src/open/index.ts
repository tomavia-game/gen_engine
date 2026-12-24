import { Tile, type Area, type GameSpec } from "@gen/spec";
import type { WorldPlan } from "../plan";
import { Rng, hashSeed } from "../rng";
import { placeBlocks, scatterTrees, supplyOf, type Supply } from "./blocks";
import { decorate } from "./decor";
import { plantFields } from "./fields";
import { districtConns, layoutDistricts, markLocked } from "./districts";
import { assemble, materials, relaxElevation, thinDecor } from "./finish";
import { firstGiverPoint, placeStart } from "./start";
import { OpenGen, S, ring, type Site } from "./gen";
import { buildGraph, mainComponent } from "./graph";
import { buildPoiInterior } from "./interior";
import { addExplore } from "./explore";
import { buildLots, buildPiers } from "./lots";
import { placeSites, specialDoors, wireSites, type SpecialDoor } from "./pois";
import { linkPockets, reachFrom } from "./reach";
import { arterials, connect, onNetwork, pathNetwork, roadOf, urbanStreets, widenPaths } from "./roads";
import { scenicPoints } from "./scenic";
import { cutIslands, isIslands, joinCarNetwork, mendRoadBites } from "./islands";
import { sealDistricts } from "./seals";
import { extendDangling, repairGraph } from "./stitch";
import { placeSpawns } from "./spawns";
import { borderDistance, buildTerrain } from "./terrain";

export interface OpenWorldResult {
  open: Area;
  interiors: Area[];
  doors: SpecialDoor[];
  blocks: string[];
  supply: Supply[];
  channel?: Uint8Array;
}

export function buildOpenWorld(spec: GameSpec, seed: number, plan: WorldPlan): OpenWorldResult {
  const regions = spec.regions.filter((r) => r.layout === "top_open");
  const g = new OpenGen({ spec, seed, plan, rng: new Rng(hashSeed(seed >>> 0, "open")) }, regions);
  g.blockIds = ["", ...(spec.blocks ?? []).map((b) => b.id)];

  markLocked(g);
  layoutDistricts(g);
  const bdist = borderDistance(g);
  buildTerrain(g, bdist);
  if (isIslands(g)) cutIslands(g, bdist);
  else sealDistricts(g, bdist);
  for (const d of g.districts) if (d.urban) urbanStreets(g, d);
  extendDangling(g);
  arterials(g, districtConns(g));
  if (isIslands(g)) joinCarNetwork(g);
  repairGraph(g, []);
  buildPiers(g);
  for (const p of g.piers) spurFrom(g, p.rx + 0.5, p.ry + 0.5, p.d);
  const lots = buildLots(g);
  const doors = specialDoors(g);
  placeSites(g, lots, doors, bdist);
  for (const d of g.districts) {
    if (d.urban) continue;
    const pts = [{ x: d.cx, y: d.cy }];
    for (const s of g.sites) if (s.d === d.idx) pts.push(s.door);
    for (const c of g.crossings) { if (c.d === d.idx) pts.push(c.inner); if (c.q === d.idx) pts.push(c.outer); }
    pts.push(...scenicPoints(g, d, bdist, pts));
    pathNetwork(g, d, pts);
  }
  for (const s of g.sites) spur(g, s);
  repairGraph(g, g.sites.map((s) => s.door));
  const home = g.sites.find((s) => s.id === spec.open?.home);
  const sx = home?.door.x ?? g.start.cx, sy = home?.door.y ?? g.start.cy;
  linkPockets(g, sx, sy, (i) => g.surf[i] === S.Cliff && !g.gate[i], (i) => { g.setGround(i, S.Ground); g.keep[i] = 1; });
  widenPaths(g);

  plantFields(g);
  scatterTrees(g);
  placeBlocks(g, sx, sy);

  const interiors: Area[] = [];
  const interiorOf = new Map<string, string>();
  for (const s of g.sites) {
    const lm = g.districts[s.d]!.region.landmarks.find((l) => l.id === s.id);
    if (!lm?.interior || !s.entrance) continue;
    const id = `int_${s.id}`;
    const d = g.districts[s.d]!;
    interiors.push(buildPoiInterior({ spec, id, poi: s, district: { id: d.id, biome: d.region.biome, palette: d.region.palette }, seed: hashSeed(seed >>> 0, "interior", s.id) }));
    interiorOf.set(s.id, id);
  }
  wireSites(g, doors, interiorOf);
  const reach = reachFrom(g, sx, sy, true);
  placeSpawns(g, reach);
  decorate(g);
  thinDecor(g);
  placeStart(g, firstGiverPoint(g));
  const roads = mainComponent(buildGraph(g.segs, g.sites.map((s) => s.door)));
  if (isIslands(g)) mendRoadBites(g, roads);
  relaxElevation(g);
  materials(g);
  const open = assemble(g, roads);
  if (spec.open?.explore) interiors.push(...addExplore(g, open, lots, sx, sy).interiors);
  return { open, interiors, doors, blocks: g.blockIds, supply: supplyOf(g), ...(g.island ? { channel: g.island } : {}) };
}

function spur(g: OpenGen, s: Site): void {
  spurFrom(g, s.door.x, s.door.y, s.d);
}

function spurFrom(g: OpenGen, px: number, py: number, d: number): void {
  const { N } = g;
  const fx = Math.floor(px), fy = Math.floor(py);
  let best: { x: number; y: number } | undefined, bd = Infinity;
  for (let r = 0; r <= 40 && !best; r++)
    ring(fx, fy, r, (x, y) => {
      if (!g.inner(x, y)) return false;
      if (!g.net[y * N + x] || g.tile[y * N + x] !== Tile.Empty) return false;
      const dd = (x - fx) * (x - fx) + (y - fy) * (y - fy);
      if (dd < bd) { bd = dd; best = { x, y }; }
      return false;
    });
  if (!best || bd <= 4) return;
  const r = roadOf(g, "path");
  const end = onNetwork(g, { x: best.x + 0.5, y: best.y + 0.5 });
  connect(g, px, py, end.x, end.y, { allowed: new Set([d, g.owner[best.y * N + best.x]!]), ground: 3 }, r.kind, r.w, false);
}
