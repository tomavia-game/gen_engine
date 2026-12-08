/**
 * Ambient traffic and pedestrians around the player (docs/OPENWORLD.md, "Traffic and
 * pedestrians"). Every AMBIENT.every ticks: remove ambient entities beyond
 * AMBIENT.despawn that are off screen, then add up to AMBIENT.tries new ones in the
 * ring AMBIENT.ringMin..ringMax, never on screen (`spawnOk`), never past the entity
 * budget (`room`), up to AMBIENT.cars / AMBIENT.peds of the tier of the district
 * the player is in. Cars that gave up waiting in a jam (`ai.gaveUp`) are removed once off
 * screen and do not count toward the cap. Cars spawn in the right-hand lane of a road edge, boats on water
 * lanes, pedestrians on sidewalks; each spawn point's own district must have traffic
 * (or pedestrians) too.
 */
import { AMBIENT, districtAt, type DistrictInfo, type GameSpec, type Vehicle } from "@gen/spec";
import type { Entity } from "../../entity";
import type { Game } from "../../game";
import { isPinned, onScreen, reach, ringPoint, room, spawnOk } from "../core";
import { joinTraffic } from "./ai";
import { vdata } from "./data";
import { boxBlocked } from "./drive";
import { makeVehicle } from "./entity";
import { spawnPed } from "./peds";
import { edgeDir, lanePoint, laneOffset, nearestEdge, roadNet, sidewalkOffset, type EdgeKind } from "./roads";
import { vehicleStats } from "./stats";

const district = (g: Game, x: number, y: number): DistrictInfo | undefined => {
  const o = g.area.open;
  if (!o) return undefined;
  const id = districtAt(g.area, x, y);
  return o.districts.find((d) => d.regionId === id);
};

export function tickAmbientLife(g: Game): void {
  if (!g.area.open) return;
  const d = vdata(g);
  if (--d.ambT > 0) return;
  d.ambT = AMBIENT.every;
  const p = g.player;
  const D2 = reach(g, AMBIENT.despawn) ** 2;
  let cars = 0;
  let peds = 0;
  for (const e of g.d.state.entities as Entity[]) {
    const amb = e.ai.amb;
    if (!amb || e.gone) continue;
    if (e.kind === "vehicle" && e.id === d.drive) continue;
    const far = (e.x - p.x) ** 2 + (e.y - p.y) ** 2 > D2;
    // A car that gave up waiting (ai.ts, AMBIENT.giveUp) is replaced as soon as nobody sees it go,
    // and never holds a place under the cap: stalled cars must not keep moving ones from coming.
    const gaveUp = amb === "traffic" && !!e.ai.gaveUp;
    if ((far || gaveUp) && !onScreen(g, e.x, e.y) && !isPinned(e)) {
      g.remove(e);
      continue;
    }
    if (amb === "traffic" && !gaveUp) cars++;
    else if (amb === "ped") peds++;
  }
  if (!p.alive || g.d.state.mode !== "playing") return;
  const here = district(g, p.x, p.y);
  const carCap = AMBIENT.cars[clampTier(here?.traffic)] ?? 0;
  const pedCap = AMBIENT.peds[clampTier(here?.peds)] ?? 0;
  for (let i = 0; i < AMBIENT.tries; i++) {
    if (cars < carCap && room(g) > 0 && spawnCar(g)) cars++;
    if (peds < pedCap && room(g) > 0 && spawnPedestrian(g)) peds++;
  }
}

const clampTier = (t: number | undefined) => Math.max(0, Math.min(5, t ?? 0));

/** Vehicles that may appear in traffic on an edge of this kind in this district, with their weights. */
function trafficPool(spec: GameSpec, region: string, water: boolean): Vehicle[] {
  return (spec.vehicles ?? []).filter((v) => {
    if (v.traffic <= 0) return false;
    const st = vehicleStats(spec, v.id);
    if (!st || !st.impl.traffic) return false;
    if (water !== (st.kind === "boat")) return false;
    return !v.regions.length || v.regions.includes(region);
  });
}

function pickWeighted<T extends { traffic: number }>(g: Game, list: T[]): T {
  let total = 0;
  for (const x of list) total += x.traffic;
  let r = g.rand() * total;
  for (const x of list) {
    r -= x.traffic;
    if (r <= 0) return x;
  }
  return list[list.length - 1]!;
}

