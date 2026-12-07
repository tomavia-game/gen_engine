/**
 * The crime system as an OpenSystem (order 20): wanted level, factions, arsenal, money.
 *
 * It learns what the player did from the step's events (hits, kills, broken objects,
 * money), so the combat code needs no crime hooks: `hit` events whose source is on the
 * player's team are assaults on the victim's faction, killing blows are murders. Each
 * event is read once, in the `world` hook (while killed entities are still indexed) or,
 * for events emitted later in the step, in `sync`.
 */
import { FACTION, type MapMarker, type SimEvent } from "@gen/spec";
import { Team, type Entity } from "../../entity";
import type { Game } from "../../game";
import { core } from "../core";
import type { OpenSystem } from "../systems";
import { addToWheel, applyPrimary, arsenalView, hasArsenal, selectWeapon, tickArsenal, wheel } from "./arsenal";
import { crime, migrateCrime } from "./data";
import { dropMoney, moneySeen, money, settleMoney } from "./economy";
import { changeRep, classify, faction, factionOf, FACTION_KINDS_IMPL, lawFaction, provoke, setRep } from "./factions";
import { dropPursuers, tickPursuit } from "./pursuit";
import { clearWanted, hasWanted, reportCrime, setStars, tickWanted, wantedView } from "./wanted";
import { adoptCrew, tickGarageDriveIn } from "./vehicles";
import { isDriving, playerVehicle } from "../vehicles";

/** Where reading the event list stopped (per Game, never saved: a save is taken between steps). */
const cursors = new WeakMap<Game, { list: SimEvent[]; i: number }>();

function scanEvents(g: Game): void {
  let cur = cursors.get(g);
  if (!cur || cur.list !== g.events) {
    cur = { list: g.events, i: 0 };
    cursors.set(g, cur);
  }
  const list = g.events;
  for (; cur.i < list.length; cur.i++) onEvent(g, list[cur.i]!);
}

function byPlayer(g: Game, source: number): boolean {
  if (source === g.player.id) return true;
  if (source === playerVehicle(g)?.id) return true;
  const s = g.byId.get(source);
  return !!s && s.team === Team.Player;
}

function onEvent(g: Game, ev: SimEvent): void {
  switch (ev.t) {
    case "money":
      moneySeen(g, ev.total);
      return;
    case "hit": {
      if (!byPlayer(g, ev.source)) return;
      const t = g.byId.get(ev.target);
      if (!t) return;
      if (t.kind === "enemy") onAssault(g, t, ev.killed, ev.x, ev.y);
      else if (t.kind === "ped") onBystander(g, t, ev.killed, ev.x, ev.y);
      // Law cars: only shots count (crashes in a chase are the chase, not a new crime).
      else if (t.kind === "vehicle" && ev.source === g.player.id && isLawVehicle(g, t) && !t.ai.owHit) {
        t.ai.owHit = true;
        reportCrime(g, "law", ev.x, ev.y);
      }
      return;
    }
    case "object":
      if (ev.state === "break") reportCrime(g, "vandalism", ev.x, ev.y);
      return;
  }
}

/** The player hit (or felled) a faction member. */
function onAssault(g: Game, e: Entity, killed: boolean, x: number, y: number): void {
  const fac = factionOf(g, e);
  const f = faction(g, fac);
  if (!f) return;
  const kind = FACTION_KINDS_IMPL[f.kind] ?? FACTION_KINDS_IMPL.gang!;
  const bystander = !!e.ai.owNeu;
  // A law member who is already after the player and runs into their car is part of the chase, not a new crime.
  const charged = !(kind.crime === "law" && !bystander && isDriving(g));
  if (!e.ai.owHit) {
    e.ai.owHit = true;
    changeRep(g, fac, FACTION.assault);
    if (kind.crime === "law" && charged) reportCrime(g, "law", x, y);
    else if (kind.crime && bystander) reportCrime(g, "assault", x, y);
  }
  provoke(g, e);
  if (killed) {
    changeRep(g, fac, FACTION.kill);
    if ((kind.crime === "law" && charged) || (kind.crime && bystander)) reportCrime(g, "murder", x, y);
    dropMoney(g, e, x, y);
  }
}

