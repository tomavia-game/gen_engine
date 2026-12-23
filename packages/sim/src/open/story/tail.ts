import { Flag, MISSION, STORY, TOP, type Objective, type QuestStage } from "@gen/spec";
import { setFlag, type Entity } from "../../entity";
import type { Game } from "../../game";
import { steer } from "../../ai/helpers";
import { knowledge } from "../../guide";
import { npcName } from "../../guide/names";
import { capitalize } from "../../guide/words";
import { MASK } from "../../world/grid";
import { moveBody } from "../../world/collide";
import { ensureLive, openArea, pin, unpin } from "../core";
import { questDef, stageOf } from "../missions/data";
import { missionDeps, vehicleSpeed } from "../missions/deps";
import { destination, tagged } from "../missions/places";
import { roadPath } from "../missions/roads";
import { failStage } from "../missions/stages";
import { story, type TailData } from "./data";
import { isSneaking } from "./stealth";

const PIN = "story";

export function tailNpc(g: Game, ref: string, bring: boolean): Entity | undefined {
  for (const e of g.d.state.entities as Entity[]) if (e.kind === "npc" && e.ref === ref && !e.gone) return e;
  if (!bring) return undefined;
  const sp = g.area.spawns.find((s) => s.kind === "npc" && s.ref === ref);
  return sp ? ensureLive(g, sp.uid, PIN) ?? undefined : undefined;
}

export function tailVehicleRef(st: QuestStage | undefined): string {
  return st?.begin?.find((a) => a.do === "spawn_vehicle" && a.ref)?.ref ?? "";
}

export function activeTail(g: Game): { quest: string; st: QuestStage; o: Objective; rec: TailData | null } | null {
  for (const q of g.d.quests) {
    if (q.state !== "active") continue;
    const st = questDef(g, q.id)?.stages[q.stage];
    if (st?.objective.type !== "tail") continue;
    const rec = story(g).tail;
    return { quest: q.id, st, o: st.objective, rec: rec && rec.quest === q.id && rec.stage === q.stage ? rec : null };
  }
  return null;
}

export function tailTarget(g: Game, rec: TailData | null, o: Objective): Entity | undefined {
  if (rec?.veh) {
    const v = g.get(rec.veh);
    if (v && v.alive) return v;
  }
  const e = tailNpc(g, o.ref, false);
  return e && !(e.flags & Flag.Hidden) ? e : undefined;
}

export function tailBand(g: Game, rec: TailData | null): { near: number; far: number; start: number } {
  const drive = !!rec?.veh;
  const near = (drive ? STORY.tail.nearDrive : STORY.tail.near) * (!drive && isSneaking(g) ? STORY.sneakSight : 1);
  return { near, far: drive ? STORY.tail.farDrive : STORY.tail.far, start: drive ? STORY.tailStartDrive : STORY.tailStart };
}

function beginTail(g: Game, quest: string, stage: number, st: QuestStage, old: TailData | null): TailData | null {
  const o = st.objective;
  const npc = tailNpc(g, o.ref, true);
  if (!npc) return null;
  pin(npc, PIN);
  if (old) {
    npc.x = old.sx;
    npc.y = old.sy;
  }
  npc.vx = npc.vy = 0;
  npc.mask = MASK.walker;
  setFlag(npc, Flag.Hidden, false);
  const rec: TailData = {
    quest, stage, lastT: 0, go: 0, done: 0, notice: 0, lostT: 0, sx: old?.sx ?? npc.x, sy: old?.sy ?? npc.y, veh: 0, path: [], pi: 0, band: 0, dist: 0,
  };
  const vref = tailVehicleRef(st);
  if (vref) {
    const v = tagged(g, quest).find((e) => e.kind === "vehicle" && e.ref === vref && e.ai.owStage === stage && e.alive);
    if (v) {
      rec.veh = v.id;
      v.ai.drv = "ai";
      setFlag(npc, Flag.Hidden, true);
      npc.x = v.x;
      npc.y = v.y;
    }
  }
  if (!rec.veh) {
    const dest = destination(g, o);
    const a = openArea(g);
    rec.path = dest && a && dest.area === g.area.id ? roadPath(a, { x: npc.x, y: npc.y }, dest).slice(1).map((p) => ({ x: p.x, y: p.y })) : [];
  }
  story(g).tail = rec;
  return rec;
}

