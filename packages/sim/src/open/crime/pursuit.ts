import { AMBIENT, Flag, OPEN, WANTED, type Faction } from "@gen/spec";
import { setFlag, type Entity } from "../../entity";
import type { Game } from "../../game";
import { spawnEnemy } from "../../spawn";
import { hostileClear, inSafeZone, onScreen, reach, ringPoint, room, scaleToDistrict, spawnOk, walkable } from "../core";
import { peacefulWorld } from "../core/peace";
import { crime } from "./data";
import { classify, lawFaction } from "./factions";
import { inGrace } from "./wanted";

export function rankFor(f: Faction, stars: number): Faction["ranks"][number] | undefined {
  let best: Faction["ranks"][number] | undefined;
  for (const r of f.ranks) if (r.stars <= stars && (!best || r.stars >= best.stars)) best = r;
  return best ?? (stars > 0 ? f.ranks[0] : undefined);
}

function beatEnemy(f: Faction): string {
  return rankFor(f, 1)?.enemy || f.members[0] || "";
}

export type PursuitCars = (g: Game, law: Faction, rank: Faction["ranks"][number] | undefined, want: number) => void;
let pursuitCars: PursuitCars | null = null;
export function registerPursuitCars(fn: PursuitCars | null): void {
  pursuitCars = fn;
}

export const isPursuer = (e: Entity) => !!e.ai.owPur;
export const isPatrol = (e: Entity) => !!e.ai.owPat;

export function pursuitSpawnOk(g: Game, x: number, y: number): boolean {
  const p = g.player;
  const d2 = (x - p.x) ** 2 + (y - p.y) ** 2;
  if (d2 < reach(g, WANTED.spawnMin) ** 2) return false;
  if (d2 <= hostileClear(g) ** 2) return false;
  const v2 = p.vx * p.vx + p.vy * p.vy;
  if (v2 > 1 && (x - p.x) * p.vx + (y - p.y) * p.vy > 0) return false;
  return !onScreen(g, x, y) && !inGrace(g) && !inSafeZone(g, x, y);
}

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
    const e = spawnEnemy(g, enemy, Math.floor(pt.x) + 0.5, Math.floor(pt.y) + 0.5, false);
    if (!e) return null;
    scaleToDistrict(g, e);
    return e;
  }
  return null;
}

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
  if (pursuitCars) pursuitCars(g, law, rank, rank ? WANTED.cars[c.stars]! : 0);
  if (room(g) <= 0) return;
  if (c.stars > 0) {
    if (!rank) return;
    if (foot >= WANTED.foot[c.stars]!) return;
    if (p.flags & Flag.Driving && peacefulWorld(g.spec)) return;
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

export function dropPursuers(g: Game): void {
  for (const e of g.d.state.entities as Entity[]) if (e.kind === "enemy" && e.ai.owPur) g.remove(e);
}
