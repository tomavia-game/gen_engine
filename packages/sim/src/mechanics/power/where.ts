import type { Site } from "@gen/spec";
import type { Game } from "../../game";

export function siteAt(g: Game, pad = 0): Site | undefined {
  const p = g.player;
  const y = g.side ? p.y - p.h / 2 : p.y;
  return g.area.sites?.find((s) => p.x >= s.rect.x - pad && p.x < s.rect.x + s.rect.w + pad && y >= s.rect.y - pad && y < s.rect.y + s.rect.h + pad);
}

export const nearSite = (g: Game): boolean => !!siteAt(g, 3);