function pullOut(v: Entity): void {
  const pts = (v.ai.c as { pts?: { x: number; y: number }[] } | undefined)?.pts ?? [];
  const lead = pts.find((p) => Math.hypot(p.x - v.x, p.y - v.y) > 2);
  if (lead && Math.hypot(v.vx, v.vy) < 0.1) v.dir = Math.atan2(lead.y - v.y, lead.x - v.x);
}

function offRoad(v: Entity): boolean {
  const c = v.ai.c as { m?: string; pts?: unknown[]; pi?: number } | undefined;
  const n = c?.m === "route" ? (c.pts?.length ?? 0) : 0;
  return n >= 2 && (c!.pi ?? 0) >= n - 1;
}

function driveShare(g: Game, ref: string): number {
  const own = vehicleSpeed(g.spec, ref);
  if (own <= 0) return 1;
  const cur = missionDeps().vehicle(g);
  let best = cur ? vehicleSpeed(g.spec, cur.ref) : 0;
  if (!best) for (const v of g.spec.vehicles ?? []) if (v.traffic >= 2 && v.kind !== "boat") best = Math.max(best, vehicleSpeed(g.spec, v.id));
  if (best <= 0) return 1;
  return Math.max(0.15, Math.min(1, (STORY.tailDrive * best) / own));
}

const nameOf = (g: Game, ref: string) => npcName(knowledge(g), ref);

function followSpeed(g: Game, hx: number, hy: number): number {
  const pv = missionDeps().vehicle(g);
  const e = (pv ? g.get(pv.id) : undefined) ?? g.player;
  return e.vx * hx + e.vy * hy;
}

export function tickTail(g: Game): void {
  const t = activeTail(g);
  const d = story(g);
  if (!t) {
    if (d.tail) endTail(g);
    return;
  }
  const q = g.d.quests.find((x) => x.id === t.quest)!;
  const s = stageOf(g, t.quest);
  if (!s || s.pending || g.d.state.mode !== "playing") return;
  let rec = t.rec;
  if (!rec || s.t < rec.lastT) rec = beginTail(g, t.quest, q.stage, t.st, rec);
  if (!rec) return;
  rec.lastT = s.t;
  if (rec.done) return;
  const o = t.o;
  const npc = walker(g, rec, o.ref);
  const v = rec.veh ? g.get(rec.veh) : undefined;
  const target = v && v.alive ? v : npc;
  if (!target || !target.alive) return;
  const p = g.player;
  const dist = Math.hypot(target.x - p.x, target.y - p.y);
  const band = tailBand(g, rec);
  const dest = destination(g, o);
  const deps = missionDeps();
  const start = !rec.go && dist <= band.start;
  if (start) rec.go = 1;
  if (v && v.alive) {
    if (!rec.go) deps.hold(g, v);
    else if (dest && dest.area === g.area.id) {
      deps.driveTo(g, v, dest.x, dest.y, driveShare(g, v.ref));
      if (start) pullOut(v);
    }
    if (npc) {
      npc.x = v.x;
      npc.y = v.y;
      npc.vx = npc.vy = 0;
    }
  } else if (npc && rec.go) walk(g, npc, rec);
  else if (npc) npc.vx = npc.vy = 0;
  const r = v ? MISSION.arriveRadius * 2 : MISSION.arriveRadius + 1;
  if (dest && dest.area === g.area.id && (Math.hypot(target.x - dest.x, target.y - dest.y) <= r || (v && rec.go && offRoad(v)))) {
    rec.done = 1;
    rec.band = 0;
    if (v) deps.hold(g, v);
    if (npc) {
      setFlag(npc, Flag.Hidden, false);
      npc.vx = npc.vy = 0;
    }
    g.d.guideDirty = true;
    return;
  }
  const sp = v ? Math.hypot(v.vx, v.vy) : 0;
  const hx = v ? (sp > 0.5 ? v.vx / sp : Math.cos(v.dir)) : 0;
  const hy = v ? (sp > 0.5 ? v.vy / sp : Math.sin(v.dir)) : 0;
  const ahead = !!v && v.alive && hx * (p.x - v.x) + hy * (p.y - v.y) > 0;
  const following = !v || followSpeed(g, hx, hy) > STORY.tailFollow;
  if (rec.go && dist < band.near && !ahead && following) rec.notice = Math.min(1, rec.notice + g.dt / STORY.noticeFill);
  else rec.notice = Math.max(0, rec.notice - g.dt / STORY.noticeDrain);
  if (rec.go && dist > band.far) rec.lostT += g.dt;
  else rec.lostT = 0;
  const was = rec.band;
  rec.band = dist < band.near ? -1 : dist > band.far * 0.85 ? 1 : 0;
  rec.dist = dist;
  if (rec.band !== was) g.d.guideDirty = true;
  const name = nameOf(g, o.ref);
  if (rec.notice >= 1) failStage(g, t.quest, `${capitalize(name)} spotted you.`);
  else if (rec.lostT >= STORY.tail.lostSeconds) failStage(g, t.quest, `You lost ${name}.`);
}

