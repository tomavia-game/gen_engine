import { STUFF_DRESS, Stuff, Tile, type Area, type BuiltWorld, type GameSpec, type SubstanceId } from "@gen/spec";
import { checkWorld, isDoorSpawn, type CheckIssue } from "../../check";
import { sideReach } from "../../check/side";
import { topReach } from "../../check/top";
import { jumper } from "../../physics";
import { registerWorldMechanic } from "../systems";
import { scatter, type Reached } from "./scatter";

const FUEL: readonly number[] = [Stuff.Brush, Stuff.Timber, Stuff.Prop];

export function substancesOf(spec: GameSpec, region?: string): SubstanceId[] {
  const s = spec.signature;
  if (!s) return [];
  const second = s.second?.power === "pour" && (!region || s.second.region === region) ? s.second.substance : undefined;
  const first = s.power === "pour" ? s.substance : undefined;
  return [...new Set([first, second].filter((x): x is SubstanceId => !!x))];
}

const reachIn = (area: Area, spec: GameSpec): Reached => {
  const abilities = [...spec.player.abilities].sort();
  const st = { abilities: new Set<string>(abilities), closed: new Set(area.spawns.filter((s) => s.props?.gate && isDoorSpawn(spec, s)).map((s) => s.uid)) };
  const arrivals = Object.entries(area.anchors).filter(([k]) => k === "start" || k.startsWith("from:")).map(([, p]) => p).slice(0, STUFF_DRESS.arrivals);
  const j = jumper(spec.player, abilities);
  return (tiles) => arrivals.map((from) => {
    const at = { ...area, tiles };
    if (area.view === "side") return sideReach(at, j, st, from).stand;
    const seen = topReach(at, st, from);
    const out = new Set<number>();
    for (let i = 0; i < seen.length; i++) if (seen[i]) out.add(i);
    return out;
  });
};

const inSite = (area: Area, i: number): boolean =>
  (area.sites ?? []).some((s) => s.power === "pour" && (i % area.w) >= s.rect.x && (i % area.w) < s.rect.x + s.rect.w && Math.floor(i / area.w) >= s.rect.y && Math.floor(i / area.w) < s.rect.y + s.rect.h);

export function spentWorld(world: BuiltWorld): BuiltWorld {
  const areas: Record<string, Area> = {};
  for (const [id, area] of Object.entries(world.areas)) {
    const { stuff } = area;
    if (!stuff) {
      areas[id] = area;
      continue;
    }
    const over = new Map((area.links ?? []).flatMap((l) => (l.kind === "over" ? l.cells.map((c) => [c, l.tile] as const) : [])));
    const tiles = area.tiles.map((t, i) => {
      if (inSite(area, i)) return t;
      if (stuff[i] === Stuff.Ice) return Tile.Empty;
      if (!FUEL.includes(stuff[i]!)) return t;
      return over.get(i) ?? (t === Tile.Water || t === Tile.Hazard ? t : Tile.Empty);
    });
    areas[id] = { ...area, tiles };
  }
  return { ...world, areas };
}

const said = (i: CheckIssue): string => `${i.area}: ${i.what}`;

export function spentIssues(spec: GameSpec, world: BuiltWorld): CheckIssue[] {
  if (!Object.values(world.areas).some((a) => a.stuff)) return [];
  const known = new Set(checkWorld(spec, world).issues.map(said));
  return checkWorld(spec, spentWorld(world)).issues.filter((i) => !known.has(said(i)));
}

const planks = (area: Area): boolean => area.stuff!.some((k, i) => k === Stuff.Timber && !inSite(area, i));

const bare = (area: Area): void => {
  area.stuff = area.stuff!.map((k, i) => (k === Stuff.Timber && !inSite(area, i) ? Stuff.None : k));
};

const TILES: Partial<Record<number, readonly number[]>> = {
  [Stuff.Brush]: [Tile.Empty], [Stuff.Oil]: [Tile.Empty], [Stuff.Water]: [Tile.Empty, Tile.Water], [Stuff.Metal]: [Tile.Empty, Tile.Solid],
};

function lieDown(area: Area): void {
  area.stuff = area.stuff!.map((k, i) => {
    if (!k || inSite(area, i)) return k;
    const on = k === Stuff.Timber ? (area.view === "side" ? [Tile.OneWay] : [Tile.Empty]) : TILES[k];
    return !on || on.includes(area.tiles[i]! as never) ? k : Stuff.None;
  });
}

registerWorldMechanic({
  id: "stuff",
  order: 80,
  on: (spec) => !spec.open && substancesOf(spec).length > 0,
  area(area, { spec, plan, rng }) {
    const used = substancesOf(spec, plan.region.id);
    if (used.length) scatter(area, used, rng, reachIn(area, spec), !spec.scars?.some((s) => s.region === area.regionId));
  },
  world(built, spec) {
    for (const area of Object.values(built.areas)) if (area.stuff) lieDown(area);
    if (!Object.values(built.areas).some((a) => a.stuff && planks(a))) return;
    const bad = new Set(spentIssues(spec, built).map((i) => i.area));
    if (!bad.size) return;
    for (const area of Object.values(built.areas)) if (area.stuff) bare(area);
  },
});
