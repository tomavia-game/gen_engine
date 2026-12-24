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
      turn?: number; tph?: number; tpt?: number;
    }
  | { m: "pursue"; tgt: number; ram: boolean; pts: Pt[]; pi: number; replan: number; rs: "chase" | "tell" | "ram" | "cool"; rt: number }
  | { m: "route"; tx: number; ty: number; share: number; pts: Pt[]; pi: number; done: boolean }
  | { m: "flee"; from: number; pts: Pt[]; pi: number; replan: number };

export const orders = (v: Entity): Orders => v.ai.c as Orders;

const CRAWL = 0.2;

export function park(v: Entity): void {
  v.ai.c = { m: "park" };
}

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

const FAR_ROAD = 96;

const LAND: readonly EdgeKind[] = ["street", "avenue", "path"];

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

export function driveTo(g: Game, v: Entity, x: number, y: number, share = 1): void {
  const net = roadNet(g);
  const st = statsOf(g, v);
  const pts = net ? routeTo(net, v, x, y, st.impl.roads) : [{ x, y }];
  v.ai.c = { m: "route", tx: x, ty: y, share: clamp(share, CRAWL, 1), pts, pi: 0, done: false };
}

export function flee(v: Entity, from: number): void {
  v.ai.c = { m: "flee", from, pts: [], pi: 0, replan: 0 };
}

export function arrived(v: Entity): boolean {
  const c = orders(v);
  return c.m === "route" ? c.done : false;
}

export function updateAiVehicle(g: Game, v: Entity): void {
  const st = statsOf(g, v);
  let inp: DriveInput = NO_DRIVE;
  let topMul = 1;
  if (v.armedT > 0) v.armedT -= g.dt;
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

interface Follow {
  pi: number;
}

function followInput(g: Game, v: Entity, pts: Pt[], f: Follow, share: number, stop: boolean): DriveInput {
  const st = statsOf(g, v);
  const spd = Math.abs(forwardSpeed(v));
  const reach = Math.max(2.2, spd * 0.3);
  while (f.pi < pts.length) {
    const p = pts[f.pi]!;
    const d = Math.sqrt((p.x - v.x) ** 2 + (p.y - v.y) ** 2);
    const last = f.pi === pts.length - 1;
    const n = pts[f.pi + 1];
    const sharp = !!n && f.pi > 0 && Math.abs(angDiff(Math.atan2(n.y - p.y, n.x - p.x), Math.atan2(p.y - pts[f.pi - 1]!.y, p.x - pts[f.pi - 1]!.x))) > 0.6;
    if (d < (last ? 1.5 : sharp ? 2.2 : reach)) {
      f.pi++;
      continue;
    }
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

const GIVE_WAY_GAP = 1;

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
  if ((v.ai.gwP ?? 0) > 0) {
    v.ai.gwP -= g.dt;
    const hx = Math.cos(v.ai.gwH as number);
    const hy = Math.sin(v.ai.gwH as number);
    if ((o.x - v.x) * hx + (o.y - v.y) * hy > 0) return passInput(v, o, hx, hy, v.ai.gwS as number, or + half + 0.6, inp);
    v.ai.gwP = 0;
  }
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

const PASS_SECONDS = 4;

function passInput(v: Entity, o: Entity, hx: number, hy: number, s: number, clear: number, inp: DriveInput): DriveInput {
  const out = (-(v.x - o.x) * hy + (v.y - o.y) * hx) * s;
  const ahead = out > clear - 0.3 ? 1.5 : 0;
  const x = o.x - hy * s * clear + hx * ahead;
  const y = o.y + hx * s * clear + hy * ahead;
  return { x: x - v.x, y: y - v.y, mag: Math.min(inp.mag, Math.max(CRAWL, 0.35)), brake: false };
}

const OFF_LEG = 1.5;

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
  if (c.next < 0 || !net.edges[c.next]) c.next = chooseNext(g, net, e, to, kinds);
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
  const nx = net.edges[c.next]!;
  const d1 = edgeDir(cur, c.from);
  const d2 = edgeDir(nx, otherEnd(cur, c.from));
  const turn = d1.x * d2.x + d1.y * d2.y;
  if (turn < 0.7 && cur.len - t < 9) mag *= 0.55;
  let ob = obstacleAhead(g, v, AMBIENT.ray);
  if (ob && !ob.id) {
    const ang = Math.atan2(aim.y - v.y, aim.x - v.x);
    if (Math.abs(angDiff(ang, v.dir)) > 0.15) ob = obstacleAhead(g, v, AMBIENT.ray, false, ang);
  }
  let stop = false;
  if (ob && c.pass > 0 && ob.still && !ob.walker) {
    mag = Math.min(mag, VEHICLE.trafficSpeed * 0.35);
  } else if (ob) {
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
      if (v.ai.blockT >= AMBIENT.passAfter && ob.still && !ob.walker && c.pass <= 0 && laneClear(g, v, cur, c.from, t)) c.pass = 4;
      else if (v.ai.blockT >= AMBIENT.giveUp) {
        if (v.ai.amb === "traffic" && !onScreen(g, v.x, v.y)) v.ai.gaveUp = true;
        else startTurn(net, v, c);
        v.ai.blockT = 0;
      }
    }
  } else {
    v.ai.blockT = 0;
    if (v.ai.gaveUp) v.ai.gaveUp = false;
  }
  if ((v.ai.hornT ?? 0) > 0) v.ai.hornT -= g.dt;
  void st;
  return { x: aim.x - v.x, y: aim.y - v.y, mag, brake: false, stop };
}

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

const TURNED = 0.3;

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
      v.ai.stk = Math.max(v.ai.stk ?? 0, VEHICLE.stuckReset * 2);
    }
    c.turn = 0;
    c.tph = 0;
    c.tpt = 0;
    v.ai.blockT = 0;
    return NO_DRIVE;
  }
  const s = Math.abs(delta) > 2.6 ? -1 : Math.sign(delta) || -1;
  const spd = forwardSpeed(v);
  if (c.tph === 1) {
    const ob = obstacleAhead(g, v, 1.2);
    if ((ob && ob.d < 0.6) || c.tpt > 2.2) (c.tph = -1), (c.tpt = 0);
  } else {
    const ob = obstacleAhead(g, v, 1.2, true);
    const ep = c.tpt > 0.3 ? nearestEdge(net, v.x, v.y, 8) : null;
    const off = !!ep && ep.d > ep.edge.w / 2 + 0.8;
    if ((ob && ob.d < 0.6) || c.tpt > 1.6 || off) (c.tph = 1), (c.tpt = 0);
  }
  if (c.tph === 1) {
    const a = v.dir + s * 1.4;
    return { x: Math.cos(a), y: Math.sin(a), mag: spd < -0.3 ? 0.2 : 0.45, brake: false };
  }
  const a = v.dir - s * (Math.PI - 0.7);
  return { x: Math.cos(a), y: Math.sin(a), mag: 0.5, brake: false };
}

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
  const through = opts.filter((x) => !deadEnd(net, otherEnd(x, node), x.i, kinds));
  if (through.length) opts = through;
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
  still: boolean;
  walker: boolean;
  id: number;
}

