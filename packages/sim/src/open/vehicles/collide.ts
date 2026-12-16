/**
 * Vehicle contact: crashes into walls and other vehicles, running into walkers,
 * player shots hitting vehicles and pedestrians, damage, wrecks and explosions.
 *
 * Fairness (docs/OPENWORLD.md, Vehicles "Fairness"):
 * - An AI vehicle hurts the player, on foot or in a vehicle, only inside the delivery
 *   window of a completed ram telegraph (e.armedT > 0, set by ai.ts after at least
 *   OPEN_FAIR.ramTell). Traffic and unarmed pursuers only shove.
 * - Mounts never hurt anyone; NPCs (mission givers) are shoved, never hurt.
 * - A wreck burns VEHICLE.wreckDelay seconds with a circle telegraph of the blast
 *   before it explodes, and the player can always get out meanwhile.
 *
 * Destruction (packages/spec/src/destruction.ts): hit points take a vehicle through
 * intact, dented and smoking (slower); at 0 it burns for the fuse, then the blast
 * (damage falling off toward the rim, a push on vehicles around, a chain reaction with
 * a shorter fuse on a vehicle it finishes off) leaves a burnt husk: the same entity
 * with Flag.Wrecked, solid and pushable, removed later when the player cannot see it.
 * Every change of stage fires one `destruct` event (syncStage).
 */
import { DAMAGE_STAGES, Flag, OPEN_FAIR, VEHICLE, damageStage, stageIndex, type DestructCause } from "@gen/spec";
import type { Entity } from "../../entity";
import { setAnim, setFlag, Team } from "../../entity";
import type { Game } from "../../game";
import { damage, hurtPlayer } from "../../combat/damage";
import { rideWords } from "../../guide/ride";
import { startTell, clearTells } from "../../ai/helpers";
import { memory } from "../../area";
import { moveBody } from "../../world/collide";
import { clamp } from "../../math";
import { cache as coreCache } from "../core/data";
import { peacefulWorld } from "../core/peace";
import { moveVehicle } from "./drive";
import { statsOf, wrecked, wrecking } from "./entity";
import { crashEvent, notify, vehicleEvent } from "./events";
import { vdata } from "./data";
import { exitVehicle, throwRider } from "./player";
import { hurtPed } from "./peds";
import { dropDyn } from "./dyn";
import { unloadCrew } from "./crew";

/** Seconds before the same vehicle can hurt the same walker again. */
const REHIT = 0.5;

/* ------------------------------------------------------------------ damage */

/** Damage a vehicle; at 0 hp it starts to burn. Returns true when damage was applied. `cause` is what the `destruct` event reports. */
export function damageVehicle(g: Game, v: Entity, amount: number, source: number, cause: DestructCause = "world"): boolean {
  if (!v.alive || v.gone || wrecking(v) || amount <= 0) return false;
  const dmg = Math.max(1, Math.round(amount));
  const mount = isMount(v);
  if (!mount && v.ai.stg === undefined) v.ai.stg = stageIndex(damageStage(v));
  v.hp -= dmg;
  v.hurtT = 0;
  v.ai.cause = cause;
  g.emit({ t: "hit", target: v.id, source, dmg, x: v.x, y: v.y, crit: false, element: "none", killed: v.hp <= 0 });
  notify("damaged", g, v, dmg, source);
  if (mount) {
    // An animal never smokes, burns, explodes or leaves a wreck: hurt too badly, it throws its rider and runs off.
    if (v.hp <= 0) mountDown(g, v, source, cause);
    return true;
  }
  // A vehicle the player is in always gets the long fuse, also when a blast finished it off.
  if (v.hp <= 0) wreck(g, v, source, cause === "blast" && vdata(g).drive !== v.id ? VEHICLE.chainDelay : VEHICLE.wreckDelay);
  else syncStage(g, v);
  return true;
}

/** Mounts are animals (VEHICLE_KINDS "mount"): no damage stages, no fire, no blast, no wreck. */
export const isMount = (v: Entity) => v.ai.vk === "mount";

/**
 * A mount at 0 hit points: the rider is put down beside it unhurt, a crew gets off, and the animal leaves the
 * world. Missions see it as a wrecked vehicle (the listener and the `vehicle_wrecked` signal); renderers get one
 * `destruct` event with stage "gone" (fade it out) and no burning stage, no explosion and no wreck.
 */
