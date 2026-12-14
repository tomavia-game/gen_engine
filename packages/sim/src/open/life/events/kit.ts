/**
 * What every street event module shares: the module interface, where an event may
 * happen, who takes part (bystanders, hostiles), and the reward.
 *
 * Fairness: everything an event brings in appears at least LIFE.eventMin tiles away and
 * out of sight; anything hostile also passes `hostileSpawnOk` (no safe places, no respawn
 * grace, no light at night). An event is announced (the `world_event` event and the
 * card) the moment it starts, before anyone hostile can arrive.
 */
import { Flag, LIFE, districtAt, type GameSpec } from "@gen/spec";
import { setFlag, type Entity } from "../../../entity";
import type { Game } from "../../../game";
import { spawnEnemy } from "../../../spawn";
import { hostileSpawnOk, inSafeZone, onScreen, pin, reach, ringPoint, scaleToDistrict, spawnOk, unpin, walkable } from "../../core";
import { currency, rewardMoney } from "../../crime/economy";
import { lawFaction } from "../../crime/factions";
import { reachableDistricts } from "../../city/places";
import { spawnPed } from "../../vehicles/peds";
import type { EventRec } from "../data";

export const PIN = "life";

export interface EventImpl {
  /** Why this kind cannot happen in this game at all (static), or "" when it can. */
  unfit(spec: GameSpec): string;
  /** Set the event up around `ev.x, ev.y` (already chosen); false when it cannot right now. */
  start(g: Game, ev: EventRec): boolean;
  /** Per playing tick: "run" while going on, else how it ended. */
  tick(g: Game, ev: EventRec): "run" | "done" | "missed";
  /** Engine-written card text: what is happening and what the player can do. */
  text(g: Game, ev: EventRec): string;
  /** Map label. */
  label: string;
  /** Whether the participants are hostile (the point must pass hostileSpawnOk). */
  hostile: boolean;
  /** What the event's bystander offers when the player faces them, before the ordinary acts. */
  acts?(g: Game, ev: EventRec, e: Entity): { id: string; label: string }[];
  act?(g: Game, ev: EventRec, e: Entity, id: string): void;
  /** Words for how it ended. */
  doneText(g: Game, ev: EventRec): string;
  missedText(g: Game, ev: EventRec): string;
  /** When it ends: what the participants do (default: bystanders walk on, hostiles leave out of sight). */
  end?(g: Game, ev: EventRec, how: "done" | "missed"): void;
  /** How it ends when LIFE.eventSeconds run out (default missed). */
  timeout?(g: Game, ev: EventRec): "done" | "missed";
}

/**
 * A point for an event: LIFE.eventMin to eventMin + 18 tiles away, out of sight, walkable, not in a safe place,
 * and in a district the player can reach now (issue #151: a trader "in the Tar Yards" while its bridge was shut).
 */
export function eventPoint(g: Game, hostile: boolean): { x: number; y: number } | null {
  const min = reach(g, LIFE.eventMin);
  const open = g.area.open ? reachableDistricts(g) : null;
  for (let i = 0; i < 14; i++) {
    const pt = ringPoint(g, min, min + 18);
    if (!walkable(g, pt.x, pt.y) || !spawnOk(g, pt.x, pt.y) || inSafeZone(g, pt.x, pt.y)) continue;
    if (open && !open.has(districtAt(g.area, pt.x, pt.y))) continue;
    if (hostile && !hostileSpawnOk(g, pt.x, pt.y)) continue;
    return { x: Math.floor(pt.x) + 0.5, y: Math.floor(pt.y) + 0.5 };
  }
  return null;
}

/** A walkable point within r of (x, y) passing `ok`, or null (seeded tries). */
export function pointNear(g: Game, x: number, y: number, r: number, ok: (x: number, y: number) => boolean): { x: number; y: number } | null {
  for (let i = 0; i < 10; i++) {
    const a = g.rand() * Math.PI * 2;
    const d = 1 + g.rand() * r;
    const px = Math.floor(x + Math.cos(a) * d) + 0.5;
    const py = Math.floor(y + Math.sin(a) * d) + 0.5;
    if (walkable(g, px, py) && ok(px, py)) return { x: px, y: py };
  }
  return null;
}

/** Pedestrian looks that walk in the district at a point (any when none is limited to it). */
function pedPool(g: Game, x: number, y: number): string[] {
  const region = g.area.open ? districtAt(g.area, x, y) : "";
  const all = g.spec.peds ?? [];
  const here = all.filter((p) => !p.regions.length || p.regions.includes(region));
  return (here.length ? here : all).map((p) => p.id);
}

