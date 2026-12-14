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
 */
import { Flag, VEHICLE } from "@gen/spec";
import type { Entity } from "../../entity";
import { setAnim, setFlag, Team } from "../../entity";
import type { Game } from "../../game";
import { damage, hurtPlayer } from "../../combat/damage";
import { startTell, clearTells } from "../../ai/helpers";
import { memory } from "../../area";
import { moveBody } from "../../world/collide";
import { clamp } from "../../math";
import { cache as coreCache } from "../core/data";
import { moveVehicle } from "./drive";
import { statsOf, wrecking } from "./entity";
import { crashEvent, notify, vehicleEvent } from "./events";
import { vdata } from "./data";
import { exitVehicle, throwRider } from "./player";
import { hurtPed } from "./peds";
import { dropDyn } from "./dyn";
import { unloadCrew } from "./crew";

/** Seconds before the same vehicle can hurt the same walker again. */
const REHIT = 0.5;

/* ------------------------------------------------------------------ damage */

/** Damage a vehicle; at 0 hp it starts to burn. Returns true when damage was applied. */
export function damageVehicle(g: Game, v: Entity, amount: number, source: number): boolean {
  if (!v.alive || v.gone || wrecking(v) || amount <= 0) return false;
  const dmg = Math.max(1, Math.round(amount));
  v.hp -= dmg;
  v.hurtT = 0;
  g.emit({ t: "hit", target: v.id, source, dmg, x: v.x, y: v.y, crit: false, element: "none", killed: v.hp <= 0 });
  notify("damaged", g, v, dmg, source);
  if (v.hp <= 0) wreck(g, v, source);
  return true;
}

/** Set a vehicle burning: crew out, a circle telegraph of the blast, the player warned. */
export function wreck(g: Game, v: Entity, source: number): void {
  if (wrecking(v)) return;
  v.hp = 0;
  v.ai.wreckT = VEHICLE.wreckDelay;
  setFlag(v, Flag.Wrecking, true);
  setFlag(v, Flag.Siren, false);
  clearTells(v);
  startTell(v, g, "wreck", "circle", v.x, v.y, VEHICLE.explodeRadius, 0, 0, VEHICLE.wreckDelay);
  vehicleEvent(g, v, "wreck");
  if (v.ai.drv === "ai") {
    unloadCrew(g, v);
    v.ai.drv = "";
    setFlag(v, Flag.Driving, false);
  }
  if (vdata(g).drive === v.id) g.hint("vehicle_burning", "Your vehicle is on fire! Press {interact} to get out before it blows.");
  notify("wrecked", g, v, source);
  g.signal("vehicle_wrecked", v.ref, 0);
}

/** Burn down a wreck's timer; explode at zero. Called every tick for every burning vehicle. */
export function tickWreck(g: Game, v: Entity): void {
  if (!wrecking(v)) return;
  const tg = v.telegraphs[0];
  if (tg) (tg.x = v.x), (tg.y = v.y);
  v.ai.wreckT -= g.dt;
  if (v.ai.wreckT > 0) return;
  explode(g, v);
}

function explode(g: Game, v: Entity): void {
  const R = VEHICLE.explodeRadius;
  const x = v.x;
  const y = v.y;
  if (vdata(g).drive === v.id) exitVehicle(g, true);
  v.alive = false;
  clearTells(v);
  setAnim(v, "dead");
  g.emit({ t: "explosion", x, y, r: R, element: "fire" });
  g.shake(0.5);
  const p = g.player;
  if (p.alive && !(p.flags & Flag.Driving) && (p.x - x) ** 2 + (p.y - y) ** 2 <= (R + 0.3) ** 2) {
    const m = Math.sqrt((p.x - x) ** 2 + (p.y - y) ** 2) || 1;
    hurtPlayer(g, Math.max(1, Math.round((p.maxHp * VEHICLE.explodeDamagePct) / 100)), { source: v.id, element: "fire", kb: 8, dirX: (p.x - x) / m, dirY: (p.y - y) / m, kind: "area" });
  }
  const near = g.spatial.query(x - R - 2, y - R - 2, x + R + 2, y + R + 2, g.q2).slice();
  for (const o of near) {
    if (o === v || !o.alive || o.gone) continue;
    const d2 = (o.x - x) ** 2 + (o.y - y) ** 2;
    if (d2 > (R + Math.max(o.w, o.h) / 2) ** 2) continue;
    const m = Math.sqrt(d2) || 1;
    if (o.kind === "vehicle") damageVehicle(g, o, VEHICLE.explodeDamage, v.id);
    else if (o.kind === "enemy") damage(g, o, VEHICLE.explodeDamage, { source: v.id, element: "fire", kb: 8, dirX: (o.x - x) / m, dirY: (o.y - y) / m, kind: "area" });
    else if (o.kind === "ped") hurtPed(g, o, VEHICLE.explodeDamage, v.id, (o.x - x) / m, (o.y - y) / m);
  }
  removeVehicle(g, v);
}

/** Take a vehicle out of the world for good: a world spawn is marked gone, a dynamic record dropped. */
export function removeVehicle(g: Game, v: Entity): void {
  if (vdata(g).drive === v.id) exitVehicle(g, true);
  if (v.uid) {
    const mem = memory(g, g.area.id);
    if (!mem.gone.includes(v.uid)) mem.gone.push(v.uid);
    coreCache(g).live.delete(v.uid);
  }
  if (v.ai.dv) dropDyn(g, v.ai.dv);
  g.remove(v);
}

/* ------------------------------------------------------------------ impacts */

/**
 * A vehicle hit a wall (other null) or another vehicle at `speed` (the closing speed
 * along the contact normal). Damages it above VEHICLE.crashSpeed.
 */
export function onImpact(g: Game, v: Entity, other: Entity | null, speed: number, hurt = true): void {
  if (speed <= VEHICLE.crashSpeed * 0.5) return;
  const mine = vdata(g).drive === v.id;
  if (speed > VEHICLE.crashSpeed) {
    crashEvent(g, v, speed);
    if (mine) g.shake(Math.min(0.6, 0.1 + (speed - VEHICLE.crashSpeed) * 0.03));
    if (hurt) damageVehicle(g, v, VEHICLE.crashDamage * (speed - VEHICLE.crashSpeed), other?.id ?? 0);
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
  const sa = statsOf(g, a);
  const sb = statsOf(g, b);
  const ma = sa.mass;
  const mb = sb.mass;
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
  impactShare(g, a, b, vn * fa, shareA);
  impactShare(g, b, a, vn * fb, shareB);
}

/** Crash damage for `share` of the impact speed: a share below 1 means the rest of the impact may not hurt `v`. */
function impactShare(g: Game, v: Entity, other: Entity, speed: number, share: number): void {
  if (share >= 1) onImpact(g, v, other, speed);
  else if (speed * share > VEHICLE.crashSpeed) onImpact(g, v, other, speed * share);
  else onImpact(g, v, other, speed, false);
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
  const w = ((v.ai.spin as number | undefined) ?? 0) + (VEHICLE.spinGain * torque) / inertia;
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
  damageVehicle(g, v, p.dmg, p.owner);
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
      if (o.kind === "vehicle") damageVehicle(g, o, s.proj.dmg, s.proj.owner);
      else hurtPed(g, o, s.proj.dmg, s.proj.owner, s.vx / m, s.vy / m);
      if (s.proj.pierce > 0) s.proj.pierce--;
      else {
        g.remove(s);
        break;
      }
    }
  }
}