function mountDown(g: Game, v: Entity, source: number, cause: DestructCause): void {
  v.hp = 0;
  const mine = vdata(g).drive === v.id;
  if (v.ai.drv === "ai" || (v.ai.crew as string[] | undefined)?.length) unloadCrew(g, v);
  if (mine) {
    exitVehicle(g, true);
    g.emit({ t: "toast", text: `Your ${rideWords(g, v.ref).noun} is hurt and runs off.` });
  }
  notify("wrecked", g, v, source);
  g.signal("vehicle_wrecked", v.ref, 0);
  g.emit({ t: "destruct", id: v.id, kind: v.kind, ref: v.ref, stage: "gone", from: "intact", x: round2(v.x), y: round2(v.y), dir: v.dir, cause });
  removeVehicle(g, v);
}

/**
 * Announce a change of damage stage. `ai.stg` is the stage last announced; it is set the first time a
 * vehicle is damaged (to the stage it had, silently), so one that starts damaged announces nothing.
 */
export function syncStage(g: Game, v: Entity): void {
  const now = stageIndex(damageStage(v));
  const was = v.ai.stg as number | undefined;
  if (was === now) return;
  v.ai.stg = now;
  if (was === undefined) return;
  const cause: DestructCause = now < was ? "repair" : ((v.ai.cause as DestructCause | undefined) ?? "world");
  g.emit({ t: "destruct", id: v.id, kind: v.kind, ref: v.ref, stage: DAMAGE_STAGES[now]!, from: DAMAGE_STAGES[was]!, x: round2(v.x), y: round2(v.y), dir: v.dir, cause });
}

const round2 = (n: number) => Math.round(n * 100) / 100;

/** Set a vehicle burning: crew out, a circle telegraph of the blast, the player warned. `fuse` is the seconds until the blast. */
export function wreck(g: Game, v: Entity, source: number, fuse: number = VEHICLE.wreckDelay): void {
  if (wrecking(v)) return;
  if (isMount(v)) {
    mountDown(g, v, source, "world");
    return;
  }
  if (v.ai.stg === undefined) v.ai.stg = stageIndex(damageStage(v));
  v.hp = 0;
  v.ai.wreckT = fuse;
  if (fuse < VEHICLE.wreckDelay) v.ai.chain = 1;
  setFlag(v, Flag.Wrecking, true);
  setFlag(v, Flag.Siren, false);
  clearTells(v);
  startTell(v, g, "wreck", "circle", v.x, v.y, VEHICLE.explodeRadius, 0, 0, fuse);
  vehicleEvent(g, v, "wreck");
  syncStage(g, v);
  v.ai.cause = "fire";
  if (v.ai.drv === "ai") {
    unloadCrew(g, v);
    v.ai.drv = "";
    setFlag(v, Flag.Driving, false);
  }
  if (vdata(g).drive === v.id) {
    const w = rideWords(g, v.ref);
    g.hint("vehicle_burning", `Your ${w.noun} is on fire! Press {interact} to ${w.getOut} before it blows.`);
  }
  notify("wrecked", g, v, source);
  g.signal("vehicle_wrecked", v.ref, 0);
}

/**
 * Per tick for every vehicle: announce stage changes (repairs included), burn down a burning vehicle's
 * fuse and explode at zero, and age a burnt wreck until it can be taken away.
 */
export function tickWreck(g: Game, v: Entity): void {
  if (!wrecking(v)) {
    // `stg` exists only once a vehicle was damaged, so an untouched world's state is what it always was.
    if (v.ai.stg !== undefined && v.ai.stg !== stageIndex(damageStage(v))) syncStage(g, v);
    return;
  }
  if (wrecked(v)) {
    tickHusk(g, v);
    return;
  }
  const tg = v.telegraphs[0];
  if (tg) (tg.x = v.x), (tg.y = v.y);
  v.ai.wreckT -= g.dt;
  if (v.ai.wreckT > 0) return;
  explode(g, v);
}

