/**
 * AI drivers. An AI-driven vehicle (e.ai.drv === "ai") follows its orders (e.ai.c)
 * through the same driving model as the player (drive.ts), so what a bot or a
 * pursuer can do, the player can do too.
 *
 * Orders:
 * - park: no input; the vehicle coasts to a stop.
 * - traffic: follow the road graph in the right-hand lane at VEHICLE.trafficSpeed of
 *   top speed, choosing turns at nodes by g.rand(), stopping for obstacles in a ray
 *   AMBIENT.ray tiles ahead, honking after AMBIENT.honkAfter seconds and overtaking a
 *   still obstacle (a parked car) after AMBIENT.passAfter when the other lane is free.
 *   Blocked for AMBIENT.giveUp (a gridlock, a car parked across a busy lane, a dead end)
 *   it gives up: an ambient car off screen is marked `gaveUp` for the ambient pass to
 *   replace, any other turns round in a few forward and reverse moves (AMBIENT.turnMax at
 *   most) and drives back the way it came. It never chooses a dead end while it has a
 *   choice, and turns round at once at the end of one.
 * - pursue: chase an entity, straight at it when it is near and in sight, otherwise
 *   along the road graph; keep VEHICLE.pursueGap behind unless ramming. A ram is a
 *   telegraph (a line toward the target, a horn) of at least OPEN_FAIR.ramTell during
 *   which the vehicle does not speed up, then a VEHICLE.ramWindow window in which it
 *   accelerates at the target and its hits hurt (collide.ts checks e.armedT).
 * - route: drive to a point along the road graph and stop there (c.done).
 * - flee: drive away from an entity along the road graph.
 *
 * Stuck drivers reverse after VEHICLE.stuckReverse seconds without progress and are
 * put back on the nearest road node after VEHICLE.stuckReset (when off screen, or
 * after twice that on screen), so mission vehicles never stay wedged.
 */
import { AMBIENT, FAIR, Flag, OPEN_FAIR, VEHICLE } from "@gen/spec";
import type { Entity } from "../../entity";
import type { Game } from "../../game";
import { angDiff, clamp } from "../../math";
import { endTell, startTell, tellReady } from "../../ai/helpers";
import { onScreen } from "../core";
import { MASK } from "../../world/grid";
import { boxBlocked, steer, integrate, NO_DRIVE, type DriveInput } from "./drive";
import { damageTop, forwardSpeed, statsOf } from "./entity";
import { horn } from "./events";
import {
  edgeDir, lanePoint, laneOffset, nearestEdge, nearestNode, otherEnd, roadNet, routePoints, type EdgeKind, type NetEdge, type RoadNet,
} from "./roads";
import { onImpact } from "./collide";
import { playerVehicle } from "./player";

type Pt = { x: number; y: number };

export type Orders =
  | { m: "park" }
  | {
      m: "traffic"; e: number; from: number; next: number; pass: number;
      /** Turning round (seconds left of AMBIENT.turnMax), its phase (1 forward, -1 reverse) and seconds in it. */
      turn?: number; tph?: number; tpt?: number;
    }
  | { m: "pursue"; tgt: number; ram: boolean; pts: Pt[]; pi: number; replan: number; rs: "chase" | "tell" | "ram" | "cool"; rt: number }
  | { m: "route"; tx: number; ty: number; share: number; pts: Pt[]; pi: number; done: boolean }
  | { m: "flee"; from: number; pts: Pt[]; pi: number; replan: number };

export const orders = (v: Entity): Orders => v.ai.c as Orders;

/**
 * The least throttle an AI driver asks for while it still wants to move: above the steering
 * dead zone (drive.ts), so a slow route (a tail target at a low share of top speed) slowing
 * for a corner still creeps round it, and the stuck watch still sees a driver that wants to go.
 */
const CRAWL = 0.2;

/* ------------------------------------------------------------ public orders */

export function park(v: Entity): void {
  v.ai.c = { m: "park" };
}

/** Join traffic at the nearest road edge (right-hand lane, heading the way the vehicle faces). */
export function joinTraffic(g: Game, v: Entity): boolean {
  const net = roadNet(g);
  if (!net) return false;
  const st = statsOf(g, v);
  const ep = nearestEdge(net, v.x, v.y, 12, st.impl.roads.filter((k) => k !== "path"));
  if (!ep) return false;
  const e = ep.edge;
  const fwd = Math.cos(v.dir) * e.dx + Math.sin(v.dir) * e.dy >= 0;
  v.ai.c = { m: "traffic", e: e.i, from: fwd ? e.a : e.b, next: -1, pass: 0 };
  return true;
}

export function pursue(v: Entity, target: number, ram: boolean): void {
  v.ai.c = { m: "pursue", tgt: target, ram, pts: [], pi: 0, replan: 0, rs: "chase", rt: 0 };
}

/** How far from a place a route order looks for a road to end on, when none is near it. */
const FAR_ROAD = 96;

const LAND: readonly EdgeKind[] = ["street", "avenue", "path"];

