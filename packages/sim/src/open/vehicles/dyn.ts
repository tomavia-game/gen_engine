/**
 * Dynamic vehicles: vehicles that must persist out of sight but are not (or no
 * longer) world spawns. A world spawn the player drives away, ambient traffic the
 * player takes, owned and given vehicles, and mission vehicles become records in
 * VehData.dyn. Records stream like spawns: live within OPEN.activeRadius (or always
 * when pinned), stored beyond OPEN.despawnRadius, with their orders and damage kept.
 */
import { Flag, OPEN, VEHICLE } from "@gen/spec";
import { Team, type Entity } from "../../entity";
import type { Game } from "../../game";
import { memory } from "../../area";
import { startTell } from "../../ai/helpers";
import { cache as coreCache } from "../core/data";
import { pin as corePin, reach, unpin as coreUnpin } from "../core";
import { vdata, type DynVehicle } from "./data";
import { makeVehicle } from "./entity";

export function findDyn(g: Game, id: string): DynVehicle | undefined {
  return vdata(g).dyn.find((d) => d.id === id);
}

export function dropDyn(g: Game, id: string): void {
  const d = vdata(g);
  const i = d.dyn.findIndex((x) => x.id === id);
  if (i >= 0) d.dyn.splice(i, 1);
}

/** The live entity of a dynamic record, if it is live. */
export function liveDyn(g: Game, id: string): Entity | undefined {
  for (const e of g.d.state.entities as Entity[]) if (e.kind === "vehicle" && e.ai.dv === id && !e.gone) return e;
  return undefined;
}

/**
 * Make a live vehicle persistent: a world spawn is retired (its uid marked gone so it is
 * never streamed again), ambient traffic stops being ambient, and a record keeps it.
 */
export function adopt(g: Game, v: Entity, opts: { owned?: boolean; pin?: string; key?: string } = {}): DynVehicle {
  const d = vdata(g);
  if (v.uid) {
    const mem = memory(g, g.area.id);
    if (!mem.gone.includes(v.uid)) mem.gone.push(v.uid);
    coreCache(g).live.delete(v.uid);
    v.uid = "";
  }
  v.ai.amb = "";
  let rec = v.ai.dv ? findDyn(g, v.ai.dv) : undefined;
  if (!rec) {
    rec = {
      id: `dv${d.next++}`, ref: v.ref, area: g.area.id, x: v.x, y: v.y, dir: v.dir, hp: v.hp, owned: false, live: true, pin: "",
      key: "", ai: null, flags: v.flags,
    };
    d.dyn.push(rec);
    v.ai.dv = rec.id;
  }
  if (opts.owned) rec.owned = true;
  if (opts.pin !== undefined) rec.pin = opts.pin;
  if (opts.key) rec.key = opts.key;
  if (rec.owned) v.flags |= Flag.Owned;
  if (rec.pin) corePin(v, rec.pin);
  return rec;
}

/** Create a persistent vehicle record (and its entity when it is in the current area and near). */
export function createDyn(
  g: Game, ref: string, area: string, x: number, y: number, dir: number, opts: { owned?: boolean; pin?: string; key?: string; ai?: Record<string, unknown> } = {},
): { rec: DynVehicle; e: Entity | null } {
  const d = vdata(g);
  const rec: DynVehicle = {
    id: `dv${d.next++}`, ref, area, x, y, dir, hp: -1, owned: !!opts.owned, live: false, pin: opts.pin ?? "", key: opts.key ?? "",
    ai: opts.ai ?? null, flags: opts.owned ? Flag.Owned : 0,
  };
  d.dyn.push(rec);
  const e = area === g.area.id && (rec.pin || near(g, x, y, reach(g, OPEN.activeRadius))) ? instantiateDyn(g, rec) : null;
  return { rec, e };
}

const near = (g: Game, x: number, y: number, r: number) => (x - g.player.x) ** 2 + (y - g.player.y) ** 2 <= r * r;

