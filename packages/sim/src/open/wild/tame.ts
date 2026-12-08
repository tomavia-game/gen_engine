/**
 * Taming (objective `tame`, trigger `tamed`, flags Tame and Ally).
 *
 * Feeding an animal the `food` it likes CREATURES.feeds[hp tier] times tames it:
 * - a pet follows the player, jumps back beside them when left behind, and bites hostile
 *   enemies near the player (Creature.bite, flag Ally; the player never hits it);
 * - a steed becomes the player's mount: its `vehicle` (kind mount), owned, parked where
 *   it stood. A mount the player leaves behind (out of range, so stored) goes back home
 *   (`open.home`), and the toast says so: a tamed mount is never lost where it was tamed;
 * - a herd animal stays near where it was tamed and gives its `gives` item once a day.
 * Pets and herd animals are kept (WildData.tame), at most CREATURES.tameMax, and come back
 * as entities near the player (pets) or where they were left (herd) whenever the player is
 * in the open area.
 */
import { CREATURES, OPEN, type Creature } from "@gen/spec";
import { damage } from "../../combat/damage";
import { Team, type Entity } from "../../entity";
import type { Game } from "../../game";
import { definite } from "../../guide/words";
import { giveItem, takeItem } from "../../logic/items";
import { core, reach, walkable } from "../core";
import { freeBox, placePoint, spawnVehicle } from "../vehicles/api";
import { vdata } from "../vehicles/data";
import { adopt } from "../vehicles/dyn";
import { vehicleStats } from "../vehicles/stats";
import { creatureDef, indexCreatures, say, wd, type TameRecord } from "./data";
import { graze, makeCreature, markTame, steer } from "./creatures";

const t5 = (arr: readonly number[], tier: number) => arr[Math.max(0, Math.min(arr.length - 1, Math.round(tier) - 1))]!;

/** Can this kind of animal be tamed at all, and is this one wild? */
export function tamable(c: Creature | undefined, e?: Entity): c is Creature {
  return !!c && !!c.food && (c.kind === "pet" || c.kind === "steed" || c.kind === "herd") && (!e || !e.ai.tame);
}

/** Feeds this creature needs to be tamed. */
export function feedsNeeded(c: Creature): number {
  return t5(CREATURES.feeds, c.hp);
}

/** Animals kept now (pets and herd; steeds are vehicles). */
export function keptCount(g: Game): number {
  return wd(g).tame.length;
}

export type FeedResult = "fed" | "tamed" | "no_food" | "full" | "not_tamable";

const itemName = (g: Game, id: string) => g.spec.items.find((i) => i.id === id)?.name ?? id;

/** Feed one of its food to an animal. Returns what happened. */
export function feed(g: Game, e: Entity): FeedResult {
  const c = creatureDef(g, e.ref);
  if (!tamable(c, e)) return "not_tamable";
  if (!(g.d.state.player.inventory[c.food]! > 0)) {
    say(g, "tame", `${capitalize(definite(c.name))} wants ${itemName(g, c.food)}. You have none.`);
    return "no_food";
  }
  if (c.kind !== "steed" && keptCount(g) >= CREATURES.tameMax) {
    say(g, "tame", `You already keep ${CREATURES.tameMax} animals, the most you can look after.`);
    return "full";
  }
  takeItem(g, c.food, 1);
  e.ai.fed = (e.ai.fed ?? 0) + 1;
  e.ai.st = "graze";
  e.ai.fleeT = 0;
  const need = feedsNeeded(c);
  g.emit({ t: "object", id: e.id, ref: c.food, type: "item", state: "use", x: e.x, y: e.y });
  if (e.ai.fed < need) {
    const left = need - e.ai.fed;
    say(g, "tame", `${capitalize(definite(c.name))} eats. Feed it ${left} more ${itemName(g, c.food)} to tame it.`, 0);
    return "fed";
  }
  tameIt(g, e, c);
  return "tamed";
}