/**
 * A route order's points: along the roads to (x, y). Without such a route it tries, in turn:
 * the roads nearest the vehicle and the place even when they are far (a car spawned in a
 * yard, a pier at the end of a long quay: join the nearest road, leave it where it comes
 * nearest the place); then, for a land vehicle, footpaths as well (a district its roads
 * reach only by a path). Only then straight across the city.
 */
function routeTo(net: RoadNet, v: Entity, x: number, y: number, kinds: readonly EdgeKind[]): Pt[] {
  const direct = routePoints(net, v.x, v.y, x, y, kinds);
  if (direct.length > 1) return direct;
  const sets = kinds.includes("water") ? [kinds] : [kinds, LAND];
  for (const ks of sets) {
    const a = nearestEdge(net, v.x, v.y, FAR_ROAD, ks);
    const b = nearestEdge(net, x, y, FAR_ROAD, ks);
    if (!a || !b) continue;
    const via = routePoints(net, a.x, a.y, b.x, b.y, ks);
    if (via.length > 1) return [...via.slice(0, -1), { x, y }];
  }
  return direct;
}

/** Drive to (x, y) along roads at `share` of top speed and stop there. */
export function driveTo(g: Game, v: Entity, x: number, y: number, share = 1): void {
  const net = roadNet(g);
  const st = statsOf(g, v);
  const pts = net ? routeTo(net, v, x, y, st.impl.roads) : [{ x, y }];
  v.ai.c = { m: "route", tx: x, ty: y, share: clamp(share, CRAWL, 1), pts, pi: 0, done: false };
}

export function flee(v: Entity, from: number): void {
  v.ai.c = { m: "flee", from, pts: [], pi: 0, replan: 0 };
}

/** A route order has arrived (or there is none to finish). */
export function arrived(v: Entity): boolean {
  const c = orders(v);
  return c.m === "route" ? c.done : false;
}

/* --------------------------------------------------------------------- tick */

/** Update an AI-driven or driverless vehicle for one tick (the player's vehicle is moved in player.ts). */
export function updateAiVehicle(g: Game, v: Entity): void {
  const st = statsOf(g, v);
  let inp: DriveInput = NO_DRIVE;
  let topMul = 1;
  if (v.armedT > 0) v.armedT -= g.dt;
  // A parked vehicle at rest stays put: steering with no input and moving by zero change
  // nothing, so skip them (most live vehicles in a city are parked).
  if (v.ai.drv !== "ai" && (v.ai.wreckT ?? -1) < 0 && v.vx === 0 && v.vy === 0 && !v.ai.spd && !v.ai.spin) {
    v.hits = 0;
    v.anim = "idle";
    return;
  }
  if (v.ai.drv === "ai" && (v.ai.wreckT ?? -1) < 0) {
    const c = orders(v);
    switch (c.m) {
      case "traffic":
        inp = trafficInput(g, v, c);
        break;
      case "pursue":
        inp = pursueInput(g, v, c);
        break;
      case "route":
        inp = giveWay(g, v, followInput(g, v, c.pts, c, c.share, true));
        if (c.pi >= c.pts.length) c.done = true;
        break;
      case "flee":
        inp = fleeInput(g, v, c);
        break;
      default:
        inp = NO_DRIVE;
    }
    inp = unstick(g, v, inp);
  } else if (v.ai.wreckT >= 0) topMul = VEHICLE.burningTop;
  if (topMul === 1) topMul = damageTop(v);
  steer(g, v, inp, topMul);
  const impact = integrate(g, v);
  if (impact > 0) onImpact(g, v, null, impact);
  v.anim = Math.abs(v.ai.spd) > 0.3 ? "move" : "idle";
  void st;
}

/* ---------------------------------------------------------------- following */

interface Follow {
  pi: number;
}

/**
 * Steer along a polyline: aim at the current point, advance when close to it or past
 * it, slow down before sharp bends, stop at the end when `stop`.
 */
