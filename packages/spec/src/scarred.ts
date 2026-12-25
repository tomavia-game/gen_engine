import { changedOpen } from "./scarredOpen";
import type { Area } from "./world";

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
  const next: Area = { ...area, scars, scarred: changes.map((c) => c.kind), tiles, mat, ...(floor ? { floor } : {}), spawns, decor, lighting, weather };
  if (area.open) next.open = changedOpen(next, area.open, changes);
  return next;
}
