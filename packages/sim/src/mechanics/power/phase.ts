import { Phase, Tile, type Area } from "@gen/spec";
import { memory } from "../../area";
import type { Entity } from "../../entity";
import type { Game } from "../../game";

interface PhaseCells {
  cells: number[];
}

const CACHE = new WeakMap<Area, PhaseCells>();

function phaseCells(area: Area): number[] {
  let c = CACHE.get(area);
  if (!c) {
    const cells: number[] = [];
    area.phase?.forEach((p, i) => { if (p !== Phase.Both) cells.push(i); });
    c = { cells };
    CACHE.set(area, c);
  }
  return c.cells;
}

export const phaseNow = (on: boolean): number => (on ? Phase.Second : Phase.First);

export function paintPhase(g: Game, on: boolean): void {
  const cells = phaseCells(g.area);
  if (!cells.length) return;
  const now = phaseNow(on);
  const phase = g.area.phase!;
  const mem = memory(g, g.area.id).tiles;
  for (const i of cells) g.grid.tiles[i] = mem[i] ?? (phase[i] === now ? g.area.tiles[i]! : Tile.Empty);
  g.grid.touch();
}

export function phaseOf(g: Game, e: Entity): number {
  const phase = g.area.phase;
  if (!phase) return Phase.Both;
  const known = e.ai.phase as number | undefined;
  if (known !== undefined) return known;
  const y = g.side ? e.y - 0.5 : e.y;
  const x = Math.floor(e.x);
  const row = Math.floor(y);
  const here = x >= 0 && row >= 0 && x < g.area.w && row < g.area.h ? phase[row * g.area.w + x] ?? Phase.Both : Phase.Both;
  return (e.ai.phase = here);
}