function followInput(g: Game, v: Entity, pts: Pt[], f: Follow, share: number, stop: boolean): DriveInput {
  const st = statsOf(g, v);
  const spd = Math.abs(forwardSpeed(v));
  const reach = Math.max(2.2, spd * 0.3);
  while (f.pi < pts.length) {
    const p = pts[f.pi]!;
    const d = Math.sqrt((p.x - v.x) ** 2 + (p.y - v.y) ** 2);
    const last = f.pi === pts.length - 1;
    // A sharp corner is reached only near it: skipped from a speed-scaled distance, the slow-down for
    // the bend never happens and a fast car cuts the corner into the buildings on its inside.
    const n = pts[f.pi + 1];
    const sharp = !!n && f.pi > 0 && Math.abs(angDiff(Math.atan2(n.y - p.y, n.x - p.x), Math.atan2(p.y - pts[f.pi - 1]!.y, p.x - pts[f.pi - 1]!.x))) > 0.6;
    if (d < (last ? 1.5 : sharp ? 2.2 : reach)) {
      f.pi++;
      continue;
    }
    // Passed it: the next point is nearer than this one is to it.
    const q = pts[f.pi + 1];
    if (q && Math.sqrt((q.x - v.x) ** 2 + (q.y - v.y) ** 2) < Math.sqrt((q.x - p.x) ** 2 + (q.y - p.y) ** 2) - 0.5) {
      f.pi++;
      continue;
    }
    break;
  }
  if (f.pi >= pts.length) return NO_DRIVE;
  const p = pts[f.pi]!;
  const dx = p.x - v.x;
  const dy = p.y - v.y;
  const d = Math.sqrt(dx * dx + dy * dy);
  let mag = Math.max(CRAWL, share);
  let slow = false;
  // Bends: slow toward the corner speed when the next leg turns sharply, braking rather than coasting
  // (a car coasting from top speed is still fast at the corner and runs wide into whatever is beyond it).
  const q = pts[f.pi + 1];
  if (q) {
    const a1 = Math.atan2(dy, dx);
    const a2 = Math.atan2(q.y - p.y, q.x - p.x);
    const bend = Math.abs(angDiff(a2, a1));
    if (bend > 0.6 && d < 4 + spd * 0.6) (mag = Math.min(mag, Math.max(CRAWL, Math.max(0.3, 1 - bend / 2.4) * share))), (slow = true);
  } else if (stop) mag = Math.min(mag, Math.max(0.15, d / 8));
  void st;
  const aim = rejoin(v, pts, f.pi, spd);
  return { x: aim ? aim.x - v.x : dx, y: aim ? aim.y - v.y : dy, mag, brake: false, ...(slow ? { stop: true } : {}) };
}

/** A route driver keeps this far (tiles, nose to body) from the player in front of it. */
const GIVE_WAY_GAP = 1;

/**
 * A route driver (a tail target, a fleeing chase target) gives way to the player: it brakes for the
 * player's car, or the player on foot, close in front of it rather than driving into them and shoving
 * them down the street (only pursuers ram, and they announce it first: OPEN_FAIR.ramTell), and once the
 * player has stood in its way for AMBIENT.passAfter it steers round them on whichever side has room,
 * as traffic overtakes a parked car. Meeting a tail target head on in a street is then a car pulling
 * round the player, not a shoving match.
 */
function giveWay(g: Game, v: Entity, inp: DriveInput): DriveInput {
  const o = playerVehicle(g) ?? g.player;
  if (inp.mag < CRAWL || !o.alive || o === v) {
    v.ai.gwT = 0;
    v.ai.gwP = 0;
    return inp;
  }
  const st = statsOf(g, v);
  const fwd = forwardSpeed(v);
  const spd = Math.abs(fwd);
  const half = st.size / 2;
  const or = Math.max(o.w, o.h) / 2;
  // Going round them: along the heading it had when it pulled out, until it is level with them.
  if ((v.ai.gwP ?? 0) > 0) {
    v.ai.gwP -= g.dt;
    const hx = Math.cos(v.ai.gwH as number);
    const hy = Math.sin(v.ai.gwH as number);
    if ((o.x - v.x) * hx + (o.y - v.y) * hy > 0) return passInput(v, o, hx, hy, v.ai.gwS as number, or + half + 0.6, inp);
    v.ai.gwP = 0;
  }
  // Along the way it is going: the heading when rolling forward, else the way the stick points.
  const ang = spd > 0.5 && fwd > 0 ? v.dir : Math.atan2(inp.y, inp.x);
  const hx = Math.cos(ang);
  const hy = Math.sin(ang);
  const rx = o.x - v.x;
  const ry = o.y - v.y;
  const along = rx * hx + ry * hy;
  const side = -rx * hy + ry * hx;
  const look = GIVE_WAY_GAP + 1.5 + spd * 0.5;
  const gap = along - or - half;
  if (along <= 0 || gap > look || Math.abs(side) > half * 0.9 + or) {
    v.ai.gwT = 0;
    return inp;
  }
  const still = Math.sqrt(o.vx * o.vx + o.vy * o.vy) < 0.5;
  v.ai.gwT = spd < 0.6 && still ? (v.ai.gwT ?? 0) + g.dt : 0;
  if ((v.ai.gwT ?? 0) >= AMBIENT.passAfter) {
    // Round them on the side of its line they leave free (its right when they stand square in the middle).
    const clear = or + half + 0.6;
    const first = side > 0.05 ? -1 : 1;
    for (const s of [first, -first]) {
      if (boxBlocked(g, st, o.x - hy * s * clear, o.y + hx * s * clear, st.size * 0.8)) continue;
      v.ai.gwT = 0;
      v.ai.gwP = PASS_SECONDS;
      v.ai.gwH = ang;
      v.ai.gwS = s;
      return passInput(v, o, hx, hy, s, clear, inp);
    }
  }
  const k = Math.max(0, gap - GIVE_WAY_GAP) / look;
  return k * inp.mag < CRAWL ? { ...inp, mag: 0, stop: true } : { ...inp, mag: inp.mag * k, stop: true };
}