/** Blast strength at distance `d` from the centre: 1 inside the core, falling to VEHICLE.explodeEdge at the rim `r`. */
export function blastShare(d: number, r: number): number {
  const core = r * VEHICLE.explodeCore;
  if (d <= core) return 1;
  if (d >= r) return VEHICLE.explodeEdge;
  return 1 - ((d - core) / (r - core)) * (1 - VEHICLE.explodeEdge);
}

function explode(g: Game, v: Entity): void {
  const R = VEHICLE.explodeRadius;
  const x = v.x;
  const y = v.y;
  if (vdata(g).drive === v.id) exitVehicle(g, true);
  clearTells(v);
  g.emit({ t: "explosion", x, y, r: R, element: "fire", source: v.id, chain: !!v.ai.chain });
  g.shake(0.5);
  const p = g.player;
  if (p.alive && !(p.flags & Flag.Driving) && (p.x - x) ** 2 + (p.y - y) ** 2 <= (R + 0.3) ** 2) {
    const m = Math.sqrt((p.x - x) ** 2 + (p.y - y) ** 2) || 1;
    const k = blastShare(m, R);
    hurtPlayer(g, Math.max(1, Math.round((p.maxHp * VEHICLE.explodeDamagePct * k) / 100)), { source: v.id, element: "fire", kb: 8 * k, dirX: (p.x - x) / m, dirY: (p.y - y) / m, kind: "area" });
  }
  const PR = R * VEHICLE.explodePushRadius;
  const near = g.spatial.query(x - PR - 2, y - PR - 2, x + PR + 2, y + PR + 2, g.q2).slice();
  for (const o of near) {
    if (o === v || !o.alive || o.gone) continue;
    const d2 = (o.x - x) ** 2 + (o.y - y) ** 2;
    const m = Math.sqrt(d2) || 1;
    const edge = Math.max(o.w, o.h) / 2;
    if (o.kind === "vehicle" && m <= PR + edge) {
      // Thrown outward, lighter vehicles further; a wreck is thrown too.
      const push = (VEHICLE.explodePush * (1 - Math.min(1, m / (PR + edge)) * 0.6)) / bodyMass(g, o);
      o.vx += ((o.x - x) / m) * push;
      o.vy += ((o.y - y) / m) * push;
    }
    if (m > R + edge) continue;
    const dmg = VEHICLE.explodeDamage * blastShare(Math.max(0, m - edge), R);
    if (o.kind === "vehicle") damageVehicle(g, o, dmg, v.id, "blast");
    else if (o.kind === "enemy") damage(g, o, dmg, { source: v.id, element: "fire", kb: 8, dirX: (o.x - x) / m, dirY: (o.y - y) / m, kind: "area" });
    else if (o.kind === "ped") hurtPed(g, o, dmg, v.id, (o.x - x) / m, (o.y - y) / m);
  }
  husk(g, v);
}

/** Mass in collisions and blasts: a burnt wreck is lighter than the vehicle it was. */
export function bodyMass(g: Game, v: Entity): number {
  const m = statsOf(g, v).mass;
  return wrecked(v) ? m * VEHICLE.wreckMass : m;
}

/**
 * Turn an exploded vehicle into its burnt wreck. It leaves the game's books as before (a world spawn is
 * marked gone, a dynamic record dropped, so it never comes back after streaming out or a reload of the
 * area), but the entity stays where it is as a body until tickHusk removes it.
 */
function husk(g: Game, v: Entity): void {
  if (vdata(g).drive === v.id) exitVehicle(g, true);
  retire(g, v);
  v.hp = 0;
  v.ai.wreckT = 0;
  v.ai.huskT = 0;
  v.ai.drv = "";
  v.ai.crew = [];
  v.ai.amb = "";
  v.ai.c = { m: "park" };
  v.armedT = 0;
  v.team = Team.Neutral;
  v.light = 0;
  v.flags &= ~(Flag.Wrecking | Flag.Driving | Flag.Siren | Flag.Owned | Flag.Hostile | Flag.Pursuing | Flag.Interactable);
  v.flags |= Flag.Wrecked;
  setAnim(v, "dead");
  v.ai.cause = "fire";
  syncStage(g, v);
  // Keep the number of wrecks bounded: the oldest goes at once (out of sight first).
  const husks = (g.d.state.entities as Entity[]).filter((e) => e.kind === "vehicle" && !e.gone && wrecked(e));
  if (husks.length > VEHICLE.wreckCap) {
    husks.sort((a, b) => Number(seen(g, a)) - Number(seen(g, b)) || (b.ai.huskT as number) - (a.ai.huskT as number) || a.id - b.id);
    clearHusk(g, husks[0]!);
  }
}