/** The animal is tame now: what that means depends on its kind. */
export function tameIt(g: Game, e: Entity, c: Creature): void {
  const d = wd(g);
  d.tamed[c.id] = (d.tamed[c.id] ?? 0) + 1;
  if (c.kind === "steed") {
    const v = c.vehicle ? spawnVehicle(g, c.vehicle, e.x, e.y, { keep: true, owned: true, dir: e.dir }) : null;
    g.remove(e);
    if (v) {
      adopt(g, v, { key: `${STEED_KEY}${c.id}` });
      const home = homeName(g);
      g.emit({ t: "toast", text: `${capitalize(definite(c.name))} is yours to ride. Get on with {interact}.${home ? ` If you leave it, it goes back to ${home}.` : ""}` });
    } else g.warnOnce(`steed:${c.id}`, `steed ${c.id} has no vehicle "${c.vehicle}"`);
  } else {
    const rec: TameRecord = { uid: `tame:${++d.tameN}`, ref: c.id, x: e.x, y: e.y, hx: e.x, hy: e.y, gave: 0 };
    d.tame.push(rec);
    e.uid = rec.uid;
    e.ai.fed = 0;
    markTame(e, c.kind === "pet");
    e.hp = e.maxHp;
    const text = c.kind === "pet"
      ? `${capitalize(definite(c.name))} is tame and follows you now.`
      : c.gives
        ? `${capitalize(definite(c.name))} is tame. It stays here and gives ${itemName(g, c.gives)} once a day: collect it with {interact}.`
        : `${capitalize(definite(c.name))} is tame and stays here.`;
    g.emit({ t: "toast", text });
  }
  g.emit({ t: "tame", creature: c.id, name: c.name });
  g.signal("tamed", c.id, 1);
}

/* -------------------------------------------------------------- steeds */

/** The dynamic-vehicle key of a tamed steed's mount ("steed:<creature id>"). */
export const STEED_KEY = "steed:";
/** A stabled mount within this many tiles of home stays where it is. */
const STABLE_NEAR = 6;

function homeName(g: Game): string {
  const id = g.spec.open?.home ?? "";
  for (const r of g.spec.regions) for (const l of r.landmarks) if (l.id === id) return l.name;
  return "";
}

/**
 * World hook: a tamed mount the player left behind goes home. Its record is stored (not live)
 * once the player is out of range; then it is parked on a free spot beside `open.home`, where
 * it comes back into the world when the player does. Nothing moves while the player can see it.
 */
export function stableSteeds(g: Game): void {
  const home = g.spec.open?.home;
  if (!home) return;
  const d = vdata(g);
  let pt: { area: string; x: number; y: number } | null | undefined;
  for (const rec of d.dyn) {
    if (rec.live || !rec.key.startsWith(STEED_KEY)) continue;
    pt ??= placePoint(g, home);
    // Moved only while the player is in the open world, where a free spot by home can be found.
    if (!pt || g.area.id !== pt.area) return;
    if (rec.area !== pt.area || (rec.x - pt.x) ** 2 + (rec.y - pt.y) ** 2 <= STABLE_NEAR ** 2) continue;
    const st = vehicleStats(g.spec, rec.ref);
    const spot = st ? freeBox(g, g.area, st, pt.x, pt.y, 12) : null;
    rec.x = spot?.x ?? pt.x;
    rec.y = spot?.y ?? pt.y;
  }
}

/* ------------------------------------------------------------ tame life */

/** World hook: bring kept animals in near the player, keep their records up to date, herd animals out of range go. */
export function streamTame(g: Game): void {
  const a = g.area;
  if (!a.open) return;
  const d = wd(g);
  if (!d.tame.length) return;
  const live = new Map<string, Entity>();
  for (const e of indexCreatures(g)) if (e.ai.tame) live.set(e.uid, e);
  const p = g.player;
  const out2 = reach(g, OPEN.despawnRadius) ** 2;
  const in2 = OPEN.activeRadius ** 2;
  for (const rec of d.tame) {
    const c = creatureDef(g, rec.ref);
    if (!c) continue;
    const e = live.get(rec.uid);
    if (e) {
      rec.x = e.x;
      rec.y = e.y;
      if (c.kind !== "pet" && (e.x - p.x) ** 2 + (e.y - p.y) ** 2 > out2) g.remove(e);
      continue;
    }
    if (c.kind === "pet") {
      const at = besidePlayer(g);
      if (at) spawnTame(g, c, rec, at.x, at.y);
    } else if ((rec.x - p.x) ** 2 + (rec.y - p.y) ** 2 <= in2) spawnTame(g, c, rec, rec.x, rec.y);
  }
}

function spawnTame(g: Game, c: Creature, rec: TameRecord, x: number, y: number): void {
  const e = makeCreature(g, c, x, y, rec.uid);
  markTame(e, c.kind === "pet");
  rec.x = x;
  rec.y = y;
}