/** Seconds a route driver spends at most going round the player before it takes up its route again. */
const PASS_SECONDS = 4;

/**
 * Crawl toward the point beside the player (`s`: which side of the line (hx, hy), `clear` tiles out): level with
 * them until it is out that far, then a little beyond, so its front corner does not clip them as it pulls out.
 */
function passInput(v: Entity, o: Entity, hx: number, hy: number, s: number, clear: number, inp: DriveInput): DriveInput {
  const out = (-(v.x - o.x) * hy + (v.y - o.y) * hx) * s;
  const ahead = out > clear - 0.3 ? 1.5 : 0;
  const x = o.x - hy * s * clear + hx * ahead;
  const y = o.y + hx * s * clear + hy * ahead;
  return { x: x - v.x, y: y - v.y, mag: Math.min(inp.mag, Math.max(CRAWL, 0.35)), brake: false };
}

/** Off its leg by more than this (tiles), a route follower steers back onto the leg instead of straight at the point. */
const OFF_LEG = 1.5;

/**
 * Knocked off its leg (run wide at a corner, backed off a wall), a car heading straight for the next
 * point cuts across whatever lies between, such as the corner of a building on the inside of the turn,
 * and wedges its nose there. Aim instead a little ahead of the nearest point of the leg, back onto the road.
 */
export function rejoin(v: Entity, pts: Pt[], pi: number, spd: number): Pt | null {
  const a = pi > 0 ? pts[pi - 1] : undefined;
  const b = pts[pi];
  if (!a || !b) return null;
  const lx = b.x - a.x;
  const ly = b.y - a.y;
  const len = Math.sqrt(lx * lx + ly * ly);
  if (len < 2) return null;
  const ux = lx / len;
  const uy = ly / len;
  const rx = v.x - a.x;
  const ry = v.y - a.y;
  if (Math.abs(rx * uy - ry * ux) <= OFF_LEG) return null;
  const s = Math.min(len, Math.max(0, rx * ux + ry * uy) + Math.max(2, spd * 0.3));
  return { x: a.x + ux * s, y: a.y + uy * s };
}

/* ------------------------------------------------------------------ traffic */

function trafficInput(g: Game, v: Entity, c: Extract<Orders, { m: "traffic" }>): DriveInput {
  const net = roadNet(g);
  const st = statsOf(g, v);
  let e = net?.edges[c.e];
  if (!net || !e) {
    if (!joinTraffic(g, v)) park(v);
    return NO_DRIVE;
  }
  const kinds = st.impl.roads.filter((k) => k !== "path");
  const to = otherEnd(e, c.from);
  const from = net.nodes[c.from]!;
  const dir = edgeDir(e, c.from);
  let t = (v.x - from.x) * dir.x + (v.y - from.y) * dir.y;
  // Choose the next edge in good time (seeded), and switch onto it at the junction.
  if (c.next < 0 || !net.edges[c.next]) c.next = chooseNext(g, net, e, to, kinds);
  // A dead end ahead (no other way on): turn round before reaching it rather than wait at its wall.
  if (!c.turn && c.next === c.e && e.len - t < 4 + st.size) startTurn(net, v, c);
  if (c.turn) return turnInput(g, v, c);
  const off = laneOffset(e);
  if (t >= e.len - off - 0.6) {
    const nx = net.edges[c.next]!;
    c.from = to;
    c.e = nx.i;
    c.next = -1;
    e = nx;
    const f2 = net.nodes[c.from]!;
    const d2 = edgeDir(e, c.from);
    t = (v.x - f2.x) * d2.x + (v.y - f2.y) * d2.y;
    c.next = chooseNext(g, net, e, otherEnd(e, c.from), kinds);
  }
  const spd = Math.abs(forwardSpeed(v));
  const look = c.pass > 0 ? 1.8 + spd * 0.3 : 2.5 + spd * 0.3;
  const side = c.pass > 0 ? -laneOffset(e) : laneOffset(e);
  if (c.pass > 0) c.pass -= g.dt;
  let aim: Pt;
  const cur = net.edges[c.e]!;
  if (t + look <= cur.len) aim = lanePoint(net, cur, c.from, Math.max(0, t) + look, side);
  else {
    const nx = net.edges[c.next]!;
    aim = lanePoint(net, nx, otherEnd(cur, c.from), t + look - cur.len, laneOffset(nx));
  }
  let mag: number = VEHICLE.trafficSpeed;
  // Slow for the turn at the end of the edge.
  const nx = net.edges[c.next]!;
  const d1 = edgeDir(cur, c.from);
  const d2 = edgeDir(nx, otherEnd(cur, c.from));
  const turn = d1.x * d2.x + d1.y * d2.y;
  if (turn < 0.7 && cur.len - t < 9) mag *= 0.55;
  // Obstacles ahead.
  let ob = obstacleAhead(g, v, AMBIENT.ray);
  if (ob && !ob.id) {
    // A wall straight ahead of a car still swinging into its lane (out of a turn, or turned round) is not
    // where it is going: look along the way it steers, or it would wait for ever at a kerb it is turning from.
    const ang = Math.atan2(aim.y - v.y, aim.x - v.x);
    if (Math.abs(angDiff(ang, v.dir)) > 0.15) ob = obstacleAhead(g, v, AMBIENT.ray, false, ang);
  }
  let stop = false;
  if (ob && c.pass > 0 && ob.still && !ob.walker) {
    // Going round a parked car: crawl past it in the other lane, slowly enough that a scrape is only a nudge.
    mag = Math.min(mag, VEHICLE.trafficSpeed * 0.35);
  } else if (ob) {
    // Keep well back from still vehicles (room to pull out round them), closer to people and moving traffic.
    const keep = ob.still && !ob.walker ? 2.4 : 1.2;
    const gap = Math.max(0, ob.d - keep);
    mag = Math.min(mag, (gap / AMBIENT.ray) * VEHICLE.trafficSpeed);
    stop = true;
    if (ob.d < keep + 0.4) mag = 0;
    if (spd < 0.6) {
      v.ai.blockT = (v.ai.blockT ?? 0) + g.dt;
      if (v.ai.blockT >= AMBIENT.honkAfter && (v.ai.hornT ?? 0) <= 0) {
        horn(g, v);
        v.ai.hornT = 3;
      }
      // A still obstacle that is not a person: go round it in the other lane when it is clear.
      if (v.ai.blockT >= AMBIENT.passAfter && ob.still && !ob.walker && c.pass <= 0 && laneClear(g, v, cur, c.from, t)) c.pass = 4;
      else if (v.ai.blockT >= AMBIENT.giveUp) {
        // Waited long enough: an ambient car out of sight is replaced (the ambient pass removes it);
        // anything else turns round and goes back the way it came.
        if (v.ai.amb === "traffic" && !onScreen(g, v.x, v.y)) v.ai.gaveUp = true;
        else startTurn(net, v, c);
        v.ai.blockT = 0;
      }
    }
  } else {
    v.ai.blockT = 0;
    // On its way again: it counts toward the traffic cap like any other car.
    if (v.ai.gaveUp) v.ai.gaveUp = false;
  }
  if ((v.ai.hornT ?? 0) > 0) v.ai.hornT -= g.dt;
  void st;
  return { x: aim.x - v.x, y: aim.y - v.y, mag, brake: false, stop };
}

