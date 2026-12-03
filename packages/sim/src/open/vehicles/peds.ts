/**
 * Pedestrians (entity kind "ped", ref = spec ped id): ambient life on sidewalks and
 * paths. They walk along the road graph's sidewalks choosing turns by g.rand(), flee
 * from violence within AMBIENT.fleeRadius, dodge vehicles bearing down on them, and
 * are never needed for progress. S3 reads them as witnesses (`pedsNear`).
 *
 * e.ai: amb "ped"; st walk | flee | dodge | wander; e/from/side: the sidewalk being
 * followed; fleeT, fx, fy: what they run from; dodgeT, ddx, ddy: the dodge; stuck.
 */
import { AMBIENT, Flag } from "@gen/spec";
import type { Entity } from "../../entity";
import { setAnim, Team } from "../../entity";
import type { Game } from "../../game";
import { moveBody } from "../../world/collide";
import { MASK } from "../../world/grid";
import { edgeDir, lanePoint, nearestEdge, otherEnd, roadNet, sidewalkOffset, type RoadNet } from "./roads";
import { notify } from "./events";

const PED_KINDS = ["street", "avenue", "path"] as const;

export function spawnPed(g: Game, ref: string, x: number, y: number): Entity | null {
  const def = g.spec.peds?.find((p) => p.id === ref);
  if (!def) return null;
  const e = g.newEntity("ped", ref, x, y, 0.6, 0.5);
  e.team = Team.Neutral;
  e.hp = e.maxHp = AMBIENT.pedHp;
  e.mask = MASK.walker;
  e.scale = def.look.scale ?? 1;
  e.ai = { amb: "ped", st: "wander", e: -1, from: -1, side: 1, fleeT: 0, fx: 0, fy: 0, dodgeT: 0, ddx: 0, ddy: 0, dcd: 0, stuck: 0, wt: 0 };
  joinSidewalk(g, e);
  return e;
}

/** Put a pedestrian on the nearest sidewalk, walking the way that is nearer its facing. */
function joinSidewalk(g: Game, e: Entity): void {
  const net = roadNet(g);
  const ep = net ? nearestEdge(net, e.x, e.y, 10, PED_KINDS) : null;
  if (!net || !ep) {
    e.ai.st = "wander";
    return;
  }
  const ed = ep.edge;
  // Which side of the street is it on? Right of a->b is (-dy, dx).
  const rx = e.x - ep.x;
  const ry = e.y - ep.y;
  const right = -ed.dy * rx + ed.dx * ry >= 0;
  const fwd = g.rand() < 0.5;
  e.ai.e = ed.i;
  e.ai.from = fwd ? ed.a : ed.b;
  // Side relative to the direction of travel.
  e.ai.side = fwd === right ? 1 : -1;
  e.ai.st = "walk";
}

/** Every pedestrian within r tiles of (x, y), alive. */
export function pedsNear(g: Game, x: number, y: number, r: number, out: Entity[] = []): Entity[] {
  out.length = 0;
  const list = g.spatial.query(x - r, y - r, x + r, y + r, g.q3);
  for (const e of list) if (e.kind === "ped" && e.alive && !e.gone && (e.x - x) ** 2 + (e.y - y) ** 2 <= r * r) out.push(e);
  return out;
}

/** Make a pedestrian run from (x, y) for AMBIENT.fleeTime seconds. */
export function panicPed(_g: Game, e: Entity, x: number, y: number): void {
  e.ai.st = "flee";
  e.ai.fleeT = AMBIENT.fleeTime;
  e.ai.fx = x;
  e.ai.fy = y;
}

/** Everyone within AMBIENT.fleeRadius of (x, y) runs. */
export function panicAround(g: Game, x: number, y: number, r = AMBIENT.fleeRadius): void {
  const list = g.spatial.query(x - r, y - r, x + r, y + r, g.q3);
  for (const e of list) if (e.kind === "ped" && e.alive && !e.gone && (e.x - x) ** 2 + (e.y - y) ** 2 <= r * r) panicPed(g, e, x, y);
}

