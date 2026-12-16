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
import { DT, SIM_TALK_SPACE, Tile, TOP } from "@gen/spec";
import type { Entity } from "../entity";
import type { Game } from "../game";
import { moveBody, overlapsTile } from "../world/collide";
import { HAZARD_MARGIN } from "./common";

/** Where hazardCheck (player/common.ts) would hurt the player or water would take them: the same overlap, the same margin. */
function unsafe(g: Game, p: Entity): boolean {
  const t = g.grid.atf(p.x, p.y);
  return t === Tile.Pit || t === Tile.Water || overlapsTile(g.grid, p, Tile.Hazard, HAZARD_MARGIN);
}

export function npcSpace(g: Game): number {
  // Regional games get the open worlds' distance from simulation version 3 (#139); stored ones play as verified.
  return g.spec.open || (g.spec.meta.sim ?? 1) >= SIM_TALK_SPACE ? TOP.npcSpaceOpen : TOP.npcSpace;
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
  // Never off safe ground. The step is judged where it really ends (moveBody resolves x and y apart, so against a
  // wall that is not the point aimed at) and the way hazardCheck judges the player: a hazard by the body's overlap
  // with its margin, a pit or water by the middle. A step that would leave safe ground is not taken.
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