/** Head back along the current edge: the lane on the other side, reached by turning round. */
function startTurn(net: RoadNet, v: Entity, c: Extract<Orders, { m: "traffic" }>): void {
  const e = net.edges[c.e];
  if (!e) return;
  c.from = otherEnd(e, c.from);
  c.next = -1;
  c.pass = 0;
  c.turn = AMBIENT.turnMax;
  c.tph = 1;
  c.tpt = 0;
  v.ai.blockT = 0;
}

/** Turned within this angle (radians) of the new lane's direction: the turn is done. */
const TURNED = 0.3;

/**
 * Turning round: forward with the wheels on full lock until something is close ahead (or a
 * moment passes), then reverse with them the other way until something is close behind, as
 * often as the road's width needs, toward the left (across the oncoming lane). Out of time,
 * an ambient car is marked to be replaced and any car is handed to the stuck watch.
 */
function turnInput(g: Game, v: Entity, c: Extract<Orders, { m: "traffic" }>): DriveInput {
  const net = roadNet(g)!;
  const e = net.edges[c.e]!;
  const d = edgeDir(e, c.from);
  const want = Math.atan2(d.y, d.x);
  const delta = angDiff(want, v.dir);
  c.turn = (c.turn ?? 0) - g.dt;
  c.tpt = (c.tpt ?? 0) + g.dt;
  if (Math.abs(delta) < TURNED || c.turn <= 0) {
    if (c.turn <= 0) {
      if (v.ai.amb === "traffic") v.ai.gaveUp = true;
      // The stuck watch puts it back on a road (on screen too: it has been stuck long enough).
      v.ai.stk = Math.max(v.ai.stk ?? 0, VEHICLE.stuckReset * 2);
    }
    c.turn = 0;
    c.tph = 0;
    c.tpt = 0;
    v.ai.blockT = 0;
    return NO_DRIVE;
  }
  // y grows down: a negative angle turns left. Nearly straight back, turn left; otherwise the short way.
  const s = Math.abs(delta) > 2.6 ? -1 : Math.sign(delta) || -1;
  const spd = forwardSpeed(v);
  if (c.tph === 1) {
    const ob = obstacleAhead(g, v, 1.2);
    if ((ob && ob.d < 0.6) || c.tpt > 2.2) (c.tph = -1), (c.tpt = 0);
  } else {
    const ob = obstacleAhead(g, v, 1.2, true);
    // Backing off the far edge of the road onto the pavement also ends the reverse (a car that pulls
    // away harder after the stop reaches that edge sooner than the time limit).
    const ep = c.tpt > 0.3 ? nearestEdge(net, v.x, v.y, 8) : null;
    const off = !!ep && ep.d > ep.edge.w / 2 + 0.8;
    if ((ob && ob.d < 0.6) || c.tpt > 1.6 || off) (c.tph = 1), (c.tpt = 0);
  }
  if (c.tph === 1) {
    const a = v.dir + s * 1.4;
    return { x: Math.cos(a), y: Math.sin(a), mag: spd < -0.3 ? 0.2 : 0.45, brake: false };
  }
  // Reverse: the stick well behind, so the nose keeps swinging the same way (drive.ts turns the rear toward the stick).
  const a = v.dir - s * (Math.PI - 0.7);
  return { x: Math.cos(a), y: Math.sin(a), mag: 0.5, brake: false };
}

