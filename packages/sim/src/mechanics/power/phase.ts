import { Phase, Tile, type Area, type SiteCell } from "@gen/spec";
import { memory } from "../../area";
import type { Entity } from "../../entity";
import type { Game } from "../../game";
import { phaseCellsOf, sitesData } from "../sites/state";

const CACHE = new WeakMap<Area, { key: string; cells: SiteCell[] }>();

function phaseCells(g: Game): SiteCell[] {
  const key = g.spec.signature ? sitesData(g).solved.join() : "";
  let c = CACHE.get(g.area);
  if (c?.key !== key) {
    const cells = phaseCellsOf(g);
    g.area.phase?.forEach((p, i) => { if (p !== Phase.Both) cells.push([i, g.area.tiles[i]!, p]); });
    c = { key, cells };
    CACHE.set(g.area, c);
  }
  return c.cells;
}

export const phaseNow = (on: boolean): number => (on ? Phase.Second : Phase.First);

export function paintPhase(g: Game, on: boolean): void {
  const cells = phaseCells(g);
  if (!cells.length) return;
  const now = phaseNow(on);
  const mem = memory(g, g.area.id).tiles;
  for (const [i] of cells) g.grid.tiles[i] = mem[i] ?? Tile.Empty;
  for (const [i, t, p] of cells) if (p === now) g.grid.tiles[i] = mem[i] ?? t;
  g.grid.touch();
}

export const hasPhases = (g: Game): boolean => phaseCells(g).length > 0;

export function phaseOf(g: Game, e: Entity): number {
  const known = e.ai.phase as number | undefined;
  if (known !== undefined) return known;
  const phase = g.area.phase;
  const y = g.side ? e.y - 0.5 : e.y;
  const x = Math.floor(e.x);
  const row = Math.floor(y);
  const here = phase && x >= 0 && row >= 0 && x < g.area.w && row < g.area.h ? phase[row * g.area.w + x] ?? Phase.Both : Phase.Both;
  return (e.ai.phase = here);
}
