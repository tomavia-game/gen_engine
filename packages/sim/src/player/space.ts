/**
 * #139: in top view the player walked into the person they talked to and the two figures merged for the
 * whole conversation. While a conversation is open, the player now steps back from that person to
 * TOP.npcSpace tiles (centre to centre) at TOP.npcPush tiles a second, through the grid's collision (never
 * into a wall; against one, they stay where they are). Nothing changes while walking: an NPC never blocks a
 * door, a corridor, a pickup or anything else the player or a bot is heading for.
 *
 * Off in regional games by default (TOP.npcSpace 0: they play exactly as before); open worlds use
 * TOP.npcSpaceOpen.
 */
import { DT, Tile, TOP } from "@gen/spec";
import type { Entity } from "../entity";
import type { Game } from "../game";
import { moveBody } from "../world/collide";

const unsafe = (t: number) => t === Tile.Water || t === Tile.Pit || t === Tile.Hazard;

export function npcSpace(g: Game): number {
  return g.spec.open ? TOP.npcSpaceOpen : TOP.npcSpace;
}

/** The entity of the NPC the open conversation is with (the nearest of that ref), or null. */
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

/** Per tick while a conversation is open (the world is paused, so a fixed tick): ease the player back from the person they talk to. */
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
  // Exactly on top of them: step back toward the viewer (south).
  const nx = d > 1e-4 ? dx / d : 0;
  const ny = d > 1e-4 ? dy / d : 1;
  const step = Math.min(space - d, TOP.npcPush * DT);
  // Never off safe ground: where the step would put the player's middle on water, a pit or a hazard they are not
  // already standing on, they stay where they are (as against a wall).
  if (unsafe(g.grid.atf(p.x + nx * step, p.y + ny * step)) && !unsafe(g.grid.atf(p.x, p.y))) return;
  moveBody(g.grid, null, p, nx * step, ny * step, 0);
  p.vx = p.vy = 0;
}