/** The player hurt (or killed) a pedestrian: assault, or with a vehicle a vehicle crime; a kill is murder. */
function onBystander(g: Game, e: Entity, killed: boolean, x: number, y: number): void {
  if (!e.ai.owHit) {
    e.ai.owHit = true;
    reportCrime(g, isDriving(g) ? "vehicle" : "assault", x, y);
  }
  if (killed) reportCrime(g, "murder", x, y);
}

function isLawVehicle(g: Game, v: Entity): boolean {
  if (v.ai.owPur || v.ai.owRet) return true;
  return !!lawFaction(g)?.vehicles.includes(v.ref) && !playerVehicle(g);
}

/** Respawn: the slate is wiped (core.respawns moved). */
function checkRespawn(g: Game): void {
  const c = crime(g);
  const n = core(g).respawns;
  if (c.respawns === n) return;
  c.respawns = n;
  c.witnesses.length = 0;
  if (hasWanted(g)) clearWanted(g);
  dropPursuers(g);
}

export const crimeSystem: OpenSystem = {
  id: "crime",
  order: 20,

  load(g) {
    migrateCrime(g, crime(g));
    cursors.delete(g);
    wheel(g);
  },

  /** Pursuers stay awake beyond the room range: they close in from the spawn ring. */
  active(_g, e) {
    return !!e.ai.owPur;
  },

  world(g) {
    scanEvents(g);
    checkRespawn(g);
    tickWanted(g);
    for (const e of g.d.state.entities as Entity[]) {
      if (e.kind !== "enemy" || !e.alive || e.gone) continue;
      adoptCrew(g, e);
      classify(g, e);
    }
    tickPursuit(g);
    tickGarageDriveIn(g);
    tickArsenal(g);
  },

  sync(g) {
    scanEvents(g);
    settleMoney(g);
    const v = g.d.state.open;
    if (!v) return;
    v.wanted = wantedView(g);
    v.arsenal = arsenalView(g);
    v.money = money(g);
    const c = crime(g);
    const rep: Record<string, number> = {};
    for (const f of g.spec.factions ?? []) rep[f.id] = c.rep[f.id] ?? 0;
    v.rep = rep;
    if (c.stars > 0 && g.area.open) pursuerMarkers(g, v.markers);
  },

  ui(g, cmd) {
    if (cmd.type !== "select_weapon" || !g.spec.open?.arsenal) return false;
    const i = wheel(g).indexOf(cmd.weapon);
    if (i >= 0 && (g.d.state.mode === "playing" || g.d.state.mode === "menu")) selectWeapon(g, i);
    return true;
  },

  inject(g, inj) {
    if (inj.rep) for (const id in inj.rep) setRep(g, id, inj.rep[id]!);
    if (inj.wanted !== undefined && hasWanted(g)) {
      setStars(g, inj.wanted);
      const c = crime(g);
      c.lastX = g.player.x;
      c.lastY = g.player.y;
    }
    if (inj.items) {
      // Injected inventories are the new truth: no money event for them.
      crime(g).money = money(g);
      // Weapon items held join the wheel as if picked up (a playtest's injected start holds
      // the guns a playthrough would have bought or been given).
      if (hasArsenal(g)) {
        const inv = g.d.state.player.inventory;
        for (const it of g.spec.items) if (it.kind === "weapon" && it.ref && (inv[it.id] ?? 0) > 0 && !wheel(g).includes(it.ref)) addToWheel(g, it.ref);
      }
      applyPrimary(g);
    }
  },
};

function pursuerMarkers(g: Game, out: MapMarker[]): void {
  const law = lawFaction(g);
  for (const e of g.d.state.entities as Entity[]) {
    // Pursuit cars too: the map shows a chase coming before it arrives.
    if ((e.kind !== "enemy" && e.kind !== "vehicle") || !e.alive || e.gone || !e.ai.owPur) continue;
    out.push({ id: `pursuer:${e.id}`, icon: "enforcer", area: g.area.id, x: Math.round(e.x * 10) / 10, y: Math.round(e.y * 10) / 10, label: law?.name ?? "", entity: e.id, pin: false });
  }
}