/** A node where a vehicle of these kinds can only turn back. */
function deadEnd(net: RoadNet, node: number, via: number, kinds: readonly string[]): boolean {
  for (const ei of net.adj[node]!) if (ei !== via && kinds.includes(net.edges[ei]!.kind)) return false;
  return true;
}

function chooseNext(g: Game, net: RoadNet, e: NetEdge, node: number, kinds: readonly string[]): number {
  let opts: NetEdge[] = [];
  const din = edgeDir(e, otherEnd(e, node));
  for (const ei of net.adj[node]!) {
    if (ei === e.i) continue;
    const x = net.edges[ei]!;
    if (!kinds.includes(x.kind)) continue;
    opts.push(x);
  }
  if (!opts.length) return e.i;
  // Not into a dead end while there is a way on.
  const through = opts.filter((x) => !deadEnd(net, otherEnd(x, node), x.i, kinds));
  if (through.length) opts = through;
  // Straight on is a little more likely than turning.
  let total = 0;
  const w = opts.map((x) => {
    const d = edgeDir(x, node);
    const wt = d.x * din.x + d.y * din.y > 0.7 ? 2 : 1;
    total += wt;
    return wt;
  });
  let r = g.rand() * total;
  for (let i = 0; i < opts.length; i++) {
    r -= w[i]!;
    if (r <= 0) return opts[i]!.i;
  }
  return opts[opts.length - 1]!.i;
}

/** Is the left (oncoming) lane clear for an overtake over the next 10 tiles? */
function laneClear(g: Game, v: Entity, e: NetEdge, from: number, t: number): boolean {
  const net = roadNet(g)!;
  const st = statsOf(g, v);
  for (let s = 1; s <= 10; s += 1.5) {
    const p = lanePoint(net, e, from, t + s, -laneOffset(e));
    if (boxBlocked(g, st, p.x, p.y)) return false;
    const r = st.size / 2 + 0.2;
    const near = g.spatial.query(p.x - r - 2, p.y - r - 2, p.x + r + 2, p.y + r + 2, g.q3);
    for (const o of near) {
      if (o === v || !o.alive || o.gone || (o.kind !== "vehicle" && o.kind !== "player" && o.kind !== "ped" && o.kind !== "npc" && o.kind !== "enemy")) continue;
      if (Math.abs(o.x - p.x) < r + o.w / 2 && Math.abs(o.y - p.y) < r + o.h / 2) return false;
    }
  }
  return true;
}

export interface Obstacle {
  d: number;
  /** Not moving (a parked car, a wall). */
  still: boolean;
  /** A person (the player on foot, a pedestrian, an NPC, an enemy). */
  walker: boolean;
  id: number;
}

/** The nearest thing in a ray `len` tiles ahead of the vehicle's nose (behind its tail with `back`; along `ang` instead of the heading when given), within its width. */
export function obstacleAhead(g: Game, v: Entity, len: number, back = false, ang = v.dir): Obstacle | null {
  const st = statsOf(g, v);
  const hx = back ? -Math.cos(ang) : Math.cos(ang);
  const hy = back ? -Math.sin(ang) : Math.sin(ang);
  const half = st.size / 2;
  const reach = half + len;
  let best: Obstacle | null = null;
  // Walls and water.
  for (let s = half + 0.5; s <= reach; s += 0.5) {
    if (boxBlocked(g, st, v.x + hx * s, v.y + hy * s, st.size * 0.6)) {
      best = { d: s - half, still: true, walker: false, id: 0 };
      break;
    }
  }
  const x0 = Math.min(v.x, v.x + hx * reach) - half - 1;
  const x1 = Math.max(v.x, v.x + hx * reach) + half + 1;
  const y0 = Math.min(v.y, v.y + hy * reach) - half - 1;
  const y1 = Math.max(v.y, v.y + hy * reach) + half + 1;
  const near = g.spatial.query(x0, y0, x1, y1, g.q3);
  for (const o of near) {
    if (o === v || !o.alive || o.gone) continue;
    if (o.kind !== "vehicle" && o.kind !== "player" && o.kind !== "ped" && o.kind !== "npc" && o.kind !== "enemy") continue;
    if (o.kind === "player" && o.flags & Flag.Driving) continue;
    const rx = o.x - v.x;
    const ry = o.y - v.y;
    const along = rx * hx + ry * hy;
    const perp = Math.abs(-rx * hy + ry * hx);
    const or = Math.max(o.w, o.h) / 2;
    if (along <= 0 || along - or - half > len || perp > half * 0.9 + or) continue;
    // A vehicle coming the other way in its own lane is not in the way.
    const d = Math.max(0, along - or - half);
    if (!best || d < best.d) {
      const ov = Math.sqrt(o.vx * o.vx + o.vy * o.vy);
      best = { d, still: ov < 0.3, walker: o.kind !== "vehicle", id: o.id };
    }
  }
  return best;
}