/**
 * A lane point in the ring around the player, off screen, on an edge of the given
 * kinds, with its direction of travel; null when this try found none. Also used for
 * pursuers (S3) and mission spawns.
 */
export function roadSpawnPoint(
  g: Game, min: number, max: number, kinds: readonly EdgeKind[], size: number,
): { x: number; y: number; dir: number; edge: number; from: number; region: string } | null {
  const net = roadNet(g);
  if (!net) return null;
  const pt = ringPoint(g, min, max);
  const ep = nearestEdge(net, pt.x, pt.y, 10, kinds);
  if (!ep) return null;
  const e = ep.edge;
  const from = g.rand() < 0.5 ? e.a : e.b;
  const t = from === e.a ? ep.t : e.len - ep.t;
  if (t < 3 || t > e.len - 3) return null;
  const at = lanePoint(net, e, from, t, laneOffset(e));
  const p = g.player;
  const d2 = (at.x - p.x) ** 2 + (at.y - p.y) ** 2;
  if (d2 < min * min * 0.8 || !spawnOk(g, at.x, at.y)) return null;
  // Clear of other vehicles and walkers.
  const gap = AMBIENT.carGap;
  for (const o of g.spatial.query(at.x - gap, at.y - gap, at.x + gap, at.y + gap, g.q3)) {
    if (!o.alive || o.gone) continue;
    const r = o.kind === "vehicle" ? gap : size;
    if ((o.x - at.x) ** 2 + (o.y - at.y) ** 2 < r * r) return null;
  }
  const dir = edgeDir(e, from);
  return { x: at.x, y: at.y, dir: Math.atan2(dir.y, dir.x), edge: e.i, from, region: districtAt(g.area, at.x, at.y) };
}

function spawnCar(g: Game): boolean {
  const water = g.rand() < 0.25;
  const kinds: EdgeKind[] = water ? ["water"] : ["street", "avenue"];
  const sp = roadSpawnPoint(g, reach(g, AMBIENT.ringMin), reach(g, AMBIENT.ringMax), kinds, 2);
  if (!sp) return false;
  const dist = district(g, sp.x, sp.y);
  if (!dist || dist.traffic <= 0) return false;
  const pool = trafficPool(g.spec, sp.region, water);
  if (!pool.length) return false;
  const def = pickWeighted(g, pool);
  const st = vehicleStats(g.spec, def.id)!;
  if (boxBlocked(g, st, sp.x, sp.y)) return false;
  const peds = (g.spec.peds ?? []).filter((x) => !x.regions.length || x.regions.includes(sp.region));
  const driver = peds.length ? [`ped:${peds[Math.floor(g.rand() * peds.length) % peds.length]!.id}`] : [];
  const v = makeVehicle(g, def.id, sp.x, sp.y, { dir: sp.dir, crew: driver, driven: true });
  if (!v) return false;
  v.ai.amb = "traffic";
  if (!joinTraffic(g, v)) {
    g.remove(v);
    return false;
  }
  // Already rolling at traffic speed so it does not block the lane while it starts.
  const sp0 = st.top * 0.35;
  v.vx = Math.cos(v.dir) * sp0;
  v.vy = Math.sin(v.dir) * sp0;
  v.ai.spd = sp0;
  return true;
}

function spawnPedestrian(g: Game): boolean {
  const net = roadNet(g);
  if (!net) return false;
  const pt = ringPoint(g, reach(g, AMBIENT.ringMin), reach(g, AMBIENT.ringMax));
  const ep = nearestEdge(net, pt.x, pt.y, 10, ["street", "avenue", "path"]);
  if (!ep) return false;
  const e = ep.edge;
  const side = (g.rand() < 0.5 ? -1 : 1) * sidewalkOffset(e);
  const at = lanePoint(net, e, e.a, ep.t, side);
  const tx = Math.floor(at.x);
  const ty = Math.floor(at.y);
  if (g.grid.at(tx, ty) !== 0 || !spawnOk(g, at.x, at.y)) return false;
  const dist = district(g, at.x, at.y);
  if (!dist || dist.peds <= 0) return false;
  const pool = (g.spec.peds ?? []).filter((x) => !x.regions.length || x.regions.includes(dist.regionId));
  if (!pool.length) return false;
  const def = pool[Math.floor(g.rand() * pool.length) % pool.length]!;
  return !!spawnPed(g, def.id, at.x, at.y);
}
