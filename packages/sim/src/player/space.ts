import { DT, Tile, TOP } from "@gen/spec";
import type { Entity } from "../entity";
import type { Game } from "../game";
import { moveBody, overlapsTile } from "../world/collide";
import { HAZARD_MARGIN } from "./common";

function unsafe(g: Game, p: Entity): boolean {
  const t = g.grid.atf(p.x, p.y);
  return t === Tile.Pit || t === Tile.Water || overlapsTile(g.grid, p, Tile.Hazard, HAZARD_MARGIN);
}

export function npcSpace(g: Game): number {
  return g.spec.open ? TOP.npcSpaceOpen : TOP.npcSpace;
}

function partner(g: Game): Entity | null {
  const ref = g.d.dialogue?.npc;
  if (!ref) return null;
  const p = g.player;
  let best: Entity | null = null;
  let bd = Infinity;
  for (const e of g.d.state.entities as Entity[]) {
    if (e.kind !== "npc" || e.ref !== ref || !e.alive || e.gone) continue;
    const d = (e.x - p.x) ** 2 + (e.y - p.y) ** 2;
    if (d < bd) (bd = d), (best = e);
  }
  return best;
}

export function talkSpace(g: Game): void {
  const space = npcSpace(g);
  if (space <= 0 || g.side || g.d.state.mode !== "dialogue") return;
  const e = partner(g);
  if (!e) return;
  const p = g.player;
  const dx = p.x - e.x;
  const dy = p.y - e.y;
  const d = Math.sqrt(dx * dx + dy * dy);
  if (d >= space) return;
  const nx = d > 1e-4 ? dx / d : 0;
  const ny = d > 1e-4 ? dy / d : 1;
  const step = Math.min(space - d, TOP.npcPush * DT);
  const was = unsafe(g, p);
  const x = p.x;
  const y = p.y;
  moveBody(g.grid, null, p, nx * step, ny * step, 0);
  if (!was && unsafe(g, p)) {
    p.x = x;
    p.y = y;
  }
  p.vx = p.vy = 0;
}
