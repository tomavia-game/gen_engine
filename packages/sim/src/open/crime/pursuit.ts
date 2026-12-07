/**
 * Who answers the wanted level. Each star level calls the law faction's rank for that
 * level (the highest rank at or below it): foot units up to WANTED.foot[stars], one every
 * WANTED.spawnEvery seconds, WANTED.spawnMin..spawnMax tiles away and past the far corner
 * of every camera (OPEN_FAIR.hostileEdge beyond the view), never on screen, never
 * in a safe place, never during the respawn grace, never ahead of a running player. Pursuers are ordinary enemies of the
 * rank's archetype (so every shot is telegraphed and speed-capped by the usual helpers)
 * tagged `owPur` and drawn Flag.Pursuing; they stay active beyond the room range (the
 * crime system's `active` hook) and when they lose sight they walk to the search centre
 * (the kernel gate in factions.ts).
 *
 * At zero stars a few law members walk a beat around the player (WANTED.patrols): they
 * are neutral, and they are the eyes that see crimes.
 *
 * Pursuit cars (WANTED.cars[stars]) are kept by crime/vehicles.ts through
 * `registerPursuitCars`, on the same cadence (with want 0 at zero stars, to retire them),
 * one new car per WANTED.carEvery at most, so they arrive one by one with their sirens.
 * Pursuers on foot and in cars show on the map while the level lasts.
 */
import { AMBIENT, Flag, OPEN, OPEN_FAIR, WANTED, type Faction } from "@gen/spec";
import { setFlag, type Entity } from "../../entity";
import type { Game } from "../../game";
import { spawnEnemy } from "../../spawn";
import { inSafeZone, isDriving, onScreen, reach, ringPoint, room, scaleToDistrict, spawnOk, viewRadius, walkable } from "../core";
import { crime } from "./data";
import { classify, lawFaction } from "./factions";
import { inGrace } from "./wanted";

/** The rank that answers `stars`: the highest whose stars are at or below the level. */
export function rankFor(f: Faction, stars: number): Faction["ranks"][number] | undefined {
  let best: Faction["ranks"][number] | undefined;
  for (const r of f.ranks) if (r.stars <= stars && (!best || r.stars >= best.stars)) best = r;
  return best ?? (stars > 0 ? f.ranks[0] : undefined);
}

/** Enemy id of the law's lowest rank (patrols), or its first member. */
function beatEnemy(f: Faction): string {
  return rankFor(f, 1)?.enemy || f.members[0] || "";
}

/**
 * Keeps WANTED.cars[stars] pursuit vehicles with crews of `rank.enemy` around the player.
 * Registered by crime/vehicles.ts; called with want 0 at zero stars so the cars retire.
 */
export type PursuitCars = (g: Game, law: Faction, rank: Faction["ranks"][number] | undefined, want: number) => void;
let pursuitCars: PursuitCars | null = null;
export function registerPursuitCars(fn: PursuitCars | null): void {
  pursuitCars = fn;
}

export const isPursuer = (e: Entity) => !!e.ai.owPur;
export const isPatrol = (e: Entity) => !!e.ai.owPat;

/**
 * Where a pursuer may appear: far enough, off screen, never ahead of a fleeing player,
 * not during the respawn grace or in a safe zone. Unlike `hostileSpawnOk` it ignores
 * light after dark, on purpose: the light rule keeps nights fair for a player nobody is
 * hunting, while pursuit answers the player's own crime. Street lights cover 68 to 85% of
 * the road tiles of a generated city (measured on the city reference game, seeds 1 to 5),
 * so with the light rule a night chase would have almost nowhere to start.
 */
export function pursuitSpawnOk(g: Game, x: number, y: number): boolean {
  const p = g.player;
  const d2 = (x - p.x) ** 2 + (y - p.y) ** 2;
  if (d2 < reach(g, WANTED.spawnMin) ** 2) return false;
  // Past the far corner of every camera, not just the view radius: a wide phone sees a little further.
  if (d2 <= hostileClear(g) ** 2) return false;
  // Never ahead of a player who is running: the law comes from behind and the sides, so fleeing works.
  const v2 = p.vx * p.vx + p.vy * p.vy;
  if (v2 > 1 && (x - p.x) * p.vx + (y - p.y) * p.vy > 0) return false;
  return !onScreen(g, x, y) && !inGrace(g) && !inSafeZone(g, x, y);
}

/** How far out a pursuer may first appear: what the player sees (OPEN_FAIR.view) plus OPEN_FAIR.hostileEdge. */
export function hostileClear(g: Game): number {
  return viewRadius(g) + (isDriving(g) ? OPEN_FAIR.hostileEdge.drive : OPEN_FAIR.hostileEdge.foot);
}

