import { Flag, SIM_DOOR_CLEAR, Tile, VEHICLE, type Area } from "@gen/spec";
import { Team, type Entity } from "../../entity";
import type { Game } from "../../game";
import { markPoint, openArea, worldPoint } from "../core";
import { pursue } from "./ai";
import { vdata } from "./data";
import { boxBlocked } from "./drive";
import { adopt, createDyn, liveDyn } from "./dyn";
import { makeVehicle, type VehicleOptions } from "./entity";
import { netOf, nearestEdge, lanePoint, edgeDir, type NetEdge, type RoadNet } from "./roads";
import { vehicleStats, type VehStats } from "./stats";
import { removeVehicle } from "./collide";
import { kindBlocksAt } from "./kinds";

export interface SpawnVehicleOptions extends VehicleOptions {
  keep?: boolean;
  pin?: string;
}

export function spawnVehicle(g: Game, ref: string, x: number, y: number, o: SpawnVehicleOptions = {}): Entity | null {
  const st = vehicleStats(g.spec, ref);
  if (!st) {
    g.warnOnce(`vehicle:${ref}`, `unknown vehicle "${ref}" not spawned`);
    return null;
  }
  const at = freeBox(g, g.area, st, x, y, 12) ?? { x, y };
  const v = makeVehicle(g, ref, at.x, at.y, o);
  if (!v) return null;
  if (o.keep || o.pin) adopt(g, v, { owned: o.owned, pin: o.pin ?? "" });
  return v;
}

export function placePoint(g: Game, key: string): { area: string; x: number; y: number } | null {
  const pt = markPoint(g, key);
  if (!pt) return null;
  const open = openArea(g);
  if (!open || pt.area === open.id) return pt;
  const w = worldPoint(g, pt.area, pt.x, pt.y);
  return w ? { area: open.id, x: w.x, y: w.y } : pt;
}

export function giveVehicle(g: Game, ref: string, at?: string | { x: number; y: number }, key = ""): Entity | null {
  const st = vehicleStats(g.spec, ref);
  const open = openArea(g);
  if (!st || !open) {
    if (!st) g.warnOnce(`vehicle:${ref}`, `unknown vehicle "${ref}" not given`);
    return null;
  }
  let x: number;
  let y: number;
  if (typeof at === "string" && at) {
    const pt = placePoint(g, at);
    if (!pt) {
      g.warnOnce(`give_vehicle:${at}`, `give_vehicle: nothing called "${at}" in the world`);
      return null;
    }
    x = pt.x;
    y = pt.y;
  } else if (at && typeof at === "object") {
    x = at.x;
    y = at.y;
  } else if (g.area === open) {
    x = g.player.x;
    y = g.player.y;
  } else {
    const w = worldPoint(g, g.area.id, g.player.x, g.player.y);
    x = w?.x ?? open.w / 2;
    y = w?.y ?? open.h / 2;
  }
  if (key) {
    const d = vdata(g);
    for (const r of d.dyn.filter((r) => r.key === key)) {
      const e = liveDyn(g, r.id);
      if (e) removeVehicle(g, e);
      const i = d.dyn.indexOf(r);
      if (i >= 0) d.dyn.splice(i, 1);
    }
  }
  const spot = kerbSpot(g, open, st, x, y) ?? { x, y, dir: 0 };
  const { e } = createDyn(g, ref, open.id, spot.x, spot.y, spot.dir, { owned: true, key });
  if (e) vdata(g).lastSpawned.push(e.id);
  return e;
}

export function spawnAt(g: Game, ref: string, at: string, n: number, enemy: string, pinOwner = "spawn_vehicle"): Entity[] {
  const st = vehicleStats(g.spec, ref);
  const open = openArea(g);
  if (!st || !open) return [];
  const pt = at ? placePoint(g, at) : { area: open.id, x: g.player.x, y: g.player.y };
  if (!pt) {
    g.warnOnce(`spawn_vehicle:${at}`, `spawn_vehicle: nothing called "${at}" in the world`);
    return [];
  }
  const out: Entity[] = [];
  const taken: { x: number; y: number }[] = [];
  const ai = enemy ? { crew: [`enemy:${enemy}`], drv: "ai", c: { m: "park" } } : undefined;
  for (let i = 0; i < Math.max(1, n); i++) {
    const spot = kerbSpot(g, open, st, pt.x, pt.y, taken) ?? { x: pt.x, y: pt.y, dir: 0 };
    taken.push(spot);
    const { e } = createDyn(g, ref, open.id, spot.x, spot.y, spot.dir, { pin: pinOwner, ai });
    if (e) {
      if (enemy) {
        e.team = Team.Hostile;
        e.flags |= Flag.Hostile;
        pursue(e, g.player.id, true);
      }
      out.push(e);
      vdata(g).lastSpawned.push(e.id);
    }
  }
  return out;
}

function tileAt(g: Game, a: Area, x: number, y: number): number {
  if (a === g.area) return g.grid.at(x, y);
  if (x < 0 || y < 0 || x >= a.w || y >= a.h) return Tile.Solid;
  return a.tiles[y * a.w + x]!;
}