/** A bystander for an event, standing ("hold") and pinned until the event ends. */
export function eventPed(g: Game, ev: EventRec, x: number, y: number): Entity | null {
  const pool = pedPool(g, x, y);
  if (!pool.length) return null;
  const ref = pool[Math.floor(g.rand() * pool.length) % pool.length]!;
  const e = spawnPed(g, ref, x, y);
  if (!e) return null;
  e.x = x;
  e.y = y;
  e.ai.lf = "hold";
  e.ai.lfT = 0;
  e.ai.lfEvt = ev.kind;
  e.ai.nv = "flee";
  pin(e, PIN);
  ev.ids.push(e.id);
  return e;
}

/** Enemy ids that can play hostiles in the street: the district's own mix first, then gangs and raiders, never the law or a crew. */
export function hostilePool(g: Game, x: number, y: number): string[] {
  const law = lawFaction(g)?.id ?? "";
  const crew = new Set((g.spec.factions ?? []).filter((f) => f.kind === "crew" || f.id === law).flatMap((f) => f.members));
  const ok = (id: string) => {
    const def = g.spec.enemies.find((e) => e.id === id);
    return !!def && !crew.has(id) && def.faction !== law && !def.flying;
  };
  const region = g.spec.regions.find((r) => r.id === (g.area.open ? districtAt(g.area, x, y) : ""));
  const mix = (region?.enemies ?? []).filter((m) => (m.when ?? "any") !== "night").map((m) => m.enemy).filter(ok);
  if (mix.length) return [...new Set(mix)];
  const fac = (g.spec.factions ?? []).filter((f) => f.kind === "gang" || f.kind === "raiders").flatMap((f) => f.members).filter(ok);
  if (fac.length) return [...new Set(fac)];
  return g.spec.enemies.filter((e) => ok(e.id)).map((e) => e.id);
}

/** Can this spec field hostiles at all (static check)? */
export function specHasHostiles(spec: GameSpec): boolean {
  const law = spec.open?.wanted.faction ?? "";
  const crew = new Set((spec.factions ?? []).filter((f) => f.kind === "crew" || f.id === law).flatMap((f) => f.members));
  return spec.enemies.some((e) => !crew.has(e.id) && e.faction !== law && !e.flying);
}

/** A hostile for an event: no faction (hitting it is no crime and costs no reputation), pinned, awake. */
export function eventHostile(g: Game, ev: EventRec, ref: string, x: number, y: number): Entity | null {
  if (!hostileSpawnOk(g, x, y) || !walkable(g, x, y)) return null;
  const e = spawnEnemy(g, ref, x, y, true);
  if (!e) return null;
  scaleToDistrict(g, e);
  e.ai.owFac = "";
  e.ai.lfEvt = ev.kind;
  pin(e, PIN);
  ev.ids.push(e.id);
  return e;
}

/** The weakest of a pool (thieves). */
export function weakest(g: Game, pool: string[]): string {
  let best = pool[0]!;
  let bt = Infinity;
  for (const id of pool) {
    const t = g.spec.enemies.find((e) => e.id === id)?.toughness ?? 3;
    if (t < bt) (bt = t), (best = id);
  }
  return best;
}

export const pick = <T>(g: Game, list: readonly T[]): T => list[Math.floor(g.rand() * list.length) % list.length]!;

/** Live participant by id. */
export function part(g: Game, id: number | undefined): Entity | undefined {
  if (!id) return undefined;
  const e = g.get(id);
  return e && e.alive ? e : undefined;
}

/** The event's reward: money (LIFE.eventReward) in games with a currency. Returns the amount. */
export function reward(g: Game): number {
  return currency(g) ? rewardMoney(g, LIFE.eventReward) : 0;
}

/**
 * The event is over: bystanders walk on (unpinned, the ambient system lets them go),
 * hostiles and other leftovers leave once out of sight. Hostiles still fighting the
 * player keep fighting until then.
 */
export function disband(g: Game, ev: EventRec, leftovers: number[]): void {
  for (const id of ev.ids) {
    const e = g.get(id);
    if (!e) continue;
    if (e.kind === "ped") {
      unpin(e);
      if (e.ai.lf === "hold" || e.ai.lf === "follow") {
        setFlag(e, Flag.Hidden, false);
        e.ai.lf = "";
        e.ai.riding = 0;
      }
      delete e.ai.lfEvt;
    } else leftovers.push(id);
  }
  ev.ids.length = 0;
}

/** Leftovers out of sight are removed. */
export function sweepLeftovers(g: Game, leftovers: number[]): void {
  for (let i = leftovers.length - 1; i >= 0; i--) {
    const e = g.get(leftovers[i]!);
    if (!e) {
      leftovers.splice(i, 1);
      continue;
    }
    if (!onScreen(g, e.x, e.y)) {
      g.remove(e);
      leftovers.splice(i, 1);
    }
  }
}