/** Can the player see this point (inside the view the fairness floors protect)? */
function seen(g: Game, v: Entity): boolean {
  const p = g.player;
  const r = p.flags & Flag.Driving ? OPEN_FAIR.view.drive : OPEN_FAIR.view.foot;
  return (v.x - p.x) ** 2 + (v.y - p.y) ** 2 <= r * r;
}

function tickHusk(g: Game, v: Entity): void {
  v.anim = "dead";
  const t = ((v.ai.huskT as number | undefined) ?? 0) + g.dt;
  v.ai.huskT = t;
  if (t >= VEHICLE.wreckLingerMax || (t >= VEHICLE.wreckLinger && !seen(g, v))) clearHusk(g, v);
}

/** Take a burnt wreck out of the world; renderers fade it on the event. */
function clearHusk(g: Game, v: Entity): void {
  g.emit({ t: "destruct", id: v.id, kind: v.kind, ref: v.ref, stage: "gone", from: "wreck", x: round2(v.x), y: round2(v.y), dir: v.dir, cause: "world" });
  g.remove(v);
}

/** A world spawn is marked gone and a dynamic record dropped: the vehicle will not be streamed in again. */
function retire(g: Game, v: Entity): void {
  if (v.uid) {
    const mem = memory(g, g.area.id);
    if (!mem.gone.includes(v.uid)) mem.gone.push(v.uid);
    coreCache(g).live.delete(v.uid);
    v.uid = "";
  }
  if (v.ai.dv) {
    dropDyn(g, v.ai.dv);
    v.ai.dv = "";
  }
}

/** Take a vehicle out of the world for good: a world spawn is marked gone, a dynamic record dropped. */
export function removeVehicle(g: Game, v: Entity): void {
  if (vdata(g).drive === v.id) exitVehicle(g, true);
  retire(g, v);
  g.remove(v);
}

/* ------------------------------------------------------------------ impacts */

/**
 * A vehicle hit a wall (other null) or another vehicle at `speed` (the closing speed
 * along the contact normal). Damages it above VEHICLE.crashSpeed.
 */
export function onImpact(g: Game, v: Entity, other: Entity | null, speed: number, hurt = true, nx?: number, ny?: number): void {
  if (speed <= VEHICLE.crashSpeed * 0.5) return;
  const mine = vdata(g).drive === v.id;
  if (speed > VEHICLE.crashSpeed) {
    const dmg = hurt && v.alive && !v.gone && !wrecking(v) ? Math.max(1, Math.round(VEHICLE.crashDamage * (speed - VEHICLE.crashSpeed))) : 0;
    crashEvent(g, v, speed, other?.id ?? 0, dmg, nx, ny);
    if (mine) g.shake(Math.min(0.6, 0.1 + (speed - VEHICLE.crashSpeed) * 0.03));
    if (hurt) damageVehicle(g, v, VEHICLE.crashDamage * (speed - VEHICLE.crashSpeed), other?.id ?? 0, "crash");
    if (mine && statsOf(g, v).impl.throws && speed > VEHICLE.throwSpeed && !v.gone) throwRider(g, v, speed);
  }
}

/* --------------------------------------------------------------- contacts */

const WALKERS = new Set(["player", "enemy", "ped", "npc"]);

/**
 * Resolve every vehicle's contacts after all entities moved this tick: vehicle pairs
 * push apart and exchange momentum by mass; walkers are shoved out and, above
 * VEHICLE.ramSpeed, hurt where fairness allows.
 */
