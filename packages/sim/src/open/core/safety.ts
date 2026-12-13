/**
 * Spawn fairness for every open-world spawner (docs/OPENWORLD.md, Clock "Fairness").
 * Nothing hostile appears on screen (in any camera: `hostileClear`), within OPEN_FAIR.minSpawnDistance of the player,
 * in a safe circle or a safe district, within OPEN_FAIR.safeRadius of a safehouse,
 * home, clinic or bed, or anywhere for OPEN_FAIR.respawnGrace after a respawn; at night
 * nothing hostile appears in a lit radius. Ambient spawners (S1 enemies, S2 traffic,
 * S3 pursuers) all ask `hostileSpawnOk` / `spawnOk`, and take their rings through
 * `reach` so they grow with what a driving player sees.
 */
import { Flag, OPEN_FAIR, Tile, districtAt, type Area } from "@gen/spec";
import type { Entity } from "../../entity";
import type { Game } from "../../game";
import { core } from "./data";
import { poiKind } from "./poi";

/** Extra rules from other systems: return true when a hostile must not spawn at (x, y) (S4: placed lights). */
export type SpawnVeto = (g: Game, x: number, y: number) => boolean;
const VETOES: SpawnVeto[] = [];

/** Add a rule every hostile spawn must pass (S4 adds placed light blocks and beds). */
export function registerSpawnVeto(v: SpawnVeto): void {
  if (!VETOES.includes(v)) VETOES.push(v);
}

/** The player is driving or riding (the camera pulls back). */
export const isDriving = (g: Game): boolean => (g.player.flags & Flag.Driving) !== 0;

/** How far the player can see now: OPEN_FAIR.view on foot or driving. */
export function viewRadius(g: Game): number {
  return isDriving(g) ? OPEN_FAIR.view.drive : OPEN_FAIR.view.foot;
}

/**
 * A spawn or streaming distance tuned for a player on foot, as it is now: grown by
 * however much further the player sees while driving, so a ring that is off screen on
 * foot stays off screen at speed. Every ambient spawner and streamer passes its radii
 * through this.
 */
export function reach(g: Game, r: number): number {
  return isDriving(g) ? r + (OPEN_FAIR.view.drive - OPEN_FAIR.view.foot) : r;
}

/**
 * How far out anything hostile may first appear: what the player sees (OPEN_FAIR.view) plus OPEN_FAIR.hostileEdge,
 * the far corner of the overhead camera on a phone held sideways. The chase and first-person cameras draw nothing
 * beyond `view`, so outside this radius a spawn is out of sight in all three cameras.
 */
export function hostileClear(g: Game): number {
  return viewRadius(g) + (isDriving(g) ? OPEN_FAIR.hostileEdge.drive : OPEN_FAIR.hostileEdge.foot);
}

/** Within what the player can see (OPEN_FAIR.view: a radius, larger while driving). */
export function onScreen(g: Game, x: number, y: number): boolean {
  const p = g.player;
  const r = viewRadius(g);
  return (x - p.x) ** 2 + (y - p.y) ** 2 <= r * r;
}

interface StaticSafety {
  /** Safe points: home, safehouse and clinic POIs, by position; radius OPEN_FAIR.safeRadius. */
  points: { x: number; y: number }[];
  /** Decor lights per chunk: x, y, r triples. */
  lights: number[][];
  /** Safe districts by region id. */
  safeDistricts: Set<string>;
}

const statics = new WeakMap<Area, StaticSafety>();

function staticSafety(a: Area): StaticSafety {
  let s = statics.get(a);
  if (s) return s;
  const o = a.open!;
  const points: { x: number; y: number }[] = [];
  for (const poi of o.pois) if (poiKind(poi.kind).safe) points.push({ x: poi.door?.x ?? poi.x, y: poi.door?.y ?? poi.y });
  const lights: number[][] = o.chunkDecor.map((idx) => {
    const out: number[] = [];
    for (const i of idx) {
      const d = a.decor[i];
      if (d?.light) out.push(d.x, d.y, d.light.r);
    }
    return out;
  });
  const safeDistricts = new Set(o.districts.filter((d) => d.safe).map((d) => d.regionId));
  s = { points, lights, safeDistricts };
  statics.set(a, s);
  return s;
}

