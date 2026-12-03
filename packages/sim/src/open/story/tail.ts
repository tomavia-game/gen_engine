/**
 * The `tail` objective: follow NPC `ref` to landmark `to` without being noticed and
 * without losing them.
 *
 * - The target is the NPC's world spawn, brought live and pinned for the stage (as an
 *   escort is). When the stage's begin actions spawn a vehicle (`spawn_vehicle`), the
 *   target drives it: the NPC rides hidden inside and the vehicle follows the roads to
 *   the destination through the vehicle system's route driving (as a fleeing chase
 *   target does), at STORY.tailDrive of the player's vehicle's top speed (on foot, of
 *   the fastest common car). On foot the target walks the road route at STORY.tailWalk
 *   of the player's walking speed, steering round what is in the way.
 * - The target waits where it stands until the player comes within STORY.tailStart
 *   (tailStartDrive when it drives), so a tail starts in sight, wherever the stage was
 *   taken and on every retry.
 * - Closer than STORY.tail.near (nearDrive when it drives, and then only from behind
 *   its car, not when meeting it head on; sneaking shrinks the walking distance by
 *   STORY.sneakSight) fills the target's notice over STORY.noticeFill; full fails the
 *   stage as spotted. Further than `far` (farDrive) for STORY.tail.lostSeconds fails it
 *   as lost. The target arriving completes the stage.
 * - A retry puts the NPC back where the stage found it (the mission system already puts
 *   the player back and spawns the begin actions' vehicle again).
 */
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

/** The NPC entity a tail follows, brought live when it is a world spawn of this area. */
export function tailNpc(g: Game, ref: string, bring: boolean): Entity | undefined {
  for (const e of g.d.state.entities as Entity[]) if (e.kind === "npc" && e.ref === ref && !e.gone) return e;
  if (!bring) return undefined;
  const sp = g.area.spawns.find((s) => s.kind === "npc" && s.ref === ref);
  return sp ? ensureLive(g, sp.uid, PIN) ?? undefined : undefined;
}

/** The vehicle a stage's begin actions spawn for the target, "" for a tail on foot. */
export function tailVehicleRef(st: QuestStage | undefined): string {
  return st?.begin?.find((a) => a.do === "spawn_vehicle" && a.ref)?.ref ?? "";
}

/** The current tail stage, if one is active: its quest, stage definition and record. */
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

/** The live entity the player follows: the target's vehicle while it drives, else the NPC. */
export function tailTarget(g: Game, rec: TailData | null, o: Objective): Entity | undefined {
  if (rec?.veh) {
    const v = g.get(rec.veh);
    if (v && v.alive) return v;
  }
  const e = tailNpc(g, o.ref, false);
  return e && !(e.flags & Flag.Hidden) ? e : undefined;
}

/** Distances for this tail: near and far, and the start distance (driving or on foot). */
export function tailBand(g: Game, rec: TailData | null): { near: number; far: number; start: number } {
  const drive = !!rec?.veh;
  const near = (drive ? STORY.tail.nearDrive : STORY.tail.near) * (!drive && isSneaking(g) ? STORY.sneakSight : 1);
  return { near, far: drive ? STORY.tail.farDrive : STORY.tail.far, start: drive ? STORY.tailStartDrive : STORY.tailStart };
}

/** Start (or restart, on a retry) the record of a tail stage. */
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
    // The begin actions spawned it (tagged with the quest): the target gets in and drives it.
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

/**
 * The car stood where the stage spawned it, facing any way: point it along the route it was just
 * ordered, as a driver pulls out. Set off backwards, it swings its nose into the first corner's wall.
 */
function pullOut(v: Entity): void {
  const pts = (v.ai.c as { pts?: { x: number; y: number }[] } | undefined)?.pts ?? [];
  const lead = pts.find((p) => Math.hypot(p.x - v.x, p.y - v.y) > 2);
  if (lead && Math.hypot(v.vx, v.vy) < 0.1) v.dir = Math.atan2(lead.y - v.y, lead.x - v.x);
}

/** The car is on the last leg of its route order: past the road point nearest the place, on the way across. */
function offRoad(v: Entity): boolean {
  const c = v.ai.c as { m?: string; pts?: unknown[]; pi?: number } | undefined;
  const n = c?.m === "route" ? (c.pts?.length ?? 0) : 0;
  return n >= 2 && (c!.pi ?? 0) >= n - 1;
}

/** Share of its top speed the target's vehicle drives at. */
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

/** Per playing tick, after the mission system: move the target, measure the gap, fail or finish. */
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
  // A retried stage restarts its clock: the tail starts over from where the stage found the target.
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
  // Arrived: the target is at the destination, or its car has left the road where the road comes nearest
  // it (the place itself can lie off the road, beyond what a car reaches).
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
  // Too close fills their notice; too far for too long loses them. A driving target notices a car on its
  // tail (in its mirrors), not one it meets coming the other way: its route can lead back past the player.
  // "Ahead" is the way the car moves: backing out of a dead end, its mirrors face the way it reverses.
  const sp = v ? Math.hypot(v.vx, v.vy) : 0;
  const hx = v ? (sp > 0.5 ? v.vx / sp : Math.cos(v.dir)) : 0;
  const hy = v ? (sp > 0.5 ? v.vy / sp : Math.sin(v.dir)) : 0;
  const ahead = !!v && v.alive && hx * (p.x - v.x) + hy * (p.y - v.y) > 0;
  if (rec.go && dist < band.near && !ahead) rec.notice = Math.min(1, rec.notice + g.dt / STORY.noticeFill);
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

/**
 * The walking target, where the tail left it. Leaving the open area (an interior and back)
 * drops its live entities, and the NPC comes back from its world spawn at its home: put it
 * back where it was walking, pinned, so the tail goes on rather than lost at once.
 */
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

/** Seconds without headway before the target steps aside, and how long a sidestep lasts. */
const STALL = 0.4;
const DODGE = 0.8;

/** Walk the road route toward the destination. */
function walk(g: Game, npc: Entity, rec: TailData): void {
  while (rec.pi < rec.path.length) {
    const pt = rec.path[rec.pi]!;
    if (Math.hypot(pt.x - npc.x, pt.y - npc.y) > 1.2 || rec.pi === rec.path.length - 1) break;
    rec.pi++;
  }
  const pt = rec.path[Math.min(rec.pi, rec.path.length - 1)];
  if (!pt) {
    npc.vx = npc.vy = 0;
    return;
  }
  const speed = walkSpeed(g);
  steer(npc, g, pt.x, pt.y, speed);
  // Something the grid does not hold (a parked car) blocks the way: step aside, to one side and then the
  // other on the next stall, as a person walks round a car rather than into it.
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

/** The stage is over (passed, abandoned): the NPC stays where it is, unpinned and visible. */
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

/** Progress of a tail objective: 1 once the target arrived. */
export function tailProgress(g: Game, quest: string): number {
  const rec = story(g).tail;
  const q = g.d.quests.find((x) => x.id === quest);
  return rec && q && rec.quest === quest && rec.stage === q.stage && rec.done ? 1 : 0;
}

/** The tail's part of the stealth view. */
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

/** The fail lines a tail stage adds to the mission panel. */
export function tailFailTexts(g: Game, o: Objective): string[] {
  const name = nameOf(g, o.ref);
  return [`Do not let ${name} see you`, `Do not lose ${name}`];
}
