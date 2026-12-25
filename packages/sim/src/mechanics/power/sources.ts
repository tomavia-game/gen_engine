import { POWER_SOURCE_REACH } from "@gen/spec";
import type { Entity } from "../../entity";
import type { Game } from "../../game";

export const POWER_SOURCE = "power_source";

export const powerSources = (g: Game): { x: number; y: number }[] =>
  (g.d.state.entities as Entity[]).filter((e) => e.kind === "object" && e.variant === POWER_SOURCE && !e.gone).map((e) => ({ x: e.x, y: g.side ? e.y - 0.5 : e.y }));

export function nearSource(g: Game): boolean {
  const p = g.player;
  const y = g.side ? p.y - p.h / 2 : p.y;
  return powerSources(g).some((s) => Math.hypot(s.x - p.x, s.y - y) <= POWER_SOURCE_REACH);
}