function walker(g: Game, rec: TailData, ref: string): Entity | undefined {
  if (rec.veh) return tailNpc(g, ref, false);
  const npc = tailNpc(g, ref, !!g.area.open);
  if (!npc) return undefined;
  if (rec.lx !== undefined && rec.ly !== undefined && Math.hypot(npc.x - rec.lx, npc.y - rec.ly) > 2) {
    npc.x = rec.lx;
    npc.y = rec.ly;
    npc.vx = npc.vy = 0;
    npc.mask = MASK.walker;
    setFlag(npc, Flag.Hidden, false);
  }
  pin(npc, PIN);
  const moved = rec.lx !== undefined && rec.ly !== undefined ? Math.hypot(npc.x - rec.lx, npc.y - rec.ly) : Infinity;
  rec.stall = rec.go && moved < walkSpeed(g) * g.dt * 0.3 ? (rec.stall ?? 0) + g.dt : 0;
  rec.lx = npc.x;
  rec.ly = npc.y;
  return npc;
}

const walkSpeed = (g: Game) => (g.moveSpeed || TOP.moveSpeed[2]!) * STORY.tailWalk;

const STALL = 0.4;
const DODGE = 0.8;

const BOXED = 4;
const BOX_R = 1.5;
const SLIP = 5;

function unbox(g: Game, npc: Entity, rec: TailData): void {
  if (rec.bx === undefined || rec.by === undefined || Math.hypot(npc.x - rec.bx, npc.y - rec.by) > BOX_R) {
    rec.bx = npc.x;
    rec.by = npc.y;
    rec.bt = 0;
    return;
  }
  rec.bt = (rec.bt ?? 0) + g.dt;
  if (rec.bt < BOXED) return;
  rec.bt = 0;
  let ax = npc.x;
  let ay = npc.y;
  let walked = 0;
  for (let i = rec.pi; i < rec.path.length && walked < SLIP; i++) {
    const pt = rec.path[i]!;
    const len = Math.hypot(pt.x - ax, pt.y - ay);
    for (let t = 0.5; t <= len && walked + t <= SLIP; t += 0.5) {
      const x = ax + ((pt.x - ax) * t) / len;
      const y = ay + ((pt.y - ay) * t) / len;
      if (Math.hypot(x - npc.x, y - npc.y) < BOX_R || g.grid.blocked(Math.floor(x), Math.floor(y), npc.mask) || coveredBy(g, npc, { x, y })) continue;
      npc.x = x;
      npc.y = y;
      npc.vx = npc.vy = 0;
      rec.pi = i;
      rec.lx = rec.bx = x;
      rec.ly = rec.by = y;
      return;
    }
    walked += len;
    ax = pt.x;
    ay = pt.y;
  }
}

function walk(g: Game, npc: Entity, rec: TailData): void {
  unbox(g, npc, rec);
  while (rec.pi < rec.path.length) {
    const pt = rec.path[rec.pi]!;
    if (rec.pi === rec.path.length - 1) break;
    const d = Math.hypot(pt.x - npc.x, pt.y - npc.y);
    const cover = d > 1.2 ? coveredBy(g, npc, pt) : 0;
    if (d > 1.2 && !(cover && d < cover + 1.5)) break;
    rec.pi++;
  }
  const pt = rec.path[Math.min(rec.pi, rec.path.length - 1)];
  if (!pt) {
    npc.vx = npc.vy = 0;
    return;
  }
  const speed = walkSpeed(g);
  const round = roundVehicle(g, npc, pt.x, pt.y);
  steer(npc, g, round?.x ?? pt.x, round?.y ?? pt.y, speed);
  if (!rec.dodge && (rec.stall ?? 0) > STALL) {
    rec.dodge = DODGE;
    rec.side = rec.side === 1 ? -1 : 1;
    rec.stall = 0;
  }
  if (rec.dodge) {
    rec.dodge = Math.max(0, rec.dodge - g.dt);
    const k = Math.hypot(npc.vx, npc.vy) || 1;
    const fx = npc.vx / k;
    const fy = npc.vy / k;
    const side = rec.side ?? 1;
    const sx = -fy * side + fx * 0.3;
    const sy = fx * side + fy * 0.3;
    const m = Math.hypot(sx, sy) || 1;
    npc.vx = (sx / m) * speed;
    npc.vy = (sy / m) * speed;
  }
  moveBody(g.grid, null, npc, npc.vx * g.dt, npc.vy * g.dt);
  if (Math.abs(npc.vx) > 0.1) npc.facing = npc.vx > 0 ? 1 : -1;
  if (npc.vx || npc.vy) npc.dir = Math.atan2(npc.vy, npc.vx);
}