function instantiateDyn(g: Game, rec: DynVehicle): Entity | null {
  const e = makeVehicle(g, rec.ref, rec.x, rec.y, { dir: rec.dir, owned: rec.owned, hp: rec.hp > 0 ? rec.hp : undefined });
  if (!e) return null;
  if (rec.ai) Object.assign(e.ai, structuredClone(rec.ai));
  e.ai.dv = rec.id;
  if (((e.ai.crew as string[] | undefined) ?? []).some((c) => c.startsWith("enemy:"))) e.team = Team.Hostile;
  e.ai.amb = "";
  // The player is never in a stored vehicle.
  if (e.ai.drv === "player") e.ai.drv = "";
  const keep = Flag.Owned | Flag.Siren | Flag.Hostile | Flag.Pursuing | Flag.Wrecking;
  e.flags = (e.flags & ~keep) | (rec.flags & keep);
  if (rec.owned) e.flags |= Flag.Owned;
  e.flags = e.ai.drv === "ai" ? e.flags | Flag.Driving : e.flags & ~Flag.Driving;
  if ((e.ai.wreckT ?? -1) >= 0) {
    e.hp = 0;
    startTell(e, g, "wreck", "circle", e.x, e.y, VEHICLE.explodeRadius, 0, 0, Math.max(0.5, e.ai.wreckT));
  }
  if (rec.pin) corePin(e, rec.pin);
  else coreUnpin(e);
  rec.live = true;
  return e;
}

function store(g: Game, rec: DynVehicle, e: Entity): void {
  snapshot(rec, e);
  rec.live = false;
  g.remove(e);
}

function snapshot(rec: DynVehicle, e: Entity): void {
  rec.x = e.x;
  rec.y = e.y;
  rec.dir = e.dir;
  rec.hp = e.hp;
  rec.flags = e.flags;
  const ai: Record<string, unknown> = { ...e.ai };
  delete ai.owPin;
  rec.ai = structuredClone(ai);
}

/** After an area load: which records are live is read back from the entity list. */
export function reindexDyn(g: Game): void {
  const seen = new Set<string>();
  for (const e of g.d.state.entities as Entity[]) if (e.kind === "vehicle" && e.ai.dv && !e.gone) seen.add(e.ai.dv);
  for (const r of vdata(g).dyn) r.live = seen.has(r.id);
}

/** Keep live records' positions current (cheap; a door taken while driving must not lose the car). */
export function trackDyn(g: Game): void {
  const d = vdata(g);
  if (!d.dyn.length) return;
  for (const e of g.d.state.entities as Entity[]) {
    if (e.kind !== "vehicle" || !e.ai.dv || e.gone) continue;
    const rec = findDyn(g, e.ai.dv);
    if (!rec) continue;
    rec.x = e.x;
    rec.y = e.y;
    rec.dir = e.dir;
    rec.hp = e.hp;
    rec.flags = e.flags;
  }
}

/** Stream records of the current area in and out by distance (same radii as world spawns). */
export function streamDyn(g: Game, driving: number): void {
  const d = vdata(g);
  const R2 = reach(g, OPEN.activeRadius) ** 2;
  const D2 = reach(g, OPEN.despawnRadius) ** 2;
  const p = g.player;
  for (const rec of d.dyn) {
    if (rec.area !== g.area.id) continue;
    if (rec.live) {
      const e = liveDyn(g, rec.id);
      if (!e) {
        rec.live = false;
        continue;
      }
      snapshot(rec, e);
      if (!rec.pin && e.id !== driving && (e.x - p.x) ** 2 + (e.y - p.y) ** 2 > D2) store(g, rec, e);
    } else if (rec.pin || (rec.x - p.x) ** 2 + (rec.y - p.y) ** 2 <= R2) instantiateDyn(g, rec);
  }
}

/** Pin or unpin a record and its live entity (missions keep their vehicles live). */
export function pinDyn(g: Game, id: string, owner: string): void {
  const rec = findDyn(g, id);
  if (!rec) return;
  rec.pin = owner;
  const e = liveDyn(g, id);
  if (e) owner ? corePin(e, owner) : coreUnpin(e);
  else if (owner && rec.area === g.area.id) instantiateDyn(g, rec);
}
