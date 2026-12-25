import { STUFF, Stuff, Tile, type Site } from "@gen/spec";
import type { Game } from "../../game";
import { memory } from "../../area";
import { isSolved } from "../sites/state";
import { Role, SETTLED, type StuffField } from "./field";
import { setTile } from "./cells";

const inRect = (r: Site["rect"], x: number, y: number, pad: number) => x > r.x - pad && x < r.x + r.w + pad && y > r.y - pad && y < r.y + r.h + pad;

function put(g: Game, f: StuffField, i: number): void {
  if (!f.differs(i) && f.tiles[i] === f.home[i]) return;
  f.restore(i);
  if (f.home[i] !== Tile.Breakable) setTile(g, f, i, f.home[i]!);
}

const cellIn = (f: StuffField, s: Site, i: number | undefined): boolean => i !== undefined && inRect(s.rect, (i % f.w) + 0.5, Math.floor(i / f.w) + 0.5, 0);

function eachIn(f: StuffField, s: Site, fn: (i: number) => void): void {
  const { x, y, w, h } = s.rect;
  for (let cy = Math.max(0, Math.floor(y)); cy < Math.min(f.h, y + h); cy++)
    for (let cx = Math.max(0, Math.floor(x)); cx < Math.min(f.w, x + w); cx++) fn(cy * f.w + cx);
}

export function paintHome(g: Game, f: StuffField): void {
  const mem = memory(g, f.area.id).tiles;
  let any = false;
  for (const s of f.area.sites ?? []) if (s.power === "pour" && !f.solved.includes(s.id)) for (const [i] of s.cells ?? []) {
    f.tiles[i] = mem[i] ?? f.home[i]!;
    any = true;
  }
  if (any) g.grid.touch();
}

export function resetSite(g: Game, f: StuffField, s: Site): void {
  eachIn(f, s, (i) => put(g, f, i));
  f.prune();
  if (f.solved.includes(s.id)) return;
  f.links.forEach((l, k) => {
    if (!cellIn(f, s, l.cells[0])) return;
    f.wires[k] = 0;
    f.hung[k] = -1;
  });
}

function settle(g: Game, f: StuffField, s: Site): void {
  f.solved.push(s.id);
  f.dress();
  const mem = memory(g, f.area.id).tiles;
  eachIn(f, s, (i) => {
    f.restore(i);
    if (f.home[i] === Tile.Breakable) return;
    setTile(g, f, i, f.home[i]!);
    delete mem[i];
  });
  f.prune();
  f.links.forEach((l, k) => {
    if (cellIn(f, s, l.cells[0])) f.wires[k] = SETTLED;
  });
}

export function resetAll(g: Game, f: StuffField): void {
  for (let i = 0; i < f.n; i++) {
    if (!f.differs(i) && f.tiles[i] === f.home[i]) continue;
    if (f.base[i] === 0 && !holds(g, f, i)) continue;
    put(g, f, i);
  }
  f.links.forEach((_, k) => {
    if (f.wires[k]! >= SETTLED) return;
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
  const waits = (s: Site) => !!s.entry && Math.hypot(p.x - s.entry.x, p.y - s.entry.y) < STUFF.resetNear;
  const busy = sites.some((s) => s.power === "pour" && !f.solved.includes(s.id) && inRect(s.rect, p.x, py, 0) && !waits(s));
  f.idle = quiet && !busy ? Math.min(250, f.idle + 1) : 0;
  for (const s of sites) {
    if (s.power !== "pour") continue;
    const solved = f.solved.includes(s.id);
    if (!solved && isSolved(g, s)) {
      settle(g, f, s);
      continue;
    }
    const inside = inRect(s.rect, p.x, py, 1);
    if (fell && inside) {
      resetSite(g, f, s);
      continue;
    }
    const waiting = waits(s);
    if ((inside && !waiting) || !quiet || f.idle < STUFF.resetIdle) continue;
    if (!waiting && Math.hypot(Math.max(s.rect.x - p.x, 0, p.x - s.rect.x - s.rect.w), Math.max(s.rect.y - py, 0, py - s.rect.y - s.rect.h)) < 1.5) continue;
    if (changed(f, s) && !(waiting && open(f, s))) resetSite(g, f, s);
  }
}

const solid = (t: number | undefined): boolean => t === Tile.Solid || t === Tile.Breakable || t === Tile.OneWay;

function open(f: StuffField, s: Site): boolean {
  if (!s.cells?.length || s.cells.some(([i]) => solid(f.tiles[i]) !== solid(f.area.tiles[i]))) return false;
  let whole = true;
  eachIn(f, s, (i) => {
    whole &&= f.base[i] !== Stuff.Timber || f.kind[i] === Stuff.Timber;
  });
  return whole;
}

function changed(f: StuffField, s: Site): boolean {
  let any = false;
  eachIn(f, s, (i) => {
    any ||= f.kind[i] !== f.base[i] || f.tiles[i] !== f.home[i];
  });
  return any;
}