/** The spawn ring for pursuers: WANTED.spawnMin..spawnMax (through `reach`), moved out past `hostileClear`. */
export function pursuitRing(g: Game): { min: number; max: number } {
  const min = Math.max(reach(g, WANTED.spawnMin), hostileClear(g) + 1);
  return { min, max: Math.max(reach(g, WANTED.spawnMax), min + (WANTED.spawnMax - WANTED.spawnMin) / 2) };
}

function spawnLaw(g: Game, enemy: string, min: number, max: number, ok: (x: number, y: number) => boolean): Entity | null {
  const def = g.spec.enemies.find((x) => x.id === enemy);
  if (!def) return null;
  for (let i = 0; i < 6; i++) {
    const pt = ringPoint(g, min, max);
    if (!walkable(g, pt.x, pt.y, def.flying) || !ok(pt.x, pt.y)) continue;
    // Off screen there is no spawn animation to show.
    const e = spawnEnemy(g, enemy, Math.floor(pt.x) + 0.5, Math.floor(pt.y) + 0.5, false);
    if (!e) return null;
    scaleToDistrict(g, e);
    return e;
  }
  return null;
}

/** Per tick while playing in the open area: top up pursuers or patrols, retire those no longer needed. */
export function tickPursuit(g: Game): void {
  const a = g.area;
  const law = lawFaction(g);
  if (!a.open || !law) return;
  const c = crime(g);
  const p = g.player;
  const D2 = reach(g, OPEN.despawnRadius) ** 2;
  let foot = 0;
  let beat = 0;
  for (const e of g.d.state.entities as Entity[]) {
    if (e.kind !== "enemy" || !e.alive || e.gone || !(e.ai.owPur || e.ai.owPat)) continue;
    const d2 = (e.x - p.x) ** 2 + (e.y - p.y) ** 2;
    if (c.stars > 0) {
      // Everyone on the beat joins the pursuit.
      if (!e.ai.owPur) {
        e.ai.owPur = true;
        e.ai.owPat = false;
      }
      setFlag(e, Flag.Pursuing, true);
      if (d2 > D2) {
        g.remove(e);
        continue;
      }
      foot++;
    } else {
      if (e.ai.owPur) {
        // The chase is over: back to a beat, and gone once out of sight.
        e.ai.owPur = false;
        e.ai.owPat = true;
        e.ai.owProv = false;
        e.ai.owHx = e.x;
        e.ai.owHy = e.y;
        setFlag(e, Flag.Pursuing, false);
        classify(g, e);
      }
      if (d2 > reach(g, AMBIENT.despawn) ** 2 || (beat >= WANTED.patrols && !onScreen(g, e.x, e.y))) {
        g.remove(e);
        continue;
      }
      beat++;
    }
  }
  if (!p.alive || g.d.state.mode !== "playing") return;
  if (c.carT > 0) c.carT -= g.dt;
  c.spawnT -= g.dt;
  if (c.spawnT > 0) return;
  c.spawnT = WANTED.spawnEvery;
  const rank = c.stars > 0 ? rankFor(law, c.stars) : undefined;
  // Cars are kept (and retired at zero stars) by the vehicle side; see crime/vehicles.ts.
  if (pursuitCars) pursuitCars(g, law, rank, rank ? WANTED.cars[c.stars]! : 0);
  if (room(g) <= 0) return;
  if (c.stars > 0) {
    if (!rank) return;
    if (foot >= WANTED.foot[c.stars]!) return;
    const ring = pursuitRing(g);
    const e = spawnLaw(g, rank.enemy, ring.min, ring.max, (x, y) => pursuitSpawnOk(g, x, y));
    if (!e) return;
    e.ai.owFac = law.id;
    e.ai.owPur = true;
    setFlag(e, Flag.Pursuing, true);
    classify(g, e);
  } else if (beat < WANTED.patrols) {
    const id = beatEnemy(law);
    const e = id ? spawnLaw(g, id, reach(g, AMBIENT.ringMin), reach(g, AMBIENT.ringMax), (x, y) => spawnOk(g, x, y)) : null;
    if (!e) return;
    e.ai.owFac = law.id;
    e.ai.owPat = true;
    classify(g, e);
  }
}

/** Remove every pursuer at once (respawn, leaving for good). */
export function dropPursuers(g: Game): void {
  for (const e of g.d.state.entities as Entity[]) if (e.kind === "enemy" && e.ai.owPur) g.remove(e);
}