export function resolveContacts(g: Game, vehicles: readonly Entity[]): void {
  for (const v of vehicles) {
    if (!v.alive || v.gone) continue;
    const half = v.w / 2;
    const near = g.spatial.query(v.x - half - 2, v.y - half - 2, v.x + half + 2, v.y + half + 2, g.q2);
    for (let i = 0; i < near.length; i++) {
      const o = near[i]!;
      if (o === v || !o.alive || o.gone) continue;
      if (o.kind === "vehicle") {
        if (o.id > v.id) vehiclePair(g, v, o);
      } else if (WALKERS.has(o.kind)) walkerContact(g, v, o);
    }
    // Forget old hits.
    const hits = v.ai.hits as number[];
    if (hits?.length) {
      for (let i = hits.length - 2; i >= 0; i -= 2) {
        hits[i + 1] = hits[i + 1]! - g.dt;
        if (hits[i + 1]! <= 0) hits.splice(i, 2);
      }
    }
  }
}

/** Overlap of two squares: penetration and the push axis from a to b, or null. */
function penetration(a: Entity, b: Entity): { nx: number; ny: number; depth: number } | null {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const ox = (a.w + b.w) / 2 - Math.abs(dx);
  const oy = (a.h + b.h) / 2 - Math.abs(dy);
  if (ox <= 0 || oy <= 0) return null;
  if (ox < oy) return { nx: dx < 0 ? -1 : 1, ny: 0, depth: ox };
  return { nx: 0, ny: dy < 0 ? -1 : 1, depth: oy };
}

function vehiclePair(g: Game, a: Entity, b: Entity): void {
  const pen = penetration(a, b);
  if (!pen) return;
  const ma = bodyMass(g, a);
  const mb = bodyMass(g, b);
  const inv = 1 / ma + 1 / mb;
  // Separate, heavier moves less; moving through the vehicle mover keeps both out of walls.
  const ka = (1 / ma / inv) * (pen.depth + 0.01);
  const kb = (1 / mb / inv) * (pen.depth + 0.01);
  shove(g, a, -pen.nx * ka, -pen.ny * ka);
  shove(g, b, pen.nx * kb, pen.ny * kb);
  // Closing speed along the normal.
  const va = a.vx * pen.nx + a.vy * pen.ny;
  const vb = -(b.vx * pen.nx + b.vy * pen.ny);
  const vn = va + vb;
  if (vn <= 0) return;
  const j = (1.25 * vn) / inv;
  a.vx -= (j / ma) * pen.nx;
  a.vy -= (j / ma) * pen.ny;
  b.vx += (j / mb) * pen.nx;
  b.vy += (j / mb) * pen.ny;
  // Damage: each takes the crash in proportion to the other's mass. An unarmed AI (or a parked vehicle) cannot
  // hurt the player's vehicle: the player's car takes only the part of the closing speed its own motion brought.
  const drive = vdata(g).drive;
  const fa = (2 * mb) / (ma + mb);
  const fb = (2 * ma) / (ma + mb);
  const ownA = clamp(va, 0, vn) / vn;
  const ownB = clamp(vb, 0, vn) / vn;
  const shareA = a.id === drive && aiCannotHurt(b) ? ownA : 1;
  const shareB = b.id === drive && aiCannotHurt(a) ? ownB : 1;
  // Spin: the impulse at the contact point turns each vehicle by its lever about the centre.
  const c = contactPoint(a, b, pen);
  spinFrom(g, a, c, -pen.nx * j * shareA, -pen.ny * j * shareA);
  spinFrom(g, b, c, pen.nx * j * shareB, pen.ny * j * shareB);
  impactShare(g, a, b, vn * fa, shareA, pen.nx, pen.ny);
  impactShare(g, b, a, vn * fb, shareB, -pen.nx, -pen.ny);
}

/** Crash damage for `share` of the impact speed: a share below 1 means the rest of the impact may not hurt `v`. */
function impactShare(g: Game, v: Entity, other: Entity, speed: number, share: number, nx: number, ny: number): void {
  if (share >= 1) onImpact(g, v, other, speed, true, nx, ny);
  else if (speed * share > VEHICLE.crashSpeed) onImpact(g, v, other, speed * share, true, nx, ny);
  else onImpact(g, v, other, speed, false, nx, ny);
}