function boxFree(g: Game, a: Area, st: VehStats, x: number, y: number, taken: { x: number; y: number }[] = []): boolean {
  if (a === g.area) {
    if (boxBlocked(g, st, x, y)) return false;
  } else {
    const r = st.size / 2 - 1e-4;
    for (let ty = Math.floor(y - r); ty <= Math.floor(y + r); ty++)
      for (let tx = Math.floor(x - r); tx <= Math.floor(x + r); tx++) if (kindBlocksAt(st.impl, tileAt(g, a, tx, ty), a, tx, ty)) return false;
  }
  for (const t of taken) if ((t.x - x) ** 2 + (t.y - y) ** 2 < (st.size + 0.6) ** 2) return false;
  if (a === g.area) {
    const s = st.size / 2 + 0.6;
    for (const o of g.spatial.query(x - s - 1, y - s - 1, x + s + 1, y + s + 1, g.q3)) {
      if (!o.alive || o.gone || o.kind === "projectile" || o.kind === "zone" || o.kind === "pickup") continue;
      if (Math.abs(o.x - x) < s + o.w / 2 && Math.abs(o.y - y) < s + o.h / 2) return false;
    }
  }
  return true;
}

export function freeBox(g: Game, a: Area, st: VehStats, x: number, y: number, maxR: number, taken: { x: number; y: number }[] = []): { x: number; y: number } | null {
  if (boxFree(g, a, st, x, y, taken)) return { x, y };
  for (let r = 0.5; r <= maxR; r += 0.5) {
    let best: { x: number; y: number } | null = null;
    let bd = Infinity;
    const n = Math.max(8, Math.ceil(r * 8));
    for (let k = 0; k < n; k++) {
      const u = (k / n) * 8 - 4;
      let dx: number;
      let dy: number;
      if (u < -2) (dx = -1), (dy = u + 3);
      else if (u < 0) (dx = u + 1), (dy = 1);
      else if (u < 2) (dx = 1), (dy = u - 1);
      else (dx = 3 - u), (dy = -1);
      const px = x + dx * r;
      const py = y + dy * r;
      if (!boxFree(g, a, st, px, py, taken)) continue;
      const d = (px - x) ** 2 + (py - y) ** 2;
      if (d < bd) (bd = d), (best = { x: px, y: py });
    }
    if (best) return best;
  }
  return null;
}

export function kerbSpot(g: Game, a: Area, st: VehStats, x: number, y: number, taken: { x: number; y: number }[] = [], far = true): { x: number; y: number; dir: number } | null {
  const near = kerbNear(g, a, st, x, y, taken, 24, 16);
  if (near || !far) return near;
  const ep = nearestEdge(netOf(a), x, y, Math.max(a.w, a.h), st.impl.roads);
  return ep ? kerbNear(g, a, st, ep.x, ep.y, taken, 24, 16) : kerbNear(g, a, st, x, y, taken, 0, 48);
}

function kerbNear(g: Game, a: Area, st: VehStats, x: number, y: number, taken: { x: number; y: number }[], laneR: number, boxR: number): { x: number; y: number; dir: number } | null {
  const net = netOf(a);
  let atDoor: { x: number; y: number; dir: number } | null = null;
  for (const ep of laneR > 0 ? edgesNear(net, x, y, laneR, st.impl.roads) : []) {
    const e = ep.edge;
    const kerb = Math.max(0.5, e.w / 2 - st.size / 2 - 0.1);
    for (let k = 0; k <= 12; k++) {
      const dt = (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 1.5;
      const t = ep.t + dt;
      if (t < 2 || t > e.len - 2) continue;
      for (const from of [e.a, e.b]) {
        const tt = from === e.a ? t : e.len - t;
        const p = lanePoint(net, e, from, tt, kerb);
        if (!boxFree(g, a, st, p.x, p.y, taken)) continue;
        const d = edgeDir(e, from);
        const spot = { x: p.x, y: p.y, dir: Math.atan2(d.y, d.x) };
        if ((g.spec.meta.sim ?? 1) >= SIM_DOOR_CLEAR && byDoor(a, st, p.x, p.y)) {
          atDoor ??= spot;
          continue;
        }
        return spot;
      }
    }
  }
  if (atDoor) return atDoor;
  const f = freeBox(g, a, st, x, y, boxR, taken);
  if (!f) return null;
  const to = nearestEdge(net, f.x, f.y, Math.max(laneR, boxR, 8), st.impl.roads);
  return { ...f, dir: to && to.d > 0.5 ? Math.atan2(to.y - f.y, to.x - f.x) : 0 };
}

export function byDoor(a: Area, st: VehStats, x: number, y: number): boolean {
  const r = st.size / 2 + VEHICLE.doorClear;
  for (const ex of a.exits) {
    const q = ex.rect;
    const dx = Math.max(q.x - x, 0, x - (q.x + q.w));
    const dy = Math.max(q.y - y, 0, y - (q.y + q.h));
    if (dx < r && dy < r) return true;
  }
  return false;
}

function edgesNear(net: RoadNet, x: number, y: number, maxD: number, kinds: readonly string[], most = 6): { edge: NetEdge; t: number; d: number }[] {
  const out: { edge: NetEdge; t: number; d: number }[] = [];
  for (const e of net.edges) {
    if (!kinds.includes(e.kind)) continue;
    const p = net.nodes[e.a]!;
    const t = Math.max(0, Math.min(e.len, (x - p.x) * e.dx + (y - p.y) * e.dy));
    const d = Math.sqrt((p.x + e.dx * t - x) ** 2 + (p.y + e.dy * t - y) ** 2);
    if (d <= maxD) out.push({ edge: e, t, d });
  }
  out.sort((u, v) => u.d - v.d || u.edge.i - v.edge.i);
  return out.slice(0, most);
}
