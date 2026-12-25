import { Tile, type Area, type BuiltWorld, type GameSpec, type Site, type SiteRole } from "@gen/spec";
import { moved, type Stamp } from "./stamp";

export function siteOf(s: Stamp, id: string, role: SiteRole, dx: number, dy: number, at: (i: number) => number, required = true): Site {
  const to = (p: { x: number; y: number }) => ({ x: p.x + dx, y: p.y + dy });
  return {
    id, kind: s.kind, power: "pour", substance: s.substance, role, required,
    rect: { x: dx, y: dy, w: s.w, h: s.h }, entry: to(s.entry), goal: to(s.goal),
    plan: s.plan.map((step) => ({ ...step, ...to(step) })),
    cells: s.after.map(([i]) => [at(i), s.tiles[i]!, 0]),
  };
}

export function siteAlone(spec: GameSpec, s: Stamp, role: SiteRole): BuiltWorld {
  const side = spec.meta.view === "side";
  const pad = 4;
  const w = s.w + pad * 2;
  const h = s.h;
  const tiles: number[] = new Array(w * h).fill(Tile.Solid);
  const stuff: number[] = new Array(w * h).fill(0);
  const at = (i: number) => Math.floor(i / s.w) * w + (i % s.w) + pad;
  s.tiles.forEach((t, i) => (tiles[at(i)] = t));
  for (const [i, t] of s.after) tiles[at(i)] = t;
  s.stuff.forEach((t, i) => (stuff[at(i)] = t));
  for (let y = s.ground - (side ? 3 : 1); y < s.ground + (side ? 0 : 2); y++)
    for (let x = 1; x < w - 1; x++) if (x < pad || x >= w - pad) tiles[y * w + x] = Tile.Empty;
  const y = s.entry.y;
  const id = spec.regions[0]!.id;
  const area: Area = {
    id, regionId: id, view: spec.meta.view, layout: side ? "side_linear" : "top_dungeon", w, h, tiles, mat: tiles.map((t) => (t === Tile.Solid ? 1 : 0)),
    materials: [{ key: "" }, { key: "stone" }], rooms: [], spawns: [], decor: [], exits: [], route: [], backdrop: [],
    anchors: { start: { x: 2.5, y }, goal: { x: w - 2, y } }, biome: "", palette: "", lighting: "interior", weather: "none",
    stuff, links: s.links.map((l) => moved(l, at)), sites: [siteOf(s, "alone", role, pad, 0, at)],
  };
  return { seed: 1, areas: { [id]: area }, startArea: id, startAnchor: "start" };
}
