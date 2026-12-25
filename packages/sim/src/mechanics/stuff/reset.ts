import { STUFF, Tile, type Site } from "@gen/spec";
import type { Game } from "../../game";
import { memory } from "../../area";
import { Role, type StuffField } from "./field";
import { setTile } from "./cells";

const inRect = (r: Site["rect"], x: number, y: number, pad: number) => x > r.x - pad && x < r.x + r.w + pad && y > r.y - pad && y < r.y + r.h + pad;

const walkable = (f: StuffField, i: number): boolean =>
  (f.role[i]! & Role.Over) !== 0 || (f.side && f.area.tiles[i] !== Tile.Empty && f.area.tiles[i] !== Tile.Hazard);

function put(g: Game, f: StuffField, i: number): void {
  if (!f.differs(i) && f.tiles[i] === f.area.tiles[i]) return;
  f.restore(i);
  if (f.area.tiles[i] !== Tile.Breakable) setTile(g, f, i, f.area.tiles[i]!);
}

function linkCells(f: StuffField, k: number): readonly number[] {
  return f.links[k]!.cells;
}

export function resetSite(g: Game, f: StuffField, s: Site, solved: boolean): void {
  const { x, y, w, h } = s.rect;
  for (let cy = Math.max(0, Math.floor(y)); cy < Math.min(f.h, y + h); cy++)
    for (let cx = Math.max(0, Math.floor(x)); cx < Math.min(f.w, x + w); cx++) {
      const i = cy * f.w + cx;
      if (!solved || walkable(f, i)) put(g, f, i);
    }
  f.prune();
  if (solved) return;
  f.links.forEach((_, k) => {
    const c = linkCells(f, k)[0];
    if (c === undefined || !inRect(s.rect, (c % f.w) + 0.5, Math.floor(c / f.w) + 0.5, 0)) return;
    f.wires[k] = 0;
    f.hung[k] = -1;
  });
}

export function resetAll(g: Game, f: StuffField): void {
  const solved = (f.area.sites ?? []).filter((s) => f.solved.includes(s.id));
  for (let i = 0; i < f.n; i++) {
    if (!f.differs(i) && f.tiles[i] === f.area.tiles[i]) continue;
    const x = (i % f.w) + 0.5;
    const y = Math.floor(i / f.w) + 0.5;
    if (solved.some((s) => inRect(s.rect, x, y, 0)) && !walkable(f, i)) continue;
    if (f.base[i] === 0 && !holds(g, f, i)) continue;
    put(g, f, i);
  }
  f.links.forEach((l, k) => {
    const c = l.cells[0];
    if (c === undefined || solved.some((s) => inRect(s.rect, (c % f.w) + 0.5, Math.floor(c / f.w) + 0.5, 0))) return;
    f.wires[k] = 0;
    f.hung[k] = -1;
  });
  f.prune();
  f.poured = 0;
  f.idle = 0;
}

function holds(g: Game, f: StuffField, i: number): boolean {
  return f.differs(i) || memory(g, f.area.id).tiles[i] === undefined;
}

export function watchSites(g: Game, f: StuffField, fell: boolean): void {
  const sites = f.area.sites;
  if (!sites?.length) return;
  const p = g.player;
  const py = g.side ? p.y - 0.5 : p.y;
  const quiet = f.lit.list.every((i) => (f.role[i]! & Role.Flame) !== 0) && !f.sparks.list.length;
  f.idle = quiet ? Math.min(250, f.idle + 1) : 0;
  for (const s of sites) {
    if (s.power !== "pour") continue;
    const solved = f.solved.includes(s.id);
    if (!solved && Math.abs(p.x - s.goal.x) < 1.2 && Math.abs(p.y - s.goal.y) < 1.6) {
      f.solved.push(s.id);
      continue;
    }
    const inside = inRect(s.rect, p.x, py, 1);
    if (fell && inside) {
      resetSite(g, f, s, solved);
      continue;
    }
    if (inside || !quiet || f.idle < STUFF.resetIdle) continue;
    if (Math.hypot(Math.max(s.rect.x - p.x, 0, p.x - s.rect.x - s.rect.w), Math.max(s.rect.y - py, 0, py - s.rect.y - s.rect.h)) < 1.5) continue;
    if (changed(f, s, solved)) resetSite(g, f, s, solved);
  }
}

function changed(f: StuffField, s: Site, solved: boolean): boolean {
  const { x, y, w, h } = s.rect;
  for (let cy = Math.max(0, Math.floor(y)); cy < Math.min(f.h, y + h); cy++)
    for (let cx = Math.max(0, Math.floor(x)); cx < Math.min(f.w, x + w); cx++) {
      const i = cy * f.w + cx;
      if ((!solved || walkable(f, i)) && (f.kind[i] !== f.base[i] || f.tiles[i] !== f.area.tiles[i])) return true;
    }
  return false;
}
