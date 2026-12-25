import { POWER_SOURCE_REACH } from "@gen/spec";
import type { Game } from "../../game";

export const POWER_SOURCE = "power_source";

export const powerSources = (g: Game): { x: number; y: number }[] =>
  g.area.spawns.filter((s) => s.objectType === POWER_SOURCE).map((s) => ({ x: s.x, y: g.side ? s.y - 0.5 : s.y }));

export function nearSource(g: Game): boolean {
  const p = g.player;
  const y = g.side ? p.y - p.h / 2 : p.y;
  return g.area.spawns.some((s) => s.objectType === POWER_SOURCE && Math.hypot(s.x - p.x, (g.side ? s.y - 0.5 : s.y) - y) <= POWER_SOURCE_REACH);
}
