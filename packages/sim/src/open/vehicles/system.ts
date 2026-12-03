/**
 * The vehicle system as an OpenSystem (id "vehicles", order 10): vehicles, the
 * player driving, AI drivers, ambient traffic and pedestrians.
 *
 * Per tick: `modes` notes where this step's events start and gets a dead player out;
 * `prePlayer` runs getting in and out and the player's driving (true skips the
 * on-foot controller); `entity` moves AI vehicles and pedestrians; `world` resolves
 * contacts, shots and wrecks, scares pedestrians near violence, shows the get-in
 * prompt, streams dynamic vehicles and runs the ambient spawner; `sync` fills
 * state.open.vehicle and owned-vehicle markers.
 */
import { AMBIENT, Flag, OPEN, VEHICLE, type Injection, type SimEvent } from "@gen/spec";
import type { Entity } from "../../entity";
import type { Game } from "../../game";
import type { OpenSystem } from "../systems";
import { core, openArea, reach } from "../core";
import { updateAiVehicle } from "./ai";
import { tickAmbientLife } from "./ambient";
import { giveVehicle } from "./api";
import { resolveContacts, shotsHitVehicles, tickWreck } from "./collide";
import { migrateVehicles, vdata } from "./data";
import { reindexDyn, streamDyn, trackDyn, findDyn, liveDyn } from "./dyn";
import { forwardSpeed, speedOf, statsOf } from "./entity";
import { panicAround, updatePed } from "./peds";
import { canTake, enterable, enterVehicle, exitVehicle, otherInteractCloser, playerVehicle, playerVehicleTick, ride } from "./player";

interface Scratch {
  /** Index into g.events where this step began. */
  evStart: number;
  vehicles: Entity[];
  streamT: number;
}
const scratch = new WeakMap<Game, Scratch>();
function sc(g: Game): Scratch {
  let s = scratch.get(g);
  if (!s) scratch.set(g, (s = { evStart: 0, vehicles: [], streamT: 0 }));
  return s;
}

/** Events that make pedestrians run. */
const VIOLENT: Partial<Record<SimEvent["t"], true>> = { shoot: true, hit: true, death: true, explosion: true, crash: true };

export const vehicleSystem: OpenSystem = {
  id: "vehicles",
  order: 10,

  load(g, fromSave) {
    const d = vdata(g);
    migrateVehicles(d);
    const p = g.player;
    // An area change (a door taken while driving) leaves the vehicle behind: the player is on foot.
    if (!fromSave || !playerVehicle(g)) {
      if (d.drive || p.flags & Flag.Driving) exitVehicle(g, true);
      d.lock = 0;
      d.lockKind = "";
    }
    reindexDyn(g);
    if (!g.area.open) return;
    if (!fromSave) {
      placeStartVehicle(g);
      streamDyn(g, d.drive);
    }
  },

  modes(g) {
    sc(g).evStart = g.events.length;
    const mode = g.d.state.mode;
    if ((mode === "dead" || mode === "won" || mode === "lost") && vdata(g).drive) exitVehicle(g, true);
  },

  prePlayer(g) {
    if (!g.area.open) return false;
    return playerVehicleTick(g);
  },

  /** Vehicles and pedestrians stay live out to the ambient despawn ring (pinned and driven ones anywhere). */
  active(g, e) {
    if (e.kind !== "vehicle" && e.kind !== "ped") return false;
    if (e.ai.owPin || e.ai.drv === "player" || (e.ai.wreckT ?? -1) >= 0) return true;
    // AI drivers with somewhere to go (pursuers, routes, flight) drive whatever the distance.
    const m = e.ai.c?.m;
    if (e.ai.drv === "ai" && m && m !== "park" && m !== "traffic") return true;
    const p = g.player;
    const R = reach(g, AMBIENT.despawn);
    return (e.x - p.x) ** 2 + (e.y - p.y) ** 2 <= R * R;
  },

  entity(g, e) {
    if (e.kind === "vehicle") {
      if (e.id !== vdata(g).drive) updateAiVehicle(g, e);
      tickWreck(g, e);
      return true;
    }
    if (e.kind === "ped") {
      updatePed(g, e);
      return true;
    }
    return false;
  },

  world(g) {
    if (!g.area.open) return;
    const s = sc(g);
    const d = vdata(g);
    const list = s.vehicles;
    list.length = 0;
    for (const e of g.d.state.entities as Entity[]) if (e.kind === "vehicle" && e.alive && !e.gone) list.push(e);
    resolveContacts(g, list);
    shotsHitVehicles(g);
    const v = playerVehicle(g);
    if (v) ride(g, v);
    panicFromEvents(g, s.evStart);
    s.evStart = g.events.length;
    prompt(g, list);
    trackDyn(g);
    if (--d.streamT <= 0) {
      d.streamT = OPEN.streamEvery;
      streamDyn(g, d.drive);
    }
    tickAmbientLife(g);
    // A respawn while driving was handled in modes; keep the count so a later check can compare.
    d.respawns = core(g).respawns;
  },

  sync(g) {
    const view = g.d.state.open;
    if (!view) return;
    const v = playerVehicle(g);
    if (v) {
      const st = statsOf(g, v);
      view.vehicle = {
        entity: v.id, ref: v.ref, name: st.name, kind: st.kind, hp: Math.max(0, Math.ceil(v.hp)), maxHp: v.maxHp,
        speed: Math.round(speedOf(v) * 10) / 10, maxSpeed: st.top, owned: !!(v.flags & Flag.Owned), weapon: st.weapon,
      };
    } else view.vehicle = null;
    const open = openArea(g);
    for (const r of vdata(g).dyn) {
      if (!r.owned || (v && v.ai.dv === r.id)) continue;
      const e = r.live && r.area === g.area.id ? liveDyn(g, r.id) : undefined;
      view.markers.push({
        id: `vehicle:${r.id}`, icon: "vehicle", area: r.area || open?.id || "", x: e?.x ?? r.x, y: e?.y ?? r.y,
        label: statsName(g, r.ref), entity: e?.id, pin: false,
      });
    }
  },

  inject(g, inj: Injection) {
    if ((inj.pos || inj.area) && vdata(g).drive) {
      const p = g.player;
      const x = p.x;
      const y = p.y;
      exitVehicle(g, true);
      p.x = x;
      p.y = y;
    }
    if (inj.vehicle && g.area.open) {
      if (vdata(g).drive) exitVehicle(g, true);
      const e = giveVehicle(g, inj.vehicle);
      if (e) {
        e.x = g.player.x;
        e.y = g.player.y;
        enterVehicle(g, e, true);
      }
    }
  },
};

