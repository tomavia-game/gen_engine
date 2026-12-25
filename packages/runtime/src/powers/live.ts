import { Phase, Tile, type Area, type PowerView, type Site } from "@gen/spec";
import type { StuffPlan } from "./stuffPlan";

export interface PhaseCell {
  x: number;
  y: number;
  tile: number;
  phase: number;
  site: string;
}

export const siteKey = (area: Pick<Area, "id">, s: Pick<Site, "id">): string => `${area.id}/${s.id}`;

export const isPlaced = (area: Pick<Area, "sites" | "phase">): boolean => !!area.sites?.length || !!area.phase?.some((p) => p !== Phase.Both);

export function phaseCells(area: Area): PhaseCell[] {
  const out: PhaseCell[] = [];
  const add = (i: number, tile: number, phase: number, site: string) => out.push({ x: i % area.w, y: Math.floor(i / area.w), tile, phase, site });
  area.phase?.forEach((p, i) => p !== Phase.Both && add(i, area.tiles[i]!, p, ""));
  for (const s of area.sites ?? []) for (const [i, t, p] of s.cells ?? []) if (p) add(i, t, p, siteKey(area, s));
  return out;
}

export function groundTiles(area: Area, passed: readonly string[], plan?: StuffPlan | null): number[] {
  const tiles = [...area.tiles];
  area.phase?.forEach((p, i) => p !== Phase.Both && (tiles[i] = Tile.Empty));
  for (const s of area.sites ?? []) if (!passed.includes(siteKey(area, s))) for (const [i, t, p] of s.cells ?? []) tiles[i] = p ? Tile.Empty : t;
  return plan ? plan.ground(tiles) : tiles;
}

export interface CellChange {
  x: number;
  y: number;
  tile: number;
}

export class LiveGround {
  tiles: number[];
  private seen = "";

  constructor(private area: Area, passed: readonly string[] = [], private plan: StuffPlan | null = null) {
    this.tiles = groundTiles(area, passed, plan);
    this.seen = passed.join();
  }

  follow(p: Pick<PowerView, "passed"> | undefined): CellChange[] {
    const passed = p?.passed ?? [], key = passed.join();
    if (key === this.seen) return [];
    this.seen = key;
    const next = groundTiles(this.area, passed, this.plan), out: CellChange[] = [];
    for (let i = 0; i < next.length; i++) if (next[i] !== this.tiles[i]) out.push({ x: i % this.area.w, y: Math.floor(i / this.area.w), tile: next[i]! });
    this.tiles = next;
    return out;
  }
}

export function looseCells(area: Area, live: LiveGround): Set<number> {
  const out = new Set<number>();
  area.tiles.forEach((t, i) => t !== live.tiles[i] && out.add(i));
  for (const c of phaseCells(area)) out.add(c.y * area.w + c.x);
  return out;
}
