import type { Site } from "@gen/spec";
import type { Game } from "../../game";
import { powerData } from "../power/core";
import { hasPhases, paintPhase } from "../power/phase";
import { openSites, paintSites } from "./state";
import { removeSite, restoreSite, spawnSite } from "./spawn";

export function resetSite(g: Game, s: Site): void {
  removeSite(g, s);
  g.compact();
  paintSites(g);
  spawnSite(g, s);
}

export function repaint(g: Game): void {
  paintSites(g);
  if (hasPhases(g)) paintPhase(g, powerData(g).on);
  for (const s of openSites(g)) restoreSite(g, s);
}

export function putBack(g: Game, s: Site): void {
  const p = g.player;
  const P = g.d.pl;
  p.x = s.entry!.x;
  p.y = s.entry!.y;
  p.vx = p.vy = 0;
  p.groundRef = 0;
  P.safeX = p.x;
  P.safeY = p.y;
  P.dashT = 0;
  P.pound = 0;
  P.climbing = false;
  P.swing = null;
  g.emit({ t: "respawn", x: p.x, y: p.y });
}
