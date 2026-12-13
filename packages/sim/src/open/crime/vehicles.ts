/**
 * Where the crime system meets the vehicles (S2, open/vehicles):
 *
 * - Thefts the vehicle system reports become `theft` crimes (a carjacking, with a driver
 *   thrown out, is also an assault).
 * - Pursuit cars: from two stars (WANTED.cars[stars]) the law's rank vehicle comes with
 *   a crew of two of the rank's enemy, siren on, spawned on a road WANTED.spawnMin..
 *   spawnMax away off screen (past every camera's far corner, `pursuitRing`), one per
 *   WANTED.carEvery, never ahead of a moving player, driving the vehicle
 *   system's pursuit AI (rams are telegraphed there, OPEN_FAIR.ramTell). Stopped close
 *   to the player the crew gets out and pursues on foot. When the level clears, the cars
 *   switch their sirens off, join traffic and leave once out of sight.
 * - While driving, the primary button fires the vehicle's mounted weapon when it has one;
 *   otherwise the current gun fires toward the aim (a drive-by); melee weapons do nothing.
 */
import { AMBIENT, Flag, OPEN, WANTED, type Faction } from "@gen/spec";
import { setFlag, type Entity } from "../../entity";
import type { Game } from "../../game";
import { clearTells } from "../../ai/helpers";
import { reach, room } from "../core";
import {
  addVehicleListener, isDriving, joinTraffic, playerVehicle, pursue, removeVehicle, roadSpawnPoint, speedOf, spawnVehicle,
  unloadCrew, vehicleStats,
} from "../vehicles";
import { crime } from "./data";
import { classify, factionOf, lawFaction } from "./factions";
import { pursuitRing, pursuitSpawnOk, registerPursuitCars } from "./pursuit";
import { reportCrime, reportKnownCrime } from "./wanted";
import { registerGarageVehicles, useGarage } from "./economy";

/** A crew gets out when its car is this close to the player and this slow. */
const UNLOAD_RANGE = 9;
const UNLOAD_SPEED = 2.5;
const CREW = 2;

/** Tag a law member as a pursuer (or back on a beat at zero stars). */
export function tagLaw(g: Game, e: Entity): void {
  const law = lawFaction(g);
  if (!law) return;
  e.ai.owFac = law.id;
  const on = crime(g).stars > 0;
  e.ai.owPur = on;
  e.ai.owPat = !on;
  setFlag(e, Flag.Pursuing, on);
  classify(g, e);
}

function retire(g: Game, v: Entity): void {
  v.ai.owPur = false;
  v.ai.owRet = true;
  setFlag(v, Flag.Siren, false);
  setFlag(v, Flag.Pursuing, false);
  g.emit({ t: "vehicle", id: v.id, ref: v.ref, state: "siren_off", x: Math.round(v.x * 100) / 100, y: Math.round(v.y * 100) / 100 });
  if (!joinTraffic(g, v)) v.ai.c = { m: "park" };
}

/** Keeps `want` pursuit cars of the rank around the player (called on the pursuit cadence). */
export function pursuitCars(g: Game, _law: Faction, rank: Faction["ranks"][number] | undefined, want: number): void {
  const p = g.player;
  const D2 = reach(g, OPEN.despawnRadius) ** 2;
  let n = 0;
  for (const v of g.d.state.entities as Entity[]) {
    if (v.kind !== "vehicle" || v.gone || !(v.ai.owPur || v.ai.owRet)) continue;
    const d2 = (v.x - p.x) ** 2 + (v.y - p.y) ** 2;
    if (v.ai.owRet) {
      if (d2 > reach(g, AMBIENT.despawn) ** 2 && playerVehicle(g) !== v) removeVehicle(g, v);
      continue;
    }
    if (!v.alive || want <= 0) {
      retire(g, v);
      continue;
    }
    if (d2 > D2 && playerVehicle(g) !== v) {
      removeVehicle(g, v);
      continue;
    }
    n++;
    const crew = (v.ai.crew as string[] | undefined) ?? [];
    if (crew.length && d2 < UNLOAD_RANGE * UNLOAD_RANGE && speedOf(v) < UNLOAD_SPEED) for (const e of unloadCrew(g, v)) tagLaw(g, e);
  }
  if (!rank?.vehicle || n >= want || room(g) <= CREW + 1 || crime(g).carT > 0) return;
  const st = vehicleStats(g.spec, rank.vehicle);
  if (!st) return;
  const ring = pursuitRing(g);
  const pt = roadSpawnPoint(g, ring.min, ring.max, st.impl.roads, st.size);
  if (!pt || !pursuitSpawnOk(g, pt.x, pt.y)) return;
  const crewList: string[] = [];
  for (let i = 0; i < CREW; i++) crewList.push(`enemy:${rank.enemy}`);
  const v = spawnVehicle(g, rank.vehicle, pt.x, pt.y, { dir: pt.dir, crew: crewList, driven: true });
  if (!v) return;
  v.ai.owPur = true;
  crime(g).carT = WANTED.carEvery;
  setFlag(v, Flag.Pursuing, true);
  if (st.siren) {
    setFlag(v, Flag.Siren, true);
    g.emit({ t: "vehicle", id: v.id, ref: v.ref, state: "siren_on", x: Math.round(v.x * 100) / 100, y: Math.round(v.y * 100) / 100 });
  }
  pursue(v, p.id, true);
}

