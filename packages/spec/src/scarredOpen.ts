import type { ScarChange } from "./living";
import type { Area, Building, OpenArea } from "./world";

const TIERS = 5;
const tier = (n: number) => Math.max(0, Math.min(TIERS, n));
const NOWHERE: Pick<Building, "rect" | "floors"> = { rect: { x: 0, y: 0, w: 0, h: 0 }, floors: 0 };

export const isRazed = (b: Pick<Building, "floors" | "rect">): boolean => b.floors === 0 && b.rect.w === 0;

function chunksOf(area: Area, chunk: number, list: readonly { x: number; y: number }[]): number[][] {
  const cols = Math.ceil(area.w / chunk), rows = Math.ceil(area.h / chunk);
  const out: number[][] = Array.from({ length: cols * rows }, () => []);
  const at = (v: number, most: number) => Math.min(most - 1, Math.max(0, Math.floor(v / chunk)));
  list.forEach((p, k) => out[at(p.y, rows) * cols + at(p.x, cols)]!.push(k));
  return out;
}

export function changedOpen(area: Area, open: OpenArea, changes: readonly ScarChange[]): OpenArea {
  const all = changes.flatMap((c) => (c.open ? [c.open] : []));
  const razed = new Set(all.flatMap((c) => c.razed));
  const shut = new Set(all.flatMap((c) => c.shut));
  const block = all.some((c) => c.cleared.length) ? open.block.slice() : open.block;
  for (const c of all) for (const i of c.cleared) block[i] = 0;
  return {
    ...open,
    districts: open.districts.map((d) => {
      const mine = all.filter((c) => c.district === d.regionId);
      const scarred = changes.filter((c) => c.open?.district === d.regionId).map((c) => c.kind);
      return mine.length ? { ...d, scarred, peds: tier(d.peds + mine.reduce((n, c) => n + c.peds, 0)), traffic: tier(d.traffic + mine.reduce((n, c) => n + c.traffic, 0)) } : d;
    }),
    roads: shut.size ? { nodes: open.roads.nodes, edges: open.roads.edges.filter((_, i) => !shut.has(i)) } : open.roads,
    buildings: razed.size ? open.buildings.map((b, i) => (razed.has(i) ? { ...b, ...NOWHERE } : b)) : open.buildings,
    block,
    chunkSpawns: chunksOf(area, open.chunk, area.spawns),
    chunkDecor: chunksOf(area, open.chunk, area.decor),
  };
}
