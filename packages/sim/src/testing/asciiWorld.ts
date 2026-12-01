/**
 * Build small BuiltWorlds from ASCII maps, for tests in any package:
 *
 *   import { asciiWorld } from "@gen/sim/testing";
 *   const world = asciiWorld({
 *     view: "side",
 *     map: `
 *       ##########
 *       #........#
 *       #.P....e.#
 *       ##########`,
 *     legend: { e: { spawn: { kind: "enemy", ref: "frost_mite" } } },
 *   });
 *
 * Default legend (tiles):  `#` Solid  `.` or space Empty  `=` OneWay  `H` Ladder
 * `^` Hazard  `~` Water  `O` Pit  `%` Breakable  `+` Low.
 * `P` marks the "start" anchor (empty tile). Digits `0`-`9` mark anchors "a0".."a9".
 * Any other character must be in `legend`.
 *
 * Spawn positions: side view puts the feet on the bottom of the cell
 * (x + 0.5, y + 1); top view uses the cell centre (x + 0.5, y + 0.5).
 * Spawn uids are `<char><index>` in reading order ("e0", "e1", ...).
 */
import { Tile, type Area, type BuiltWorld, type Exit, type Room, type Spawn, type Vec2 } from "@gen/spec";

export interface LegendEntry {
  /** Tile under this character (default Empty). */
  tile?: number;
  /** Spawn placed at this character. */
  spawn?: Omit<Spawn, "uid" | "x" | "y"> & { uid?: string };
  /** Anchor name placed at this character. */
  anchor?: string;
}

export interface AsciiAreaDef {
  /** Area id (defaults to the key in `areas`, or "main"). */
  id?: string;
  /** Region id the area belongs to (defaults to the area id). */
  region?: string;
  view: "side" | "top";
  /** Rows of the map, as one template string or an array. Common indentation is stripped. */
  map: string | string[];
  legend?: Record<string, LegendEntry>;
  rooms?: Room[];
  exits?: Exit[];
  /** Extra anchors in tile coordinates. */
  anchors?: Record<string, Vec2>;
  /** Extra spawns in tile coordinates. */
  spawns?: Spawn[];
  layout?: string;
  biome?: string;
  lighting?: string;
  weather?: string;
}

const TILES: Record<string, number> = {
  "#": Tile.Solid, ".": Tile.Empty, " ": Tile.Empty, "=": Tile.OneWay, H: Tile.Ladder, "^": Tile.Hazard,
  "~": Tile.Water, O: Tile.Pit, "%": Tile.Breakable, "+": Tile.Low, P: Tile.Empty,
};

function rows(map: string | string[]): string[] {
  let lines = Array.isArray(map) ? map.slice() : map.split("\n");
  while (lines.length && !lines[0]!.trim()) lines.shift();
  while (lines.length && !lines[lines.length - 1]!.trim()) lines.pop();
  const indent = Math.min(...lines.filter((l) => l.trim()).map((l) => l.length - l.trimStart().length));
  lines = lines.map((l) => l.slice(indent).replace(/\s+$/, ""));
  return lines;
}

export function asciiArea(def: AsciiAreaDef, fallbackId = "main"): Area {
  const id = def.id ?? fallbackId;
  const lines = rows(def.map);
  const h = lines.length;
  const w = Math.max(...lines.map((l) => l.length));
  const tiles: number[] = new Array(w * h).fill(Tile.Empty);
  const mat: number[] = new Array(w * h).fill(0);
  const spawns: Spawn[] = [];
  const anchors: Record<string, Vec2> = {};
  const counts: Record<string, number> = {};
  const side = def.view === "side";
  const at = (x: number, y: number): Vec2 => (side ? { x: x + 0.5, y: y + 1 } : { x: x + 0.5, y: y + 0.5 });
  for (let y = 0; y < h; y++) {
    const line = lines[y]!;
    for (let x = 0; x < w; x++) {
      const ch = line[x] ?? " ";
      const leg = def.legend?.[ch];
      let tile: number | undefined = leg ? leg.tile ?? Tile.Empty : TILES[ch];
      if (tile === undefined) {
        if (/[0-9]/.test(ch)) {
          anchors[`a${ch}`] = at(x, y);
          tile = Tile.Empty;
        } else throw new Error(`asciiWorld: unknown map character "${ch}" at ${x},${y} (add it to legend)`);
      }
      tiles[y * w + x] = tile;
      if (tile === Tile.Solid || tile === Tile.Breakable || tile === Tile.OneWay) mat[y * w + x] = 1;
      if (ch === "P" && !leg) anchors.start = at(x, y);
      if (leg?.anchor) anchors[leg.anchor] = at(x, y);
      if (leg?.spawn) {
        const n = (counts[ch] = (counts[ch] ?? -1) + 1);
        const p = at(x, y);
        const { uid, ...rest } = leg.spawn;
        spawns.push({ ...rest, uid: uid ? (n ? `${uid}${n}` : uid) : `${ch}${n}`, x: p.x, y: p.y });
      }
    }
  }
  if (!anchors.start) anchors.start = side ? { x: 1.5, y: h - 1 } : { x: w / 2, y: h / 2 };
  return {
    id,
    regionId: def.region ?? id,
    view: def.view,
    layout: def.layout ?? (side ? "side_linear" : "top_dungeon"),
    w,
    h,
    tiles,
    mat,
    materials: [{ key: "" }, { key: `terrain:${def.biome ?? "forest"}:ground` }],
    floor: side ? undefined : new Array(w * h).fill(0),
    rooms: def.rooms ?? [],
    spawns: [...spawns, ...(def.spawns ?? [])],
    decor: [],
    anchors: { ...anchors, ...(def.anchors ?? {}) },
    exits: def.exits ?? [],
    biome: def.biome ?? "forest",
    palette: "test",
    lighting: def.lighting ?? "day",
    weather: def.weather ?? "none",
    backdrop: [],
    route: [],
  };
}

export interface AsciiWorldDef {
  areas: Record<string, AsciiAreaDef>;
  start: string;
  startAnchor?: string;
  seed?: number;
}

/** A world from one area definition, or from several keyed by area id. */
export function asciiWorld(def: AsciiAreaDef | AsciiWorldDef): BuiltWorld {
  if ("areas" in def) {
    const areas: Record<string, Area> = {};
    for (const [k, a] of Object.entries(def.areas)) areas[a.id ?? k] = asciiArea(a, k);
    return { seed: def.seed ?? 1, areas, startArea: def.start, startAnchor: def.startAnchor ?? "start" };
  }
  const area = asciiArea(def);
  return { seed: 1, areas: { [area.id]: area }, startArea: area.id, startAnchor: "start" };
}
