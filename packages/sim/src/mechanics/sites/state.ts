import type { Area, Site, SiteCell } from "@gen/spec";
import { memory } from "../../area";
import type { Game } from "../../game";
import { mechData } from "../systems";

export interface SitesData {
  solved: string[];
  passed: string[];
  entered: string[];
  told: string[];
  here: string;
  hereT: number;
  trapT: number;
  died: boolean;
  shotT: Record<string, number>;
  front: number | null;
  frontT: number;
  finale: { text: string; state: "wait" | "in" | "done" } | null;
  open: number;
  duelRest: number;
  resets: number;
}

export const sitesData = (g: Game): SitesData =>
  mechData(g, "sites", () => ({
    solved: [], passed: [], entered: [], told: [], here: "", hereT: 0, trapT: 0, died: false, shotT: {}, front: null, frontT: 0,
    finale: null, open: 0, duelRest: 0, resets: 0,
  }));

export const siteKey = (area: Area, s: Site): string => `${area.id}/${s.id}`;

export const isSolved = (g: Game, s: Site): boolean => sitesData(g).solved.includes(siteKey(g.area, s));

export const openSites = (g: Game): Site[] => (g.area.sites ?? []).filter((s) => !isSolved(g, s));

export function currentSite(g: Game, pad = 0): Site | undefined {
  const p = g.player;
  const y = g.side ? p.y - p.h / 2 : p.y;
  return g.area.sites?.find((s) => p.x >= s.rect.x - pad && p.x < s.rect.x + s.rect.w + pad && y >= s.rect.y - pad && y < s.rect.y + s.rect.h + pad && !isSolved(g, s));
}

const settled = (g: Game, i: number): number => memory(g, g.area.id).tiles[i] ?? g.area.tiles[i]!;

export function paintSites(g: Game): void {
  let any = false;
  for (const s of openSites(g)) for (const [i, t, p] of s.cells ?? []) if (!p) {
    g.grid.tiles[i] = memory(g, g.area.id).tiles[i] ?? t;
    any = true;
  }
  if (any) g.grid.touch();
}

export function clearSite(g: Game, s: Site): void {
  const { rect } = s;
  for (let y = Math.floor(rect.y); y < rect.y + rect.h; y++)
    for (let x = Math.floor(rect.x); x < rect.x + rect.w; x++) {
      const i = y * g.area.w + x;
      if (y >= 0 && y < g.area.h) g.grid.tiles[i] = settled(g, i);
    }
  g.grid.touch();
}

export const phaseCellsOf = (g: Game): SiteCell[] => openSites(g).flatMap((s) => (s.cells ?? []).filter((c) => c[2]));

export function markLoose(g: Game): void {
  const cells = new Set<number>();
  g.area.phase?.forEach((p, i) => p && cells.add(i));
  for (const s of openSites(g)) {
    for (const [i, , p] of s.cells ?? []) if (p) cells.add(i);
    for (const sp of s.spawns ?? []) if (sp.objectType === "span") {
      const w = sp.props?.w ?? 1;
      const h = sp.props?.h ?? 1;
      const top = g.side ? sp.y - h : sp.y - h / 2;
      for (let y = Math.floor(top + 0.01); y < top + h - 0.01; y++)
        for (let x = Math.floor(sp.x - w / 2 + 0.01); x < sp.x + w / 2 - 0.01; x++) cells.add(y * g.area.w + x);
    }
  }
  g.loose = cells.size ? cells : null;
}