/** Where two overlapping squares touch: between their faces along the normal, mid-overlap across it. */
function contactPoint(a: Entity, b: Entity, pen: { nx: number; ny: number }): { x: number; y: number } {
  if (pen.nx !== 0) {
    const y0 = Math.max(a.y - a.h / 2, b.y - b.h / 2);
    const y1 = Math.min(a.y + a.h / 2, b.y + b.h / 2);
    return { x: (a.x + (pen.nx * a.w) / 2 + b.x - (pen.nx * b.w) / 2) / 2, y: (y0 + y1) / 2 };
  }
  const x0 = Math.max(a.x - a.w / 2, b.x - b.w / 2);
  const x1 = Math.min(a.x + a.w / 2, b.x + b.w / 2);
  return { x: (x0 + x1) / 2, y: (a.y + (pen.ny * a.h) / 2 + b.y - (pen.ny * b.h) / 2) / 2 };
}

/**
 * Add the spin of impulse (jx, jy) applied at point c to vehicle v: the lever is the contact's offset from the
 * centre, measured along the vehicle's drawn length and width (so a hit near the tail of a long car turns it
 * more than one near its middle), over the moment of inertia of its drawn box. Kept on `v.ai.spin` (rad/s,
 * saved), turned and damped in steer().
 */
function spinFrom(g: Game, v: Entity, c: { x: number; y: number }, jx: number, jy: number): void {
  if (jx === 0 && jy === 0) return;
  const st = statsOf(g, v);
  const hx = Math.cos(v.dir);
  const hy = Math.sin(v.dir);
  const rx = c.x - v.x;
  const ry = c.y - v.y;
  const ra = clamp(rx * hx + ry * hy, -st.len / 2, st.len / 2);
  const rc = clamp(-rx * hy + ry * hx, -st.wid / 2, st.wid / 2);
  const lx = ra * hx - rc * hy;
  const ly = ra * hy + rc * hx;
  const torque = lx * jy - ly * jx;
  const inertia = (st.mass * (st.len * st.len + st.wid * st.wid)) / 12;
  // The vehicle the player drives is turned less: a tap should spin the other car, not cost the player the road.
  const gain = VEHICLE.spinGain * (vdata(g).drive === v.id ? VEHICLE.spinPlayer : 1);
  const w = ((v.ai.spin as number | undefined) ?? 0) + (gain * torque) / inertia;
  if (Math.abs(w) < 0.05) return;
  v.ai.spin = clamp(w, -VEHICLE.spinMax, VEHICLE.spinMax);
}

/** An AI vehicle outside a ram window (or any traffic) may not hurt the player or their vehicle. */
const aiCannotHurt = (o: Entity) => o.ai.drv !== "player" && !(o.armedT > 0);

/** Move a vehicle by (dx, dy) without entering walls; the player rides along in their own vehicle. */
function shove(g: Game, v: Entity, dx: number, dy: number): void {
  const ox = v.x;
  const oy = v.y;
  moveVehicle(g, v, dx, dy);
  if (v.id === vdata(g).drive) {
    g.player.x += v.x - ox;
    g.player.y += v.y - oy;
  }
}

