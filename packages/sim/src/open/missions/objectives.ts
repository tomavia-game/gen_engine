/**
 * The ten open-world objective types (docs/OPENWORLD.md, "Missions"): progress for the
 * core quest engine (OBJECTIVE_IMPLS) and the counters behind it. Counters live in the
 * stage record (data.ts), are updated once per playing tick and on signals, and count
 * only what happens during the stage, so a retried stage starts again from zero.
 */
import { BLOCKS, MISSION, type Objective } from "@gen/spec";
import type { QuestData } from "../../data";
import type { Game } from "../../game";
import type { ObjectiveImpl } from "../../logic/quests";
import { core } from "../core";
import { stageOf, type StageData } from "./data";
import { missionDeps, vehicleSpeed } from "./deps";
import { tickEscort } from "./escort";
import { destination, destroyVehicles, landmarkPoint, objectsBroken, tagged } from "./places";
import { markDelivered } from "./park";
import { tickRace } from "./race";
import { ramChased } from "./ram";
import { gathered } from "../survival/api";

const counter = (g: Game, q: QuestData, key: string): number => stageOf(g, q.id)?.c[key] ?? 0;

const near = (ax: number, ay: number, bx: number, by: number, r: number) => (ax - bx) ** 2 + (ay - by) ** 2 <= r * r;

/** Is faction `ref` the law, the faction the wanted level belongs to? */
export function isLawFaction(g: Game, ref: string): boolean {
  if (!ref) return false;
  if (g.spec.open?.wanted?.faction === ref) return true;
  return g.spec.factions?.find((f) => f.id === ref)?.kind === "law";
}

/**
 * Has the player shaken off the pursuit an escape objective names? Without a faction: the wanted
 * level is under the bound. With one: none of its members sees the player, and in a mission
 * (`stars`) with the law named the wanted level is under the bound as well: the law's pursuit is
 * its stars, and a stage that passed while they were still on was never played (round A).
 */
export function escaped(g: Game, o: Objective, stars = false): boolean {
  const deps = missionDeps();
  const under = () => deps.wanted(g) < Math.max(1, o.n);
  if (!o.ref) return under();
  if (deps.seenBy(g, o.ref)) return false;
  return !stars || !isLawFaction(g, o.ref) || under();
}

export const MISSION_OBJECTIVES: Record<string, ObjectiveImpl> = {
  escape: {
    // One tick has to pass: the stage's begin actions may just have raised the wanted level.
    progress: (g, o, q) => {
      const s = stageOf(g, q.id);
      // An arrest clears the stars; it is not an escape (arrest.ts fails the stage).
      return (s?.t ?? 0) > 0 && !s?.c.arrested && escaped(g, o, !!s?.c.since) ? 1 : 0;
    },
    goal: () => 1,
  },
  chase: { progress: (g, _o, q) => counter(g, q, "caught"), goal: () => 1 },
  race: { progress: (g, _o, q) => counter(g, q, "gate"), goal: (_g, o) => Math.max(1, o.n) },
  escort: { progress: (g, _o, q) => counter(g, q, "arrived"), goal: () => 1 },
  steal: { progress: (g, _o, q) => counter(g, q, "delivered"), goal: () => 1 },
  destroy: { progress: (g, o, q) => objectsBroken(g, o.ref) + counter(g, q, "wrecked") },
  gather: { progress: (g, _o, q) => counter(g, q, "gathered") },
  craft: { progress: (g, _o, q) => counter(g, q, "crafted") },
  build: { progress: (g, _o, q) => counter(g, q, "placed") },
  drive: { progress: (g, _o, q) => counter(g, q, "arrived"), goal: () => 1 },
};

// These objectives exist only in open worlds. Should one reach a regional game (compile and
// the static checks keep them out), it counts as met rather than holding the quest forever.
for (const impl of Object.values(MISSION_OBJECTIVES)) {
  const progress = impl.progress;
  impl.progress = (g, o, q) => (g.spec.open ? progress(g, o, q) : Math.max(1, impl.goal?.(g, o) ?? o.n));
}

/**
 * Throttle share for a chased vehicle: at most MISSION.chaseShare of the top speed of the
 * vehicle the player drives (on foot: of the fastest common car in the spec's traffic,
 * one anyone can take), so a chase can be won in whatever the player is driving.
 */
export function chaseShare(g: Game, ref: string): number {
  const own = vehicleSpeed(g.spec, ref);
  if (own <= 0) return 1;
  const cur = missionDeps().vehicle(g);
  let best = cur ? vehicleSpeed(g.spec, cur.ref) : 0;
  if (!best) for (const v of g.spec.vehicles ?? []) if (v.traffic >= 2 && v.kind !== "boat") best = Math.max(best, vehicleSpeed(g.spec, v.id));
  if (best <= 0) return 1;
  return Math.max(0.2, Math.min(1, (MISSION.chaseShare * best) / own));
}

/** Counters a stage starts from (the survival system's gathered count for gather). */
export function initCounters(g: Game, s: StageData, o: Objective): void {
  s.c = {};
  s.inv = {};
  if (o.type === "gather") s.inv[o.ref] = gathered(g, o.ref);
}

