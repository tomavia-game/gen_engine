/**
 * X1 exploration: saved data (g.d.ow.explore) and the per-world cache built from the
 * open area's buildings, climbs and secrets.
 *
 * The player has a level: 0 in the street, 1 on a walkable roof. While on a roof (or
 * while climbing, jumping, riding a zip line or dropping) this system moves the player
 * itself; the core on-foot controller only ever runs at street level.
 */
import { EXPLORE, Tile, type Area, type Building, type BuiltWorld, type Climb, type Secret } from "@gen/spec";
import type { Game } from "../../game";
import { owData } from "../systems";

/** A move the player cannot steer out of: going up or down a ladder, a vault, a jump across, a zip ride, a drop. */
export interface Act {
  kind: "up" | "down" | "vault" | "jump" | "zip" | "drop";
  t: number;
  dur: number;
  fx: number;
  fy: number;
  tx: number;
  ty: number;
  fz: number;
  tz: number;
  /** Level and roof (building index, -1 for none) at the end. */
  level: number;
  roof: number;
  /** Arc height for jumps and vaults. */
  arc: number;
  /** Damage taken on landing (a drop from high up). */
  hurt: number;
}

export interface ExploreData {
  level: number;
  roof: number;
  act: Act | null;
  /** Secret ids found. */
  found: string[];
  /** Interior area ids the player has been inside. */
  entered: string[];
  /** Seconds until the next vault. */
  vcd: number;
  /** Area the player was in at the last check, to tell going in from coming out. */
  lastArea: string;
}

export function ed(g: Game): ExploreData {
  return owData<ExploreData>(g, "explore", () => ({ level: 0, roof: -1, act: null, found: [], entered: [], vcd: 0, lastArea: "" }));
}

/** Derived, never saved. */
export interface ExploreCache {
  open: Area | null;
  N: number;
  /** Building index + 1 per tile of a walkable roof whose grid tile is solid (door cells excluded). */
  roofAt: Int32Array;
  buildings: Building[];
  climbs: Climb[];
  /** Secrets by area id. */
  secrets: Map<string, Secret[]>;
  byId: Map<string, Secret>;
  collectibles: number;
  stashes: number;
  /** Interior area id -> index of the ordinary building it belongs to. */
  interiorOf: Map<string, number>;
  /** Roof graph: building index -> neighbours reached by a jump (either way) or a zip line (one way). */
  links: Map<number, { to: number; kind: "jump" | "zip"; climb?: Climb }[]>;
}

const caches = new WeakMap<BuiltWorld, ExploreCache>();

export function cache(g: Game): ExploreCache {
  let c = caches.get(g.world);
  if (!c) caches.set(g.world, (c = buildCache(g.world)));
  return c;
}

/** Does the game use any exploration feature? */
export function exploring(g: Game): boolean {
  return !!g.spec.open?.explore;
}

function buildCache(world: BuiltWorld): ExploreCache {
  const open = world.areas.open?.open ? world.areas.open : null;
  const N = open?.w ?? 0;
  const roofAt = new Int32Array(open ? open.w * open.h : 0);
  const buildings = open?.open?.buildings ?? [];
  buildings.forEach((b, k) => {
    if (!b.walkRoof || !open) return;
    for (let y = b.rect.y; y < b.rect.y + b.rect.h; y++)
      for (let x = b.rect.x; x < b.rect.x + b.rect.w; x++) {
        const i = y * open.w + x;
        if (open.tiles[i] === Tile.Solid) roofAt[i] = k + 1;
      }
  });
  const secrets = new Map<string, Secret[]>();
  const byId = new Map<string, Secret>();
  let collectibles = 0, stashes = 0;
  for (const s of open?.open?.secrets ?? []) {
    const list = secrets.get(s.area) ?? [];
    list.push(s);
    secrets.set(s.area, list);
    byId.set(s.id, s);
    if (s.kind === "collectible") collectibles++;
    else if (s.kind === "stash") stashes++;
  }
  const interiorOf = new Map<string, number>();
  buildings.forEach((b, k) => { if (b.interior) interiorOf.set(b.interior, k); });
  const climbs = open?.open?.climbs ?? [];
  const links = new Map<number, { to: number; kind: "jump" | "zip"; climb?: Climb }[]>();
  const roofs = buildings.map((b, k) => (b.walkRoof ? k : -1)).filter((k) => k >= 0);
  for (const a of roofs) {
    const list: { to: number; kind: "jump" | "zip"; climb?: Climb }[] = [];
    for (const b of roofs) {
      if (a === b) continue;
      if (Math.abs(buildings[a]!.floors - buildings[b]!.floors) > EXPLORE.roofStep) continue;
      if (gapBetween(buildings[a]!, buildings[b]!) <= EXPLORE.roofGap) list.push({ to: b, kind: "jump" });
    }
    links.set(a, list);
  }
  for (const c of climbs) {
    if (c.kind !== "zipline" || !open) continue;
    const from = roofAt[Math.floor(c.y) * open.w + Math.floor(c.x)]! - 1;
    if (from >= 0) links.get(from)?.push({ to: c.building, kind: "zip", climb: c });
  }
  return { open, N, roofAt, buildings, climbs, secrets, byId, collectibles, stashes, interiorOf, links };
}

/** Street tiles between two footprints facing each other (0 when they touch), Infinity when they do not face. */
export function gapBetween(a: Building, b: Building): number {
  const A = a.rect, B = b.rect;
  const oy = Math.min(A.y + A.h, B.y + B.h) - Math.max(A.y, B.y);
  const ox = Math.min(A.x + A.w, B.x + B.w) - Math.max(A.x, B.x);
  if (oy >= 2) {
    if (B.x >= A.x + A.w) return B.x - (A.x + A.w);
    if (A.x >= B.x + B.w) return A.x - (B.x + B.w);
  }
  if (ox >= 2) {
    if (B.y >= A.y + A.h) return B.y - (A.y + A.h);
    if (A.y >= B.y + B.h) return A.y - (B.y + B.h);
  }
  return Infinity;
}

/** Building index of the walkable roof under a point of the open area, -1 for none. */
export function roofUnder(c: ExploreCache, x: number, y: number): number {
  if (!c.open) return -1;
  const ix = Math.floor(x), iy = Math.floor(y);
  if (ix < 0 || iy < 0 || ix >= c.open.w || iy >= c.open.h) return -1;
  return c.roofAt[iy * c.open.w + ix]! - 1;
}

/** Height the renderer draws a roof at, above the ground, for a building of `floors` storeys. */
export function roofZ(floors: number): number {
  return Math.max(1, floors) * EXPLORE.floorH + EXPLORE.roofLift;
}