const ROUND_LOOK = 3;

function vehiclesNear(g: Game, x: number, y: number, r: number): Entity[] {
  return g.spatial.query(x - r, y - r, x + r, y + r, g.q3).filter((o) => o.kind === "vehicle" && o.alive && !o.gone);
}

function coveredBy(g: Game, npc: Entity, pt: { x: number; y: number }): number {
  const nr = Math.max(npc.w, npc.h) / 2;
  for (const o of vehiclesNear(g, pt.x, pt.y, 3)) {
    const or = Math.max(o.w, o.h) / 2 + nr;
    if (Math.hypot(o.x - pt.x, o.y - pt.y) < or) return or;
  }
  return 0;
}

function roundVehicle(g: Game, npc: Entity, tx: number, ty: number): { x: number; y: number } | null {
  const dx = tx - npc.x;
  const dy = ty - npc.y;
  const d = Math.hypot(dx, dy);
  if (d < 0.05) return null;
  const ux = dx / d;
  const uy = dy / d;
  const nr = Math.max(npc.w, npc.h) / 2;
  const look = Math.min(d + 1, ROUND_LOOK);
  let best: { o: Entity; side: number; r: number; along: number } | null = null;
  for (const o of vehiclesNear(g, npc.x, npc.y, look + 2)) {
    const rx = o.x - npc.x;
    const ry = o.y - npc.y;
    const r = Math.max(o.w, o.h) / 2;
    const along = rx * ux + ry * uy;
    if (along <= 0 || along > look + r) continue;
    const side = -rx * uy + ry * ux;
    if (Math.abs(side) >= r + nr + 0.1) continue;
    if (!best || along < best.along || (along === best.along && o.id < best.o.id)) best = { o, side, r, along };
  }
  if (!best) return null;
  const clear = best.r + nr + 0.45;
  const first = best.side >= 0 ? -1 : 1;
  for (const s of [first, -first]) {
    const x = best.o.x - uy * s * clear + ux * 0.2;
    const y = best.o.y + ux * s * clear + uy * 0.2;
    if (!g.grid.blocked(Math.floor(x), Math.floor(y), npc.mask)) return { x, y };
  }
  return null;
}

export function endTail(g: Game): void {
  const d = story(g);
  const rec = d.tail;
  d.tail = null;
  if (!rec) return;
  const ref = questDef(g, rec.quest)?.stages[rec.stage]?.objective.ref ?? "";
  const npc = ref ? tailNpc(g, ref, false) : undefined;
  if (npc) {
    unpin(npc);
    setFlag(npc, Flag.Hidden, false);
    npc.vx = npc.vy = 0;
    const v = rec.veh ? g.get(rec.veh) : undefined;
    if (v) {
      npc.x = v.x + 1.5;
      npc.y = v.y;
    }
  }
}

export function tailProgress(g: Game, quest: string): number {
  const rec = story(g).tail;
  const q = g.d.quests.find((x) => x.id === quest);
  return rec && q && rec.quest === quest && rec.stage === q.stage && rec.done ? 1 : 0;
}

export function tailView(g: Game): { tail: number; target?: number; dist: number; near: number; far: number; lost: number; notice: number } | null {
  const t = activeTail(g);
  if (!t) return null;
  const rec = t.rec;
  const band = tailBand(g, rec);
  const e = tailTarget(g, rec, t.o);
  const out = {
    tail: rec?.band ?? 0, dist: Math.round((rec?.dist ?? 0) * 10) / 10, near: band.near, far: band.far,
    lost: rec ? Math.min(1, Math.round((rec.lostT / STORY.tail.lostSeconds) * 100) / 100) : 0, notice: Math.round((rec?.notice ?? 0) * 100) / 100,
  };
  return e ? { ...out, target: e.id } : out;
}

export function tailFailTexts(g: Game, o: Objective): string[] {
  const name = nameOf(g, o.ref);
  return [`Do not let ${name} see you`, `Do not lose ${name}`];
}
