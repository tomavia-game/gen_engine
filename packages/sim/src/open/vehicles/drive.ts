/**
 * The driving model, shared by the player, AI drivers and bots.
 *
 * Direction steering (docs/OPENWORLD.md, Vehicles): the control is a world direction
 * and a magnitude ("push the stick where you want to go"), plus a handbrake. The
 * vehicle turns toward the direction at a rate that depends on its speed, accelerates
 * toward its top speed scaled by the magnitude, slows down by itself for sharp
 * corners, brakes and then reverses when the direction is more than
 * VEHICLE.reverseAngle behind it, and keeps only part of its sideways velocity each
 * second (grip), so fast cars slide and heavy ones plough.
 *
 * Collision with the grid is a square collider swept in sub-steps; which tiles block
 * depends on the kind (boats only water, mounts hop Low tiles). An impact above
 * VEHICLE.crashSpeed damages the vehicle (collide.ts).
 */
import { VEHICLE } from "@gen/spec";
import type { Entity } from "../../entity";
import type { Game } from "../../game";
import { angDiff, approach, clamp } from "../../math";
import { statsOf } from "./entity";
import type { VehStats } from "./stats";

export interface DriveInput {
  /** Wanted world direction (need not be normalised). */
  x: number;
  y: number;
  /** Throttle 0..1 (the stick's magnitude). */
  mag: number;
  /** Handbrake (cars) or gallop (mounts): the Dash button. */
  brake: boolean;
  /** AI drivers: slow down to the wanted speed with the footbrake rather than by coasting. */
  stop?: boolean;
}

export const NO_DRIVE: DriveInput = { x: 0, y: 0, mag: 0, brake: false };

/** Below this stick magnitude the vehicle coasts. */
const DEAD = 0.15;
const REVERSE = (VEHICLE.reverseAngle * Math.PI) / 180;
/** Stick angles below this (radians) never slow the vehicle; the full corner slow-down is reached 1.2 rad later. */
const CORNER_FREE = 0.35;

/** Turn rate (rad/s) at a forward speed share s = |speed| / top: tight at low speed, looser near the top. */
export function turnRateAt(st: VehStats, s: number): number {
  const a = Math.min(1, Math.abs(s));
  const low = st.pivot + (1 - st.pivot) * Math.min(1, a / 0.25);
  return st.turn * low * (1.15 - 0.4 * a);
}

/**
 * One tick of the handling model: updates v.dir, v.vx, v.vy (not the position).
 * `topMul` scales the top speed (damage, traffic share).
 */
export function steer(g: Game, v: Entity, inp: DriveInput, topMul = 1): void {
  const st = statsOf(g, v);
  const dt = g.dt;
  if (dt <= 0) return;
  const mount = !st.impl.handbrake;
  let top = st.top * topMul;
  if (mount && inp.brake) top *= VEHICLE.gallop;
  const handbrake = inp.brake && !mount;

  let h = v.dir;
  let hx = Math.cos(h);
  let hy = Math.sin(h);
  const f0 = v.vx * hx + v.vy * hy;
  const mag = Math.min(1, Math.max(0, inp.mag));
  const len = Math.sqrt(inp.x * inp.x + inp.y * inp.y);

  let target = 0;
  let rate = st.acc * st.coast;
  let turnTo = NaN;
  if (mag > DEAD && len > 1e-6) {
    const want = Math.atan2(inp.y, inp.x);
    const delta = angDiff(want, h);
    const behind = Math.abs(delta) > REVERSE;
    if (behind && st.impl.reverses) {
      if (f0 > 0.75) {
        // Still rolling forward: brake first, wheels straight.
        target = 0;
        rate = st.acc * VEHICLE.brake;
      } else {
        target = -top * VEHICLE.reverse * mag;
        rate = f0 > 0 ? st.acc * VEHICLE.brake : st.acc;
        // The rear swings toward the stick.
        turnTo = want + Math.PI;
      }
    } else {
      const sharp = clamp((Math.abs(delta) - CORNER_FREE) / 1.2, 0, 1);
      target = top * mag * (1 - VEHICLE.cornerSlow * sharp);
      rate = f0 < -0.5 ? st.acc * VEHICLE.brake : f0 <= target ? st.acc : st.acc * st.coast;
      turnTo = want;
    }
  }
  if (inp.stop && f0 > target) rate = Math.max(rate, st.acc * VEHICLE.brake);
  if (handbrake) {
    target = 0;
    rate = Math.max(rate, st.acc * VEHICLE.handbrake);
  }

  // 1. Turn the heading (needs some speed unless the kind can pivot).
  if (turnTo === turnTo) {
    const s = f0 / Math.max(1, st.top);
    const omega = turnRateAt(st, s) * (handbrake ? 1.3 : 1);
    const d = angDiff(turnTo, h);
    const step = omega * dt;
    h += d > step ? step : d < -step ? -step : d;
    v.dir = angDiff(h, 0);
    hx = Math.cos(v.dir);
    hy = Math.sin(v.dir);
  }

  // 2. Velocity relative to the new heading: thrust forward, grip sideways.
  let f = v.vx * hx + v.vy * hy;
  let l = -v.vx * hy + v.vy * hx;
  f = approach(f, target, rate * dt);
  const grip = st.grip * (handbrake ? VEHICLE.handbrakeGrip : 1);
  l *= Math.max(0, 1 - grip * dt);
  if (Math.abs(l) < 1e-4) l = 0;
  if (Math.abs(f) < 1e-4 && target === 0) f = 0;
  v.vx = f * hx - l * hy;
  v.vy = f * hy + l * hx;
  v.ai.spd = f;
  v.ai.slip = l;
  if (Math.abs(hx) > 0.2) v.facing = hx < 0 ? -1 : 1;
}

