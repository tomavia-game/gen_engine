import { Stuff } from "./signature";
import type { ScarChange } from "./living";
import { changedOpen } from "./scarredOpen";
import { Tile, type Area } from "./world";

const inSite = (area: Area, i: number): boolean => {
  const x = i % area.w;
  const y = Math.floor(i / area.w);
  return !!area.sites?.some(({ rect: r }) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h);
};

const LIES: readonly number[] = [Stuff.Brush, Stuff.Oil, Stuff.Ash, Stuff.Prop];
const holdsUp = (t: number | undefined): boolean => t === Tile.Solid || t === Tile.OneWay || t === Tile.Breakable;

function scarredStuff(area: Area, tiles: readonly number[], changes: readonly ScarChange[]): number[] {
  const stuff = area.stuff!.slice();
  for (const c of changes) {
    for (const [i] of c.tiles) {
      stuff[i] = Stuff.None;
      if (area.view === "side" && !holdsUp(tiles[i]) && LIES.includes(stuff[i - area.w]!)) stuff[i - area.w] = Stuff.None;
    }
    if (c.kind === "burned") stuff.forEach((k, i) => k === Stuff.Brush && !inSite(area, i) && (stuff[i] = Stuff.Ash));
  }
  return stuff;
}

export function scarredArea(area: Area, ids: readonly string[]): Area {
  const changes = ids.flatMap((id) => (area.scars?.[id] ? [area.scars[id]!] : []));
  if (!changes.length) return area;
  const tiles = area.tiles.slice();
  const mat = area.mat.slice();
  const floor = area.floor?.slice();
  const hide = new Set<string>();
  const hideDecor = new Set<number>();
  let lighting = area.lighting;
  let weather = area.weather;
  for (const c of changes) {
    for (const [i, t] of c.tiles) tiles[i] = t;
    for (const [i, m] of c.mat) mat[i] = m;
    if (floor) for (const [i, m] of c.floor ?? []) floor[i] = m;
    for (const uid of c.hide) hide.add(uid);
    for (const i of c.hideDecor ?? []) hideDecor.add(i);
    lighting = c.lighting ?? lighting;
    weather = c.weather ?? weather;
  }
  const spawns = [...area.spawns, ...changes.flatMap((c) => c.spawns)].filter((s) => !hide.has(s.uid));
  const decor = [...area.decor.filter((_, i) => !hideDecor.has(i)), ...changes.flatMap((c) => c.decor ?? [])];
  const scars = Object.fromEntries(Object.entries(area.scars ?? {}).filter(([id]) => !ids.includes(id)));
  const next: Area = { ...area, scars, scarred: changes.map((c) => c.kind), tiles, mat, ...(floor ? { floor } : {}), ...(area.stuff ? { stuff: scarredStuff(area, tiles, changes) } : {}), spawns, decor, lighting, weather };
  if (area.open) next.open = changedOpen(next, area.open, changes);
  return next;
}