/** Per playing tick, for one active stage. */
export function tickObjective(g: Game, s: StageData, o: Objective): void {
  const deps = missionDeps();
  const p = g.player;
  switch (o.type) {
    case "gather":
      // Gathering counts what was mined or harvested during the stage, not what is held.
      s.c.gathered = Math.max(0, gathered(g, o.ref) - (s.inv[o.ref] ?? 0));
      break;
    case "chase": {
      // The target lives in the area the stage spawned it in: elsewhere (an interior) it is
      // only out of sight, not caught.
      if (s.spawnArea && g.area.id !== s.spawnArea) break;
      const list = tagged(g, s.quest).filter((e) => e.ref === o.ref);
      const alive = list.filter((e) => !deps.wrecked(g, e) && e.alive);
      if (list.length) s.c.seen = 1;
      if (s.c.seen && !alive.length) s.c.caught = 1;
      // The target waits where it was spawned until the player comes within chaseStart in a vehicle,
      // or hurts it, then runs: a chase begins in reach and with a ride, wherever the stage was taken
      // (and on every retry). A target spawned beside the place the mission is taken does not drive
      // off while the player is still on foot looking for a vehicle (round A: ringside-couriers-04).
      // A chased walker (no vehicle) runs once the player is within chaseStart, on foot or not.
      // Hurt, it runs only with the player within chaseEscape: a scrape from traffic or the law far off would
      // otherwise start the chase, arm "got away" and fail it before the player ever saw the target (review m1).
      if (!s.c.go && alive.some((e) => ((e.kind !== "vehicle" || !!deps.vehicle(g)) && near(e.x, e.y, p.x, p.y, MISSION.chaseStart)) || (e.hp < e.maxHp && near(e.x, e.y, p.x, p.y, MISSION.chaseEscape)))) s.c.go = 1;
      if (s.c.go) ramChased(g, s, alive);
      const dest = destination(g, o);
      for (const e of alive) {
        if (!s.c.go) deps.hold(g, e);
        else if (dest && dest.area === g.area.id) deps.driveTo(g, e, dest.x, dest.y, chaseShare(g, e.ref));
      }
      break;
    }
    case "race":
      tickRace(g, s, o);
      break;
    case "escort":
      tickEscort(g, s, o);
      break;
    case "steal": {
      const v = deps.vehicle(g);
      if (v?.ref === o.ref) s.c.got = 1;
      const dest = destination(g, o);
      if (s.c.got && v?.ref === o.ref && dest && dest.area === g.area.id && near(p.x, p.y, dest.x, dest.y, MISSION.arriveRadius * 2)) {
        s.c.delivered = 1;
        markDelivered(g);
      }
      break;
    }
    case "drive": {
      const v = deps.vehicle(g);
      const dest = destination(g, o);
      const kindOk = !!v && (!o.ref || v.kind === o.ref || v.ref === o.ref);
      if (kindOk && dest && dest.area === g.area.id && near(p.x, p.y, dest.x, dest.y, MISSION.arriveRadius * 2)) {
        s.c.arrived = 1;
        markDelivered(g);
      }
      break;
    }
    default:
      break;
  }
}

/** Signals that count toward a stage: crafted items, placed blocks, wrecked vehicles. */
export function signalObjective(g: Game, s: StageData, o: Objective, type: string, ref: string, n: number): void {
  switch (type) {
    case "crafted":
      if (o.type === "craft" && ref === o.ref) {
        const made = n > 0 ? n : g.spec.recipes?.find((r) => r.item === ref)?.n ?? 1;
        s.c.crafted = (s.c.crafted ?? 0) + made;
      }
      break;
    case "block_placed":
      if (o.type === "build" && buildCounts(g, o, ref)) s.c.placed = (s.c.placed ?? 0) + 1;
      break;
    case "vehicle_wrecked":
      if (o.type === "destroy" && destroyVehicles(g.spec, o.ref).includes(ref)) s.c.wrecked = (s.c.wrecked ?? 0) + 1;
      break;
    default:
      break;
  }
}

/** Where building counts for a build objective: its `to` landmark, else the home. */
export function buildSite(g: Game, o: Objective): { area: string; x: number; y: number } | null {
  return landmarkPoint(g, o.to) ?? landmarkPoint(g, g.spec.open?.home ?? "");
}

/** A placed block counts when it is the objective's block (any built block when none is named) near the site. */
function buildCounts(g: Game, o: Objective, block: string): boolean {
  if (o.ref) {
    if (block !== o.ref) return false;
  } else {
    const kind = g.spec.blocks?.find((b) => b.id === block)?.kind;
    if (kind !== "built" && kind !== "station" && kind !== "light") return false;
  }
  const site = buildSite(g, o);
  if (!site) return true;
  // The player places within reach, so their position stands for the block's.
  return site.area === g.area.id && near(g.player.x, g.player.y, site.x, site.y, BLOCKS.homeRadius + BLOCKS.reach);
}

/** Did the core respawn the player since this stage began? */
export function respawnedSince(g: Game, s: StageData): boolean {
  return core(g).respawns !== s.respawns;
}