/** Does the square collider of side `size` centred at (x, y) overlap a tile the kind cannot enter? */
export function boxBlocked(g: Game, st: VehStats, x: number, y: number, size = st.size): boolean {
  const r = size / 2 - 1e-4;
  const c0 = Math.floor(x - r);
  const c1 = Math.floor(x + r);
  const r0 = Math.floor(y - r);
  const r1 = Math.floor(y + r);
  for (let ty = r0; ty <= r1; ty++) for (let tx = c0; tx <= c1; tx++) if (st.impl.blocks(g.grid.at(tx, ty))) return true;
  return false;
}

/** Tiles the collider overlaps that the kind cannot enter. */
function overlap(g: Game, st: VehStats, x: number, y: number): number {
  const r = st.size / 2 - 1e-4;
  let n = 0;
  for (let ty = Math.floor(y - r); ty <= Math.floor(y + r); ty++) for (let tx = Math.floor(x - r); tx <= Math.floor(x + r); tx++) if (st.impl.blocks(g.grid.at(tx, ty))) n++;
  return n;
}

export const HIT_X = 1;
export const HIT_Y = 2;

/**
 * Move by (dx, dy) against the grid, X then Y in sub-steps of at most a quarter tile;
 * a blocked axis is bisected to within 1/32 tile of the wall and its velocity removed.
 * Returns HIT_X | HIT_Y bits.
 */
export function moveVehicle(g: Game, v: Entity, dx: number, dy: number): number {
  const st = statsOf(g, v);
  const n = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / 0.25));
  let sx = dx / n;
  let sy = dy / n;
  let hits = 0;
  // Already overlapping a tile it cannot enter (shoved there in a collision): any step that
  // overlaps no more is allowed, so the vehicle can always be driven out instead of freezing.
  const stuck = overlap(g, st, v.x, v.y);
  if (stuck > 0) {
    for (let i = 0; i < n; i++) {
      if (overlap(g, st, v.x + sx, v.y) <= overlap(g, st, v.x, v.y)) v.x += sx;
      else hits |= HIT_X;
      if (overlap(g, st, v.x, v.y + sy) <= overlap(g, st, v.x, v.y)) v.y += sy;
      else hits |= HIT_Y;
      if (overlap(g, st, v.x, v.y) === 0) {
        const rest = n - i - 1;
        return hits | (rest > 0 ? moveVehicle(g, v, sx * rest, sy * rest) : 0);
      }
    }
    return hits;
  }
  for (let i = 0; i < n && (sx !== 0 || sy !== 0); i++) {
    if (sx !== 0) {
      if (!boxBlocked(g, st, v.x + sx, v.y)) v.x += sx;
      else {
        v.x += bisect(sx, (d) => !boxBlocked(g, st, v.x + d, v.y));
        sx = 0;
        hits |= HIT_X;
      }
    }
    if (sy !== 0) {
      if (!boxBlocked(g, st, v.x, v.y + sy)) v.y += sy;
      else {
        v.y += bisect(sy, (d) => !boxBlocked(g, st, v.x, v.y + d));
        sy = 0;
        hits |= HIT_Y;
      }
    }
  }
  return hits;
}

/** Largest step toward `d` (within 1/32 of it) that `ok` accepts; 0 when none. */
function bisect(d: number, ok: (d: number) => boolean): number {
  let lo = 0;
  let hi = d;
  for (let k = 0; k < 5; k++) {
    const mid = (lo + hi) / 2;
    if (ok(mid)) lo = mid;
    else hi = mid;
  }
  return lo;
}

/**
 * Integrate one tick: move with collision and report the wall impact speed (the
 * velocity component into the wall), bouncing a little off it.
 */
export function integrate(g: Game, v: Entity): number {
  const dt = g.dt;
  if (dt <= 0) return 0;
  const vx = v.vx;
  const vy = v.vy;
  const hits = moveVehicle(g, v, vx * dt, vy * dt);
  v.hits = hits;
  let impact = 0;
  if (hits & HIT_X) {
    impact = Math.max(impact, Math.abs(vx));
    v.vx = -vx * 0.2;
  }
  if (hits & HIT_Y) {
    impact = Math.max(impact, Math.abs(vy));
    v.vy = -vy * 0.2;
  }
  if (hits) v.ai.spd = v.vx * Math.cos(v.dir) + v.vy * Math.sin(v.dir);
  return impact;
}