/** Damage a pedestrian (vehicles, shots, explosions); at 0 they fall and are removed. */
export function hurtPed(g: Game, e: Entity, amount: number, source: number, dirX: number, dirY: number, speed = 0): void {
  if (!e.alive || e.gone) return;
  const dmg = Math.max(1, Math.round(amount));
  e.hp -= dmg;
  e.hurtT = 0;
  const killed = e.hp <= 0;
  g.emit({ t: "hit", target: e.id, source, dmg, x: e.x, y: e.y, crit: false, element: "none", killed });
  const k = Math.min(10, 3 + speed * 0.4);
  e.vx = dirX * k;
  e.vy = dirY * k;
  if (killed) {
    e.alive = false;
    setAnim(e, "dead");
    g.emit({ t: "death", id: e.id, kind: "ped", ref: e.ref, x: e.x, y: e.y });
    notify("pedKilled", g, e, source);
    g.remove(e);
  } else panicPed(g, e, e.x - dirX, e.y - dirY);
}

/* --------------------------------------------------------------------- tick */

/** Other systems may move a pedestrian themselves for a tick (L1 life: talking, robbed, fighting back); true when they did. */
const PED_BRAINS: ((g: Game, e: Entity) => boolean)[] = [];
export function registerPedBrain(f: (g: Game, e: Entity) => boolean): void {
  if (!PED_BRAINS.includes(f)) PED_BRAINS.push(f);
}

export function updatePed(g: Game, e: Entity): void {
  const dt = g.dt;
  if (dt <= 0 || !e.alive) return;
  for (const f of PED_BRAINS) if (f(g, e)) return;
  const ai = e.ai;
  if (ai.dcd > 0) ai.dcd -= dt;
  dodgeCheck(g, e);
  let tx = 0;
  let ty = 0;
  let speed: number = AMBIENT.pedSpeed;
  if (ai.st === "dodge") {
    ai.dodgeT -= dt;
    tx = ai.ddx;
    ty = ai.ddy;
    speed = AMBIENT.dodgeSpeed;
    if (ai.dodgeT <= 0) ai.st = ai.fleeT > 0 ? "flee" : "walk";
  } else if (ai.st === "flee") {
    ai.fleeT -= dt;
    tx = e.x - ai.fx;
    ty = e.y - ai.fy;
    speed = AMBIENT.pedRun;
    if (ai.fleeT <= 0) joinSidewalk(g, e);
  } else if (ai.st === "walk") {
    const t = walkTarget(g, e);
    if (t) {
      tx = t.x - e.x;
      ty = t.y - e.y;
    } else ai.st = "wander";
  } else {
    // No sidewalk near: stroll in a slowly changing direction.
    ai.wt -= dt;
    if (ai.wt <= 0) {
      ai.wt = 2 + g.rand() * 3;
      const a = g.rand() * Math.PI * 2;
      ai.wx = Math.cos(a);
      ai.wy = Math.sin(a);
      if (g.rand() < 0.3) (ai.wx = 0), (ai.wy = 0);
    }
    tx = ai.wx ?? 0;
    ty = ai.wy ?? 0;
  }
  const len = Math.sqrt(tx * tx + ty * ty);
  // Knockback from a hit decays first.
  const kb = Math.sqrt(e.vx * e.vx + e.vy * e.vy);
  if (kb > speed + 0.5 && ai.st !== "dodge") {
    e.vx *= Math.max(0, 1 - 8 * dt);
    e.vy *= Math.max(0, 1 - 8 * dt);
  } else if (len > 1e-6) {
    e.vx = (tx / len) * speed;
    e.vy = (ty / len) * speed;
  } else e.vx = e.vy = 0;
  const bx = e.x;
  const by = e.y;
  e.hits = moveBody(g.grid, null, e, e.vx * dt, e.vy * dt);
  const moved = Math.abs(e.x - bx) + Math.abs(e.y - by);
  if (len > 1e-6 && moved < speed * dt * 0.2) {
    ai.stuck += dt;
    if (ai.stuck > 1) {
      ai.stuck = 0;
      if (ai.st === "walk") turnAround(g, e);
      else ai.wt = 0;
    }
  } else ai.stuck = 0;
  if (Math.abs(e.vx) > 0.1 || Math.abs(e.vy) > 0.1) {
    e.dir = Math.atan2(e.vy, e.vx);
    e.facing = e.vx < 0 ? -1 : 1;
    setAnim(e, ai.st === "walk" || ai.st === "wander" ? "move" : "dash");
  } else setAnim(e, "idle");
}