/* ------------------------------------------------------------------ pursuit */

function pursueInput(g: Game, v: Entity, c: Extract<Orders, { m: "pursue" }>): DriveInput {
  const tgt = g.get(c.tgt);
  if (!tgt || !tgt.alive) {
    park(v);
    return NO_DRIVE;
  }
  const st = statsOf(g, v);
  const dx = tgt.x - v.x;
  const dy = tgt.y - v.y;
  const d = Math.sqrt(dx * dx + dy * dy);
  const see = d < 26 && g.grid.los(v.x, v.y, tgt.x, tgt.y, MASK.projectile);
  const ang = Math.atan2(dy, dx);
  const facing = Math.abs(angDiff(ang, v.dir));
  const spd = forwardSpeed(v);

  // Ram state machine (hostile pursuers only).
  if (c.ram) {
    if (c.rs === "tell") {
      const tg = v.telegraphs.find((t) => t.dir !== undefined && (t as { pat?: string }).pat === "ram") ?? v.telegraphs[0];
      if (tg) {
        tg.x = v.x;
        tg.y = v.y;
        tg.dir = ang;
        tg.r = Math.min(VEHICLE.ramRange, d);
      }
      if (!tg || tellReady(tg)) {
        if (tg) endTell(v, tg, VEHICLE.ramWindow);
        else v.armedT = VEHICLE.ramWindow;
        c.rs = "ram";
      } else {
        // Hold the speed it had: no acceleration at the target before the tell completes.
        const hold = Math.max(0, spd) / Math.max(1, st.top);
        return { x: dx, y: dy, mag: Math.min(hold, 1), brake: false };
      }
    }
    if (c.rs === "ram") {
      if (v.armedT <= 0) {
        c.rs = "cool";
        c.rt = VEHICLE.ramCooldown;
      } else return { x: dx + tgt.vx * 0.2, y: dy + tgt.vy * 0.2, mag: 1, brake: false };
    }
    if (c.rs === "cool") {
      c.rt -= g.dt;
      if (c.rt <= 0) c.rs = "chase";
    }
    if (c.rs === "chase" && see && d < VEHICLE.ramRange && d > 3 && facing < 0.5) {
      c.rs = "tell";
      startTell(v, g, "ram", "line", v.x, v.y, d, st.size, ang, Math.max(OPEN_FAIR.ramTell, FAIR.minTell));
      horn(g, v);
      return { x: dx, y: dy, mag: Math.max(0, spd) / Math.max(1, st.top), brake: false };
    }
  }

  if (see && d < 20) {
    // Straight at it, leading a little; keep a gap unless ramming.
    const lead = Math.min(0.6, d / Math.max(4, st.top));
    const ax = dx + tgt.vx * lead;
    const ay = dy + tgt.vy * lead;
    const gap = VEHICLE.pursueGap + st.size / 2;
    let mag = 1;
    if (d < gap * 2) mag = clamp((d - gap) / gap, 0, 1) * 0.9 + Math.min(1, Math.sqrt(tgt.vx * tgt.vx + tgt.vy * tgt.vy) / st.top) * 0.6;
    return { x: ax, y: ay, mag: clamp(mag, 0, 1), brake: false, stop: d < gap * 2 };
  }
  // Out of sight or far: along the roads, re-planned every second.
  c.replan -= g.dt;
  const end = c.pts[c.pts.length - 1];
  if (c.replan <= 0 || !end || (end.x - tgt.x) ** 2 + (end.y - tgt.y) ** 2 > 64) {
    const net = roadNet(g);
    c.pts = net ? routePoints(net, v.x, v.y, tgt.x, tgt.y, st.impl.roads) : [{ x: tgt.x, y: tgt.y }];
    c.pi = 0;
    c.replan = 1;
  }
  return followInput(g, v, c.pts, c, 1, false);
}

/* -------------------------------------------------------------------- flee */