/** Law members that left a vehicle without the crime system's help (a wrecked car): tag them. */
export function adoptCrew(g: Game, e: Entity): void {
  if (e.ai.fromVehicle === undefined || e.ai.owPur || e.ai.owPat) return;
  const law = lawFaction(g);
  if (law && factionOf(g, e) === law.id) tagLaw(g, e);
}

/** The weapon the primary button fires while driving: the mounted one, a gun, or nothing. */
export function drivingPrimary(g: Game, current: string, isMelee: (id: string) => boolean): string | null {
  if (!isDriving(g)) return null;
  const v = playerVehicle(g);
  const mounted = v ? vehicleStats(g.spec, v.ref)?.weapon ?? "" : "";
  if (mounted) return mounted;
  return current && !isMelee(current) ? current : "";
}

/** Driving into a garage (within this many tiles of the garage object) uses it once per visit. */
const GARAGE_REACH = 3;

/**
 * Seconds after a mission delivery (`ai.owDelivered`, set by the missions system when a
 * mission passes with the player in a vehicle) during which driving into a garage is the
 * delivery's arrival, not a service visit.
 */
const DELIVERY_GRACE = 10;

/**
 * A car driven into a garage: repair it and lose the wanted level, once per visit. A car
 * that has just finished a mission (a steal or drive objective whose destination is the
 * garage) rolls in without being serviced or charged: the player came to hand it over,
 * and finishing the mission must not cost money. The visit counts as used until they leave.
 */
export function tickGarageDriveIn(g: Game): void {
  const v = isDriving(g) ? playerVehicle(g) : null;
  const c = crime(g);
  let at: Entity | null = null;
  if (v) {
    for (const e of g.d.state.entities as Entity[]) {
      if (e.kind === "object" && e.variant === "garage" && e.alive && (e.x - v.x) ** 2 + (e.y - v.y) ** 2 <= GARAGE_REACH * GARAGE_REACH) at = e;
    }
  }
  const delivered = v?.ai.owDelivered as number | undefined;
  if (v && delivered !== undefined) {
    if (at) {
      // -1: this visit is the delivery's.
      v.ai.owDelivered = -1;
      c.inGarage = true;
      return;
    }
    if (delivered < 0 || g.d.playTime - delivered > DELIVERY_GRACE) delete v.ai.owDelivered;
  }
  if (!at) {
    c.inGarage = false;
    return;
  }
  if (c.inGarage) return;
  c.inGarage = true;
  useGarage(g, at);
}

let wired = false;
/** Register the listener and the pursuit cars (once per process). */
export function wireVehicles(): void {
  if (wired) return;
  wired = true;
  registerPursuitCars(pursuitCars);
  registerGarageVehicles({
    damaged(g) {
      const v = isDriving(g) ? playerVehicle(g) : null;
      return !!v && v.alive && v.hp < v.maxHp;
    },
    repair(g) {
      const v = playerVehicle(g);
      if (!v) return;
      v.hp = v.maxHp;
      v.ai.wreckT = -1;
      setFlag(v, Flag.Wrecking, false);
      clearTells(v);
    },
  });
  addVehicleListener({
    theft(g, v, driven) {
      if (!g.spec.open) return;
      if (v.ai.owAlarm) {
        // A vehicle the law watches (a mission's steal target whose text names the law): known at once, one star at least.
        if (reportKnownCrime(g, "theft", v.x, v.y, 1)) delete v.ai.owAlarm;
      } else reportCrime(g, "theft", v.x, v.y);
      if (driven) reportCrime(g, "assault", v.x, v.y);
      // A pursuit car the player takes is theirs now: no longer counted, marked or wailing as one of the chase.
      if (v.ai.owPur) {
        v.ai.owPur = false;
        setFlag(v, Flag.Pursuing, false);
        if (v.flags & Flag.Siren) {
          setFlag(v, Flag.Siren, false);
          g.emit({ t: "vehicle", id: v.id, ref: v.ref, state: "siren_off", x: Math.round(v.x * 100) / 100, y: Math.round(v.y * 100) / 100 });
        }
      }
    },
  });
}