/** A free tile next to the player (no random numbers: the same choice every time). */
function besidePlayer(g: Game): { x: number; y: number } | null {
  const p = g.player;
  const ring: [number, number][] = [[-1.2, 0.6], [1.2, 0.6], [0, 1.3], [-1.2, -0.6], [1.2, -0.6], [0, -1.3], [-2, 0], [2, 0]];
  for (const [dx, dy] of ring) if (walkable(g, p.x + dx, p.y + dy)) return { x: p.x + dx, y: p.y + dy };
  return walkable(g, p.x, p.y) ? { x: p.x, y: p.y } : null;
}

/** Entity hook for tame animals. */
export function updateTame(g: Game, e: Entity): void {
  if (g.dt <= 0 || !e.alive) return;
  const c = creatureDef(g, e.ref);
  const rec = wd(g).tame.find((r) => r.uid === e.uid);
  if (!c || !rec) return;
  if (c.kind === "pet") updatePet(g, e, c);
  else graze(g, e, { x: rec.hx, y: rec.hy, r: CREATURES.herdRoam });
}

function updatePet(g: Game, e: Entity, c: Creature): void {
  const p = g.player;
  const dx = p.x - e.x;
  const dy = p.y - e.y;
  const d2 = dx * dx + dy * dy;
  if (d2 > CREATURES.regroup ** 2) {
    const at = besidePlayer(g);
    if (at) {
      e.x = at.x;
      e.y = at.y;
      e.vx = e.vy = 0;
    }
    return;
  }
  const speed = Math.max(CREATURES.run, g.moveSpeed * 1.1);
  const foe = c.bite > 0 ? nearestFoe(g, e) : null;
  if (foe) {
    const fx = foe.x - e.x;
    const fy = foe.y - e.y;
    const fd = Math.sqrt(fx * fx + fy * fy);
    const r = CREATURES.biteReach + Math.max(foe.w, foe.h) / 2;
    if (fd > r * 0.8) steer(g, e, fx, fy, speed);
    else {
      e.dir = Math.atan2(fy, fx);
      steer(g, e, 0, 0, 0);
    }
    const d = wd(g);
    if (fd <= r && g.d.playTime - (d.bit[e.uid] ?? -1e9) >= CREATURES.biteEvery) {
      d.bit[e.uid] = g.d.playTime;
      const m = fd || 1;
      const dmg = CREATURES.biteDamage[Math.max(0, Math.min(5, c.bite))]!;
      damage(g, foe, dmg, { source: p.id, element: "none", kb: 3, dirX: fx / m, dirY: fy / m, kind: "melee" });
      g.emit({ t: "attack", id: e.id, weapon: "bite", kind: "melee_swing", x: e.x, y: e.y, dir: e.dir, combo: 1 });
    }
    return;
  }
  if (d2 > CREATURES.follow ** 2) steer(g, e, dx, dy, d2 > 36 ? speed : CREATURES.wander * 2.5);
  else steer(g, e, 0, 0, 0);
}

/** The nearest hostile enemy within CREATURES.guard of the player. */
function nearestFoe(g: Game, e: Entity): Entity | null {
  const p = g.player;
  const R = CREATURES.guard;
  let best: Entity | null = null;
  let bd = Infinity;
  for (const o of g.spatial.query(p.x - R, p.y - R, p.x + R, p.y + R, g.q3)) {
    if (!o.alive || o.gone || o.team !== Team.Hostile || (o.kind !== "enemy" && o.kind !== "boss") || o.spawnT > 0) continue;
    if ((o.x - p.x) ** 2 + (o.y - p.y) ** 2 > R * R) continue;
    const d = (o.x - e.x) ** 2 + (o.y - e.y) ** 2;
    if (d < bd) (bd = d), (best = o);
  }
  return best;
}

/* --------------------------------------------------------------- herds */

/** Can this tame herd animal give its item now (once per in-game day)? */
export function canCollect(g: Game, e: Entity): boolean {
  const c = creatureDef(g, e.ref);
  if (!c || c.kind !== "herd" || !c.gives || !e.ai.tame) return false;
  const rec = wd(g).tame.find((r) => r.uid === e.uid);
  return !!rec && rec.gave < core(g).day;
}

export function collect(g: Game, e: Entity): boolean {
  const c = creatureDef(g, e.ref);
  const rec = wd(g).tame.find((r) => r.uid === e.uid);
  if (!c || !rec || !canCollect(g, e)) return false;
  rec.gave = core(g).day;
  giveItem(g, c.gives, 1, { x: e.x, y: e.y });
  return true;
}

const capitalize = (s: string) => (s ? s[0]!.toUpperCase() + s.slice(1) : s);