/** Walk back the other way on the same side of the street. */
function turnAround(g: Game, e: Entity): void {
  const ed = roadNet(g)?.edges[e.ai.e];
  if (!ed) return;
  e.ai.from = otherEnd(ed, e.ai.from);
  e.ai.side = -e.ai.side;
}

/** The point a walking pedestrian heads for: a little along its sidewalk, rounding corners at nodes. */
function walkTarget(g: Game, e: Entity): { x: number; y: number } | null {
  const net = roadNet(g);
  if (!net) return null;
  let ed = net.edges[e.ai.e];
  if (!ed) return null;
  if (e.ai.from !== ed.a && e.ai.from !== ed.b) e.ai.from = ed.a;
  const side = e.ai.side * sidewalkOffset(ed);
  const d = edgeDir(ed, e.ai.from);
  const f = net.nodes[e.ai.from]!;
  const t = (e.x - f.x) * d.x + (e.y - f.y) * d.y;
  if (t >= ed.len - Math.abs(side) + 0.2) {
    const next = pickNext(g, net, ed, otherEnd(ed, e.ai.from));
    e.ai.from = otherEnd(ed, e.ai.from);
    e.ai.e = next;
    ed = net.edges[next]!;
    return lanePoint(net, ed, e.ai.from, Math.abs(e.ai.side * sidewalkOffset(ed)) + 1, e.ai.side * sidewalkOffset(ed));
  }
  return lanePoint(net, ed, e.ai.from, Math.max(0, t) + 2, side);
}

function pickNext(g: Game, net: RoadNet, ed: { i: number }, node: number): number {
  const opts = net.adj[node]!.filter((i) => i !== ed.i && (PED_KINDS as readonly string[]).includes(net.edges[i]!.kind));
  if (!opts.length) return ed.i;
  return opts[Math.floor(g.rand() * opts.length) % opts.length]!;
}

/** Step aside when a vehicle will reach them within AMBIENT.dodgeWarn seconds. */
function dodgeCheck(g: Game, e: Entity): void {
  if (e.ai.dcd > 0 || e.ai.st === "dodge") return;
  // Every other tick per pedestrian: the warning (AMBIENT.dodgeWarn) is many ticks long.
  if (((g.d.state.tick + e.id) & 1) !== 0) return;
  const R = 8;
  const near = g.spatial.query(e.x - R, e.y - R, e.x + R, e.y + R, g.q3);
  for (const v of near) {
    if (v.kind !== "vehicle" || !v.alive || v.gone) continue;
    const ux = v.vx - e.vx;
    const uy = v.vy - e.vy;
    const u2 = ux * ux + uy * uy;
    if (u2 < 9) continue;
    const rx = e.x - v.x;
    const ry = e.y - v.y;
    const tc = (rx * ux + ry * uy) / u2;
    if (tc <= 0 || tc > AMBIENT.dodgeWarn) continue;
    const mx = rx - ux * tc;
    const my = ry - uy * tc;
    const miss = Math.sqrt(mx * mx + my * my);
    if (miss > v.w / 2 + 0.7) continue;
    // Away from the vehicle's line, to whichever side they are already on.
    const ul = Math.sqrt(u2);
    let px = -uy / ul;
    let py = ux / ul;
    if (px * mx + py * my < 0) (px = -px), (py = -py);
    e.ai.st = "dodge";
    e.ai.dodgeT = AMBIENT.dodgeTime;
    e.ai.ddx = px;
    e.ai.ddy = py;
    e.ai.dcd = 1;
    e.ai.fleeT = Math.max(e.ai.fleeT, 2);
    e.ai.fx = v.x;
    e.ai.fy = v.y;
    if (v.flags & Flag.Driving) g.emit({ t: "move_fx", fx: "dash", id: e.id, x: e.x, y: e.y });
    return;
  }
}