export function obstacleAhead(g: Game, v: Entity, len: number, back = false, ang = v.dir): Obstacle | null {
  const st = statsOf(g, v);
  const hx = back ? -Math.cos(ang) : Math.cos(ang);
  const hy = back ? -Math.sin(ang) : Math.sin(ang);
  const half = st.size / 2;
  const reach = half + len;
  let best: Obstacle | null = null;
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
    const d = Math.max(0, along - or - half);
    if (!best || d < best.d) {
      const ov = Math.sqrt(o.vx * o.vx + o.vy * o.vy);
      best = { d, still: ov < 0.3, walker: o.kind !== "vehicle", id: o.id };
    }
  }
  return best;
}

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
    const lead = Math.min(0.6, d / Math.max(4, st.top));
    const ax = dx + tgt.vx * lead;
    const ay = dy + tgt.vy * lead;
    const gap = VEHICLE.pursueGap + st.size / 2;
    let mag = 1;
    if (d < gap * 2) mag = clamp((d - gap) / gap, 0, 1) * 0.9 + Math.min(1, Math.sqrt(tgt.vx * tgt.vx + tgt.vy * tgt.vy) / st.top) * 0.6;
    return { x: ax, y: ay, mag: clamp(mag, 0, 1), brake: false, stop: d < gap * 2 };
  }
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

function fleeInput(g: Game, v: Entity, c: Extract<Orders, { m: "flee" }>): DriveInput {
  const th = g.get(c.from);
  const net = roadNet(g);
  const st = statsOf(g, v);
  c.replan -= g.dt;
  if (net && (c.replan <= 0 || c.pi >= c.pts.length)) {
    const tx = th ? th.x : v.x - Math.cos(v.dir) * 10;
    const ty = th ? th.y : v.y - Math.sin(v.dir) * 10;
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

function unstick(g: Game, v: Entity, inp: DriveInput): DriveInput {
  const want = inp.mag >= CRAWL;
  v.ai.pt = (v.ai.pt ?? 0) + g.dt;
  if (v.ai.pt >= 0.5) {
    let moved = Math.sqrt((v.x - (v.ai.sx ?? v.x)) ** 2 + (v.y - (v.ai.sy ?? v.y)) ** 2);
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
    return { x: -Math.cos(v.dir) - inp.y * 0.3, y: -Math.sin(v.dir) + inp.x * 0.3, mag: 0.7, brake: false };
  }
  return inp;
}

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