const statsName = (g: Game, ref: string) => g.spec.vehicles?.find((x) => x.id === ref)?.name ?? ref;

/** The start vehicle, when the world generator did not park it at home already. */
function placeStartVehicle(g: Game): void {
  const d = vdata(g);
  const ref = g.spec.open?.startVehicle;
  if (d.startDone || !ref) return;
  d.startDone = true;
  for (const id in g.world.areas) if (g.world.areas[id]!.spawns.some((s) => s.kind === "vehicle" && s.ref === ref && s.props?.owned)) return;
  const home = g.spec.open?.home;
  giveVehicle(g, ref, home || undefined, "start");
}

/** Pedestrians near this step's violence run (shots, hits, deaths, explosions, crashes). */
function panicFromEvents(g: Game, from: number): void {
  const ev = g.events;
  for (let i = Math.max(0, from); i < ev.length; i++) {
    const e = ev[i]!;
    if (!VIOLENT[e.t]) continue;
    if (e.t === "crash" && e.speed <= VEHICLE.crashSpeed) continue;
    const pt = e as { x?: number; y?: number };
    if (pt.x === undefined || pt.y === undefined) continue;
    panicAround(g, pt.x, pt.y, AMBIENT.fleeRadius);
  }
}

/**
 * The get-in prompt: Flag.Interactable on the vehicle Interact would enter. The prompt always shows on what
 * the press will do: a person or object offered already keeps it while it is at least as near as the
 * vehicle's edge (player.ts gives it the press then), and hands it to the vehicle when the vehicle is nearer.
 */
function prompt(g: Game, list: Entity[]): void {
  for (const v of list) v.flags &= ~Flag.Interactable;
  const d = vdata(g);
  if (d.drive || d.lock > 0 || !g.player.alive || g.d.state.mode !== "playing") return;
  const v = enterable(g);
  let offered = false;
  for (const e of g.d.state.entities as Entity[]) if (e.flags & Flag.Interactable && e.kind !== "vehicle") offered = true;
  if (offered) {
    if (!v || otherInteractCloser(g, v)) return;
    for (const e of g.d.state.entities as Entity[]) if (e.kind !== "vehicle") e.flags &= ~Flag.Interactable;
  }
  if (!v) return;
  v.flags |= Flag.Interactable;
  if (canTake(g, v)) g.hint("vehicle", "Press {interact} to get in.");
}

/** For bots and tests: the player's vehicle's forward speed (0 on foot). */
export function playerSpeed(g: Game): number {
  const v = playerVehicle(g);
  return v ? forwardSpeed(v) : 0;
}

void findDyn;