function walkerContact(g: Game, v: Entity, w: Entity): void {
  if (w.kind === "player" && (w.flags & Flag.Driving || vdata(g).lock > 0)) return;
  if (w.flags & Flag.Hidden) return;
  // Walkers are boxes; treat their larger side as a square.
  const ws = Math.max(w.w, w.h) * 0.8;
  const dx = w.x - v.x;
  const dy = w.y - v.y;
  const ox = (v.w + ws) / 2 - Math.abs(dx);
  const oy = (v.h + ws) / 2 - Math.abs(dy);
  if (ox <= 0 || oy <= 0) return;
  let nx: number;
  let ny: number;
  let depth: number;
  if (ox < oy) (nx = dx < 0 ? -1 : 1), (ny = 0), (depth = ox);
  else (nx = 0), (ny = dy < 0 ? -1 : 1), (depth = oy);
  // Closing speed of the vehicle into the walker.
  const vn = (v.vx - w.vx) * nx + (v.vy - w.vy) * ny;
  // Shove the walker out (it cannot be pushed into a wall); if it is wedged, the vehicle stops instead.
  const bx = w.x;
  const by = w.y;
  moveBody(g.grid, null, w, nx * (depth + 0.02), ny * (depth + 0.02));
  const moved = Math.abs(w.x - bx) + Math.abs(w.y - by);
  if (moved < depth * 0.5) {
    const back = depth + 0.02 - moved;
    shove(g, v, -nx * back, -ny * back);
    if (vn > 0) (v.vx -= vn * nx), (v.vy -= vn * ny);
  }
  if (vn <= VEHICLE.ramSpeed) return;
  const st = statsOf(g, v);
  if (!st.impl.rams || w.kind === "npc") return;
  const by2 = v.ai.drv as string;
  if (w.kind === "player" && !(v.ai.drv === "ai" && v.armedT > 0)) return;
  // No fighting was asked for: the player's vehicle shoves whoever it meets and hurts nobody (core/peace.ts).
  if (v.ai.drv === "player" && w.kind !== "player" && peacefulWorld(g.spec)) return;
  const hits = (v.ai.hits ??= []) as number[];
  for (let i = 0; i < hits.length; i += 2) if (hits[i] === w.id) return;
  hits.push(w.id, REHIT);
  const dmg = VEHICLE.ramDamage * vn;
  const src = v.ai.drv === "player" ? g.player.id : v.id;
  // Knock the walker along and slow the vehicle a little.
  if (w.kind === "player") hurtPlayer(g, dmg, { source: v.id, element: "none", kb: Math.min(14, vn), dirX: nx, dirY: ny, kind: "contact" });
  else if (w.kind === "enemy") damage(g, w, dmg, { source: src, element: "none", kb: Math.min(14, vn), dirX: nx, dirY: ny, kind: "contact" });
  else if (w.kind === "ped") hurtPed(g, w, dmg, src, nx, ny, vn);
  v.vx *= 0.85;
  v.vy *= 0.85;
  notify("ran", g, v, w, vn, by2);
}

/* ----------------------------------------------------------------- shots */

/**
 * Hostile shots at a driving player hit the vehicle they are in, not the player: the
 * vehicle's box is the target and the damage is the vehicle's (a long enough chase wrecks
 * it, and the burning wreck still lets the player out). Telegraphs and the projectile speed
 * cap belong to the shooter and are untouched. Bombs fall through to the core (they burst
 * on their own).
 */
export function shotAtDriver(g: Game, s: Entity, p: NonNullable<Entity["proj"]>): boolean {
  if (p.kind === "bomb") return false;
  const v = g.get(vdata(g).drive);
  if (!v || !v.alive || v.gone) return false;
  if (p.hits.includes(v.id)) return true;
  const half = Math.max(v.w, v.h) / 2;
  if (Math.abs(v.x - s.x) > half + p.r || Math.abs(v.y - s.y) > half + p.r) return true;
  p.hits.push(v.id);
  damageVehicle(g, v, p.dmg, p.owner, "shot");
  if (p.kind !== "orbit") g.remove(s);
  return true;
}

/** Player shots hit vehicles (not the one the player is in) and pedestrians. */
export function shotsHitVehicles(g: Game): void {
  const list = g.d.state.entities as Entity[];
  const drive = vdata(g).drive;
  for (let i = 0; i < list.length; i++) {
    const s = list[i]!;
    if (s.kind !== "projectile" || !s.alive || s.gone || !s.proj || s.proj.team !== Team.Player) continue;
    const r = s.proj.r;
    const near = g.spatial.query(s.x - 2, s.y - 2, s.x + 2, s.y + 2, g.q3);
    for (const o of near) {
      if (!o.alive || o.gone || o.id === drive || (o.kind !== "vehicle" && o.kind !== "ped")) continue;
      if (s.proj.hits.includes(o.id)) continue;
      const half = Math.max(o.w, o.h) / 2;
      if (Math.abs(o.x - s.x) > half + r || Math.abs(o.y - s.y) > half + r) continue;
      s.proj.hits.push(o.id);
      const m = Math.sqrt(s.vx * s.vx + s.vy * s.vy) || 1;
      if (o.kind === "vehicle") damageVehicle(g, o, s.proj.dmg, s.proj.owner, "shot");
      else hurtPed(g, o, s.proj.dmg, s.proj.owner, s.vx / m, s.vy / m);
      if (s.proj.pierce > 0) s.proj.pierce--;
      else {
        g.remove(s);
        break;
      }
    }
  }
}