/** In a safe circle, a safe district, or near a safehouse, home, clinic or a bed the player used. */
export function inSafeZone(g: Game, x: number, y: number): boolean {
  const a = g.area;
  const o = a.open;
  if (!o) return false;
  for (const c of o.safe) if ((x - c.x) ** 2 + (y - c.y) ** 2 <= c.r * c.r) return true;
  const st = staticSafety(a);
  if (st.safeDistricts.size && st.safeDistricts.has(districtAt(a, x, y))) return true;
  const R2 = OPEN_FAIR.safeRadius * OPEN_FAIR.safeRadius;
  for (const pt of st.points) if ((x - pt.x) ** 2 + (y - pt.y) ** 2 <= R2) return true;
  for (const r of core(g).rests) if (r.area === a.id && (x - r.x) ** 2 + (y - r.y) ** 2 <= R2) return true;
  for (const e of g.d.state.entities as Entity[]) {
    if (e.kind === "object" && (e.variant === "bed" || e.variant === "safehouse") && (x - e.x) ** 2 + (y - e.y) ** 2 <= R2) return true;
  }
  return false;
}

/** Within the light of a decor lamp or a lit entity (not the player). */
export function inLight(g: Game, x: number, y: number): boolean {
  const a = g.area;
  if (!a.open) return false;
  const st = staticSafety(a);
  const ch = a.open.chunk;
  const cols = Math.ceil(a.w / ch);
  const rows = Math.ceil(a.h / ch);
  const cx = Math.floor(x / ch);
  const cy = Math.floor(y / ch);
  // Lights reach at most a few tiles: the chunk and its neighbours cover them.
  for (let yy = Math.max(0, cy - 1); yy <= Math.min(rows - 1, cy + 1); yy++) {
    for (let xx = Math.max(0, cx - 1); xx <= Math.min(cols - 1, cx + 1); xx++) {
      const l = st.lights[yy * cols + xx];
      if (!l) continue;
      for (let i = 0; i < l.length; i += 3) if ((x - l[i]!) ** 2 + (y - l[i + 1]!) ** 2 <= l[i + 2]! * l[i + 2]!) return true;
    }
  }
  for (const e of g.d.state.entities as Entity[]) {
    if (e.light > 0 && e.kind !== "player" && e.alive && (x - e.x) ** 2 + (y - e.y) ** 2 <= e.light * e.light) return true;
  }
  return false;
}

/** Seconds of respawn grace left (no hostile spawns, no wanted heat); the whole grace while the player is down. */
export function respawnGrace(g: Game): number {
  const c = core(g);
  if (c.dying) return OPEN_FAIR.respawnGrace;
  return Math.max(0, OPEN_FAIR.respawnGrace - (g.d.playTime - c.respawnAt));
}

/** Night or dusk: lights keep hostiles away. */
export function isDark(g: Game): boolean {
  const ph = core(g).phase;
  return ph === "night" || ph === "dusk";
}

/**
 * May something hostile appear at (x, y) now? Checks distance, screen, safe zones, the
 * respawn grace, light after dark and every registered veto. It does not check the tile:
 * use `walkable` for that.
 */
export function hostileSpawnOk(g: Game, x: number, y: number): boolean {
  const p = g.player;
  const d2 = (x - p.x) ** 2 + (y - p.y) ** 2;
  if (d2 < OPEN_FAIR.minSpawnDistance ** 2) return false;
  // Past every camera's view, not only the view radius: a wide phone's overhead corner sees a little further.
  if (d2 <= hostileClear(g) ** 2 || onScreen(g, x, y)) return false;
  if (respawnGrace(g) > 0) return false;
  if (inSafeZone(g, x, y)) return false;
  if (isDark(g) && inLight(g, x, y)) return false;
  for (const v of VETOES) if (v(g, x, y)) return false;
  return true;
}

/** May something harmless (traffic, a pedestrian) appear at (x, y)? Only off screen. */
export function spawnOk(g: Game, x: number, y: number): boolean {
  return !onScreen(g, x, y);
}

/** A tile a walker (or flyer) can stand on. */
export function walkable(g: Game, x: number, y: number, flying = false): boolean {
  const a = g.area;
  if (x < 1 || y < 1 || x >= a.w - 1 || y >= a.h - 1) return false;
  const t = g.grid.atf(x, y);
  if (t === Tile.Empty) return true;
  return flying && (t === Tile.Water || t === Tile.Low || t === Tile.Pit || t === Tile.Hazard);
}

/** A random point in the ring [min, max] around the player (uses g.rand twice). */
export function ringPoint(g: Game, min: number, max: number): { x: number; y: number } {
  // Uniform angle without transcendental functions: a point on the square's border, then scaled
  // onto the ring by its length (sqrt is exact everywhere).
  const u = g.rand() * 8 - 4;
  const r = min + (max - min) * g.rand();
  let dx: number;
  let dy: number;
  if (u < -2) (dx = -1), (dy = u + 3);
  else if (u < 0) (dx = u + 1), (dy = 1);
  else if (u < 2) (dx = 1), (dy = u - 1);
  else (dx = 3 - u), (dy = -1);
  const len = Math.sqrt(dx * dx + dy * dy);
  return { x: g.player.x + (dx / len) * r, y: g.player.y + (dy / len) * r };
}