function fleeInput(g: Game, v: Entity, c: Extract<Orders, { m: "flee" }>): DriveInput {
  const th = g.get(c.from);
  const net = roadNet(g);
  const st = statsOf(g, v);
  c.replan -= g.dt;
  if (net && (c.replan <= 0 || c.pi >= c.pts.length)) {
    const tx = th ? th.x : v.x - Math.cos(v.dir) * 10;
    const ty = th ? th.y : v.y - Math.sin(v.dir) * 10;
    // The node 20 to 70 tiles away that is furthest from the threat and not toward it.
    let best = -1;
    let bs = -Infinity;
    for (let i = 0; i < net.nodes.length; i++) {
      const n = net.nodes[i]!;
      const dv = Math.sqrt((n.x - v.x) ** 2 + (n.y - v.y) ** 2);
      if (dv < 20 || dv > 70) continue;
      if (!net.adj[i]!.some((ei) => st.impl.roads.includes(net.edges[ei]!.kind))) continue;
      const dt = Math.sqrt((n.x - tx) ** 2 + (n.y - ty) ** 2);
      const s = dt - dv * 0.4;
      if (s > bs) (bs = s), (best = i);
    }
    if (best < 0) best = nearestNode(net, v.x + (v.x - tx), v.y + (v.y - ty), st.impl.roads);
    const n = net.nodes[best];
    c.pts = n ? routePoints(net, v.x, v.y, n.x, n.y, st.impl.roads) : [];
    c.pi = 0;
    c.replan = 3;
  }
  return followInput(g, v, c.pts, c, 1, false);
}

/* -------------------------------------------------------------------- stuck */

/** Reverse out of a wedge, then reset to a road node if that did not help. */
function unstick(g: Game, v: Entity, inp: DriveInput): DriveInput {
  const want = inp.mag >= CRAWL;
  v.ai.pt = (v.ai.pt ?? 0) + g.dt;
  if (v.ai.pt >= 0.5) {
    let moved = Math.sqrt((v.x - (v.ai.sx ?? v.x)) ** 2 + (v.y - (v.ai.sy ?? v.y)) ** 2);
    // On a route, headway is coming nearer the next point than it has been on this leg: a car rocking
    // back and forth against a wall at a corner it cut moves, and wins back on each push forward what
    // its reversing gave up, but gets nowhere, and must count as stuck to be reset.
    const c = orders(v);
    if (c.m === "route") {
      const p = c.pts[c.pi];
      const d = p ? Math.sqrt((p.x - v.x) ** 2 + (p.y - v.y) ** 2) : 0;
      if (v.ai.rpi !== c.pi || v.ai.rd === undefined) {
        v.ai.rd = d;
        v.ai.rpi = c.pi;
      } else {
        const gain = (v.ai.rd as number) - d;
        moved = Math.min(moved, gain);
        if (gain >= 0.4) v.ai.rd = d;
      }
    }
    if (want && moved < 0.4 && !(v.ai.blockT > 0)) v.ai.stk = (v.ai.stk ?? 0) + v.ai.pt;
    else v.ai.stk = 0;
    v.ai.sx = v.x;
    v.ai.sy = v.y;
    v.ai.pt = 0;
  }
  const stk = v.ai.stk ?? 0;
  if (stk >= VEHICLE.stuckReset && (!onScreen(g, v.x, v.y) || stk >= VEHICLE.stuckReset * 2)) {
    resetToRoad(g, v);
    v.ai.stk = 0;
    return NO_DRIVE;
  }
  if (stk >= VEHICLE.stuckReverse && Math.floor(stk / VEHICLE.stuckReverse) % 2 === 1) {
    // Back away the way it came, wheels turned toward where it wanted to go.
    return { x: -Math.cos(v.dir) - inp.y * 0.3, y: -Math.sin(v.dir) + inp.x * 0.3, mag: 0.7, brake: false };
  }
  return inp;
}

/** Put a vehicle on the nearest free road node lane of its kinds, stopped, heading along the road. */
export function resetToRoad(g: Game, v: Entity): boolean {
  const net = roadNet(g);
  if (!net) return false;
  const st = statsOf(g, v);
  const n = nearestNode(net, v.x, v.y, st.impl.roads);
  if (n < 0) return false;
  for (const ei of net.adj[n]!) {
    const e = net.edges[ei]!;
    if (!st.impl.roads.includes(e.kind)) continue;
    const p = lanePoint(net, e, n, Math.min(e.len / 2, 3), laneOffset(e));
    if (boxBlocked(g, st, p.x, p.y)) continue;
    const d = edgeDir(e, n);
    v.x = p.x;
    v.y = p.y;
    v.vx = v.vy = 0;
    v.dir = Math.atan2(d.y, d.x);
    v.ai.spd = 0;
    const c = orders(v);
    if (c.m === "traffic") (c.e = e.i), (c.from = n), (c.next = -1), (c.pass = 0), (c.turn = 0), (v.ai.blockT = 0);
    else if (c.m === "pursue" || c.m === "flee") c.replan = 0;
    else if (c.m === "route") {
      const r = roadNet(g)!;
      c.pts = routeTo(r, v, c.tx, c.ty, st.impl.roads);
      c.pi = 0;
    }
    return true;
  }
  return false;
}
