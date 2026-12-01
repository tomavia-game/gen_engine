/**
 * What missions (S5) read from the crime system, through their dependency seam
 * (open/missions/deps.ts): the wanted level, and whether a faction sees the player.
 */
import type { Entity } from "../../entity";
import type { Game } from "../../game";
import { setMissionDeps } from "../missions/deps";
import { factionOf, lawFaction } from "./factions";
import { lawSeesPlayer, sees, stars } from "./wanted";

/** Does a member of `faction` who means the player harm see them (within WANTED.sight, line of sight)? */
export function factionSeesPlayer(g: Game, faction: string): boolean {
  const p = g.player;
  if (!p.alive || !g.area.open) return false;
  if (faction && faction === lawFaction(g)?.id) return lawSeesPlayer(g);
  for (const e of g.d.state.entities as Entity[]) {
    if (e.kind !== "enemy" || !e.alive || e.gone || e.ai.owNeu || factionOf(g, e) !== faction) continue;
    if (sees(g, e, p.x, p.y)) return true;
  }
  return false;
}

export function wireMissions(): void {
  setMissionDeps({ wanted: stars, seenBy: factionSeesPlayer });
}
