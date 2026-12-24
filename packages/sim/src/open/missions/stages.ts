/**
 * The life of a mission stage: begin (its begin actions, its counters, its timer),
 * failure (mode "failed" with the reason), retry (back to where the stage began, begin
 * actions again, timer restarted), abandon (the mission is available again) and the
 * mission's completion (money, reputation, the `mission` event and a save point).
 *
 * A mission never softlocks: every failure offers Retry, and Abandon puts the mission
 * back on the map.
 */
import { ECONOMY, Flag, TOP, missionTimer, type Action, type Objective, type QuestStage } from "@gen/spec";
import type { QuestData } from "../../data";
import type { Entity } from "../../entity";
import type { Game } from "../../game";
import { stageInstruction } from "../../guide";
import { ACTION_IMPLS, runActions } from "../../logic";
import { giveItem } from "../../logic/items";
import { OBJECTIVE_IMPLS } from "../../logic/quests";
import { requestTransition } from "../../modes";
import { core, emitSave, openArea, pin, unpin, worldPoint } from "../core";
import { openInject } from "../systems";
import { missions, questDef, stageDef, stageOf, type StageData } from "./data";
import { missionDeps, tierOf, vehicleSpeed } from "./deps";
import { beginEscort, endEscort } from "./escort";
import { dropStoredSpawns, removeSpawned } from "./connect";
import { flee, orders } from "../vehicles";
import { checkFails, deathFails, missionVehicle } from "./fails";
import { initCounters, respawnedSince, tickObjective } from "./objectives";
import { beginOf, destroyObjects, destination, landmarkPoint, tagged } from "./places";
import { parkAt } from "./park";
import { beginRace } from "./race";
import { markSince } from "./acts";
import { markWatched } from "./alarm";
import { foesPosted, postAhead, runStageBegin } from "./post";
import { roadDistance } from "./roads";
import { ARRESTED, noteStars, restoreStars } from "./escape";

const PIN = "missions";

/** The area a stage's begin actions spawn into: the one holding the landmarks they name, "" when any will do. */
function beginArea(g: Game, begin: readonly Action[] | undefined): string {
  for (const a of begin ?? []) {
    if (!a.at) continue;
    const pt = landmarkPoint(g, a.at);
    if (pt) return pt.area;
  }
  return "";
}

/** A new stage record for a quest's current stage. */
export function beginRecord(g: Game, q: QuestData, retry = false): StageData | undefined {
  const st = stageDef(g, q.id, q.stage);
  if (!st) return undefined;
  const m = missions(g);
  const old = m.stages[q.id];
  const v = missionDeps().vehicle(g);
  const s: StageData = {
    quest: q.id, stage: q.stage,
    start: retry && old ? old.start : { area: g.area.id, x: g.player.x, y: g.player.y, vehicle: v?.ref ?? "" },
    t: 0, limit: -1, respawns: core(g).respawns, pending: true, spawnArea: "", live: 0, c: {}, inv: {}, gates: [],
    escort: retry && old ? old.escort : null, outT: 0,
  };
  if (old?.ahead) s.ahead = old.ahead.filter((x) => x.stage >= q.stage);
  m.stages[q.id] = s;
  if (questDef(g, q.id)?.mission && !m.active) m.active = q.id;
  initCounters(g, s, st.objective);
  markSince(g, s);
  if (retry) s.c.retry = 1;
  noteStars(g, s, old, retry, st);
  runBegin(g, s, st);
  return s;
}

/**
 * Run a stage's begin actions and set-up, once the player is in the area they belong to.
 *
 * The begin actions' own area wins: a retry waits for the area the stage began in only when the begin
 * actions name no place (they spawn by the player). Waiting for both (the start area on a retry, the begin
 * area once there) sent a stage accepted inside a giver's building with an outdoor begin action back and
 * forth between the two for ever, and it could never be finished (issue #1).
 */
export function runBegin(g: Game, s: StageData, st: QuestStage, back = false): void {
  const want = beginArea(g, st.begin) || (s.c.retry ? s.start.area : "");
  // A retry taking the player back to where the stage began: what the begin actions make waits for the
  // area to settle (a vehicle made in the area being left would come back from storage without its tag).
  if ((want && want !== g.area.id) || g.d.state.mode === "transition") {
    s.pending = true;
    return;
  }
  s.pending = false;
  const first = g.d.nextId;
  if (s.c.retry && s.start.vehicle && missionDeps().vehicle(g)?.ref !== s.start.vehicle && !beginOf(st.begin, s.start.vehicle)) {
    openInject(g, { vehicle: s.start.vehicle });
  }
  restoreStars(g, s);
  runStageBegin(g, g.d.quests.find((x) => x.id === s.quest), s, st, back);
  const o = st.objective;
  // Spawns made anew (a retry, or the player came back to their area): fail conditions arm again
  // and a chase target waits to be approached again.
  for (const k of Object.keys(s.c)) if (k.startsWith("arm")) delete s.c[k];
  if (o.type === "chase") s.c.go = 0;
  if (o.type === "race") beginRace(g, s, o);
  if (o.type === "escort") beginEscort(g, s, o, !!s.c.retry);
  let live = tagNew(g, s, o, first);
  live += claimFoes(g, s, o);
  s.spawnArea = g.area.id;
  s.live = live + heldBefore(g, s, first);
  postAhead(g, s);
  if (!st.timer) s.limit = -1;
  else if (s.c.clock) s.limit = stageTimer(g, s, st);
  else armClock(g, s, st);
  g.d.guideDirty = true;
}

/**
 * Whether a timed stage's clock may run where the player is: outdoors, or in the area its target is in.
 * Inside the giver's building (or any other the stage does not lead into) it waits, so walking round the
 * counter and out of the door costs nothing (issue #6).
 */
function clockReady(g: Game, st: QuestStage): boolean {
  // A retry moving the player back to where the stage began: the clock starts there, not at the failure.
  if (g.d.state.mode === "transition") return false;
  if (g.area.open) return true;
  return destination(g, st.objective)?.area === g.area.id;
}

/** Start a timed stage's clock here, or hold it at its full length (measured from the building's door) until the player is out. */
function armClock(g: Game, s: StageData, st: QuestStage): void {
  if (clockReady(g, st)) {
    s.c.clock = 1;
    s.limit = s.t + stageTimer(g, s, st);
  } else s.limit = s.t + stageTimer(g, s, st, worldPoint(g, g.area.id, g.player.x, g.player.y) ?? undefined);
}

function heldBefore(g: Game, s: StageData, first: number): number {
  return foesPosted(g.spec) ? tagged(g, s.quest).filter((e) => e.id < first && e.ai.owStage === s.stage && s.c.placed).length : 0;
}

/** Everything made since entity id `first` belongs to the stage: tagged, kept live, counted. */
function tagNew(g: Game, s: StageData, o: Objective, first: number): number {
  let live = 0;
  for (const e of g.d.state.entities as Entity[]) {
    // NPCs (an escort) are world spawns the stage borrows, not things it made.
    if (e.id < first || e.gone || e.kind === "player" || e.kind === "npc") continue;
    e.ai.owMission = s.quest;
    e.ai.owStage = s.stage;
    // Sent for the player to defeat: they fight whatever their faction thinks of the player (factions.ts).
    if (o.type === "defeat" && e.kind === "enemy" && e.ref === o.ref) e.ai.owFoe = true;
    markWatched(g, e, o, s.quest, s.stage);
    pin(e, PIN);
    live++;
  }
  return live;
}

/**
 * A defeat stage whose enemies an earlier stage of the mission sent (marksmen posted on a roof while the
 * player was on the way up, defeated in the stage after): they are this stage's foes from now, so they fight
 * whatever their faction thinks of the player, as the stage's own spawns do. Like those they live only while
 * their area is loaded, and the player may have dealt with them on the way in, before their defeat counted:
 * when none is left, the earlier stage's spawn is made again, as many as the stage still asks for.
 * Returns how many joined the stage.
 */
function claimFoes(g: Game, s: StageData, o: Objective): number {
  if (o.type !== "defeat") return 0;
  let n = 0;
  let any = false;
  for (const e of tagged(g, s.quest)) {
    if (e.kind !== "enemy" || e.ref !== o.ref || !e.alive || e.ai.owHeld) continue;
    any = true;
    if (e.ai.owStage === s.stage) continue;
    e.ai.owStage = s.stage;
    e.ai.owFoe = true;
    n++;
  }
  if (any) return n;
  const q = g.d.quests.find((x) => x.id === s.quest);
  const stages = questDef(g, s.quest)?.stages ?? [];
  if (!q || stageDef(g, s.quest, s.stage)?.begin?.some((a) => a.do === "spawn_enemy" && a.ref === o.ref)) return 0;
  const left = o.n - (OBJECTIVE_IMPLS.defeat?.progress(g, o, q) ?? 0);
  for (let i = Math.min(s.stage, stages.length) - 1; i >= 0 && left > 0; i--) {
    const a = stages[i]!.begin?.find((x) => x.do === "spawn_enemy" && x.ref === o.ref);
    if (!a) continue;
    const at = a.at ? landmarkPoint(g, a.at) : null;
    if (at && at.area !== g.area.id) return 0;
    const first = g.d.nextId;
    runActions(g, [{ ...a, n: Math.min(Math.max(1, a.n || 1), left) }]);
    return tagNew(g, s, o, first);
  }
  return 0;
}

/**
 * Seconds on a stage's clock: the road route to its target at the speed of the fastest vehicle the stage gives or
 * the player has, from the player or from a given point of the open map (the door of the building they are in).
 */
export function stageTimer(g: Game, s: StageData, st: QuestStage, at?: { x: number; y: number }): number {
  const o = st.objective;
  const p = g.player;
  const a = openArea(g);
  const from = at ? { x: at.x, y: at.y } : { x: p.x, y: p.y };
  let len = 0;
  if (o.type === "race" && s.gates.length) {
    // Along the roads from gate to gate: a route through several places doubles back, and the straight line
    // between two of its gates can be far shorter than the drive (issue #110).
    let at = from;
    for (const pt of s.gates) (len += roadDistance(a, at, pt)), (at = pt);
  }
  else if (o.type === "destroy") {
    // A tour of the targets, nearest first.
    const ids = new Set(destroyObjects(g.spec, o.ref));
    const pts = a ? a.spawns.filter((sp) => sp.kind === "object" && ids.has(sp.ref)).map((sp) => ({ x: sp.x, y: sp.y })) : [];
    let at = from;
    while (pts.length) {
      pts.sort((u, v) => (u.x - at.x) ** 2 + (u.y - at.y) ** 2 - ((v.x - at.x) ** 2 + (v.y - at.y) ** 2));
      const next = pts.shift()!;
      len += roadDistance(a, at, next);
      at = next;
    }
  } else {
    const dest = destination(g, o);
    // The guide's target for this stage (the offer card previews a stage the quest is not on yet).
    const q = g.d.quests.find((x) => x.id === s.quest);
    const t = dest ?? stageInstruction(g, q && q.stage === s.stage && q.state === "active" ? q : { id: s.quest, state: "active", stage: s.stage, progress: 0, timer: 0, base: 0 }).target;
    // A target inside a building is reached at its door on the open map.
    const goal = t ? (t.area ? worldPoint(g, t.area, t.x, t.y) : null) ?? t : null;
    if (goal) len = roadDistance(a, from, goal);
    // A theft with a drop-off is two legs: on foot to the vehicle, then the ride. The clock was measured from the
    // player straight to the drop-off at the vehicle's speed, so a horse to bring back to the door the stage
    // began at got the floor however far away it stood (issue #240). The leg on foot is counted at walking
    // speed, expressed as the length the vehicle covers in the same time.
    if (o.type === "steal" && dest && goal && !s.c.got) {
      const v = stageInstruction(g, q && q.stage === s.stage && q.state === "active" ? q : { id: s.quest, state: "active", stage: s.stage, progress: 0, timer: 0, base: 0 }).target;
      const vp = v && v.entity !== undefined ? ((v.area ? worldPoint(g, v.area, v.x, v.y) : null) ?? v) : null;
      if (vp) {
        const ride = expectedSpeed(g, s, st);
        const walk = tierOf(TOP.moveSpeed, g.spec.player.speed);
        len = roadDistance(a, vp, goal) + roadDistance(a, from, vp) * (ride / Math.max(0.1, walk));
      }
    }
  }
  return missionTimer(Math.max(1, len), expectedSpeed(g, s, st), st.timer ?? 0);
}

/** The speed a stage expects: the fastest vehicle it provides or the player has, else walking. */
function expectedSpeed(g: Game, s: StageData, st: QuestStage): number {
  let best = 0;
  if (st.objective.type !== "escort") {
    const ids = [missionVehicle(g, null, st, s), s.start.vehicle, g.spec.open?.startVehicle ?? "", missionDeps().vehicle(g)?.ref ?? ""];
    for (const id of ids) if (id) best = Math.max(best, vehicleSpeed(g.spec, id));
  }
  return best || tierOf(TOP.moveSpeed, g.spec.player.speed);
}

/** Per playing tick: counters, a pending begin, the clock and the fail conditions of every active stage. */
export function tickStages(g: Game): void {
  const m = missions(g);
  for (const q of g.d.quests) {
    if (q.state !== "active") continue;
    const st = stageDef(g, q.id, q.stage);
    if (!st) continue;
    let s = stageOf(g, q.id);
    if (!s) s = beginRecord(g, q);
    if (!s) continue;
    if (s.pending) runBegin(g, s, st);
    if (s.pending) continue;
    s.t += g.dt;
    // A held clock (the player is still inside) keeps its full length; it starts once they are out.
    if (s.limit > 0 && !s.c.clock) {
      if (clockReady(g, st)) armClock(g, s, st);
      else s.limit += g.dt;
    }
    tickObjective(g, s, st.objective);
    postAhead(g, s);
    if (g.area.id === s.spawnArea) s.live = tagged(g, s.quest).filter((e) => e.ai.owStage === s!.stage).length;
    const why = checkFails(g, st, s) || (deathFails(st, s, g) && respawnedSince(g, s) ? (s.c.arrested ? ARRESTED : "You were knocked out.") : "");
    if (!deathFails(st, s, g)) s.respawns = core(g).respawns;
    if (why) {
      failStage(g, q.id, why);
      return;
    }
  }
  if (m.active) {
    const q = g.d.quests.find((x) => x.id === m.active);
    if (q?.state === "done") passMission(g, m.active);
    else if (!q || q.state === "inactive") m.active = "";
  }
}

/** After an area load: begin actions waiting for this area, and spawns lost when the player left it. */
export function reloadStages(g: Game): void {
  for (const q of g.d.quests) {
    if (q.state !== "active") continue;
    const s = stageOf(g, q.id);
    const st = stageDef(g, q.id, q.stage);
    if (!s || !st) continue;
    if (s.pending) {
      runBegin(g, s, st);
      continue;
    }
    postAhead(g, s, true);
    // Spawns of the begin actions live only while their area is loaded: bring them back.
    if (s.spawnArea === g.area.id && s.live > 0 && !tagged(g, s.quest).some((e) => e.ai.owStage === s.stage)) {
      // Foes an earlier stage sent are all this stage made: only they come back (its begin actions do not run again).
      const mine = st.begin?.some((a) => a.do === "spawn_vehicle" || a.do === "spawn_enemy" || a.do === "spawn_item" || a.do === "give_vehicle");
      if (mine || st.objective.type !== "defeat") runBegin(g, s, st, true);
      else s.live = claimFoes(g, s, st.objective);
    } else if (st.objective.type === "defeat" && !s.live) {
      // The foes' place is in this area and the stage began elsewhere: they are sent now.
      const n = claimFoes(g, s, st.objective);
      if (n) (s.live = n), (s.spawnArea = g.area.id);
    }
  }
}

/* --------------------------------------------------------------- failure */

export function failStage(g: Game, quest: string, why: string): void {
  const m = missions(g);
  const qd = questDef(g, quest);
  if (!qd) return;
  m.failed = { quest, why };
  const s = g.d.state;
  if (s.mode === "playing" || s.mode === "offer") s.mode = "failed";
  for (const e of tagged(g, quest)) e.vx = e.vy = 0;
  g.emit({ t: "mission", quest, state: "failed", title: qd.title, text: `Mission failed: ${why}`, reward: 0 });
  g.signal("mission_failed", quest, 0);
}

/** Try the failed stage again from where it began. */
export function retryStage(g: Game): void {
  const m = missions(g);
  const f = m.failed;
  const s = g.d.state;
  if (!f) return;
  m.failed = null;
  if (s.mode === "failed") s.mode = "playing";
  const q = g.d.quests.find((x) => x.id === f.quest);
  const qd = questDef(g, f.quest);
  if (!q || !qd || q.state !== "active") return;
  const old = m.stages[f.quest];
  for (const e of tagged(g, f.quest)) if (e.ai.owStage === q.stage) removeSpawned(g, e);
  dropStoredSpawns(g, f.quest, q.stage);
  const start = old?.start;
  if (start) {
    if (start.area === g.area.id) {
      const p = g.player;
      p.x = start.x;
      p.y = start.y;
      p.vx = p.vy = 0;
      // At the wheel the player rides where the vehicle is: move the vehicle back too, or the player is
      // put straight back where the stage failed (a tail target then sets off beside them at once).
      const pv = missionDeps().vehicle(g);
      const v = pv ? g.get(pv.id) : undefined;
      if (v) {
        // On the kerb clear of the doors: the stage often began on a giver's doorway.
        parkAt(g, v, start.x, start.y);
        v.ai.spd = 0;
        p.x = v.x;
        p.y = v.y;
      }
    } else requestTransition(g, start.area, "", { x: start.x, y: start.y });
  }
  const st = qd.stages[q.stage]!;
  q.timer = 0;
  q.progress = 0;
  q.base = OBJECTIVE_IMPLS[st.objective.type]?.base?.(g, st.objective) ?? 0;
  beginRecord(g, q, true);
  g.emit({ t: "mission", quest: q.id, state: "retry", title: qd.title, text: stageInstruction(g, q).text || st.text, reward: 0 });
}

/** Give the mission up: it goes back on the map, from its first stage. */
export function abandonMission(g: Game): void {
  const m = missions(g);
  const s = g.d.state;
  const quest = m.failed?.quest || m.active;
  m.failed = null;
  if (s.mode === "failed") s.mode = "playing";
  if (!quest) return;
  const q = g.d.quests.find((x) => x.id === quest);
  const qd = questDef(g, quest);
  if (!q || !qd) return;
  for (const e of tagged(g, quest)) removeSpawned(g, e);
  dropStoredSpawns(g, quest, -1);
  const st = qd.stages[q.stage];
  if (st?.objective.type === "escort") endEscort(g, st.objective);
  delete m.stages[quest];
  if (m.active === quest) m.active = "";
  if (!qd.mission) {
    // A plain quest has no giver to offer it again: it starts over instead.
    q.stage = 0;
    q.progress = 0;
    q.timer = 0;
    beginRecord(g, q);
    return;
  }
  q.state = "inactive";
  q.stage = 0;
  q.progress = 0;
  q.timer = 0;
  q.base = 0;
  g.emit({ t: "mission", quest, state: "abandoned", title: qd.title, text: `${qd.title} is back on the map.`, reward: 0 });
  g.d.guideDirty = true;
}

/* -------------------------------------------------------------- completion */

/** Money a mission pays, in currency units. */
export function missionPay(g: Game, quest: string): number {
  const tierN = questDef(g, quest)?.mission?.reward ?? 0;
  return g.spec.progression.currency ? ECONOMY.reward[Math.max(0, Math.min(5, tierN))] ?? 0 : 0;
}

/**
 * Everything in money a mission gives when it is done: its own pay plus any give_money among the quest's
 * rewards (a published game may carry both; both are paid, so the card and the passed line show the sum,
 * issue #15). Compile drops such a give_money from new games.
 */
export function missionTotal(g: Game, quest: string): number {
  let n = missionPay(g, quest);
  if (!g.spec.progression.currency) return n;
  for (const a of questDef(g, quest)?.rewards ?? []) {
    if (a.do !== "give_money") continue;
    const t = Math.max(-5, Math.min(5, Math.round(a.n)));
    n += Math.sign(t) * (ECONOMY.reward[Math.abs(t)] ?? 0);
  }
  return Math.max(0, n);
}

function passMission(g: Game, quest: string): void {
  const m = missions(g);
  const qd = questDef(g, quest);
  m.active = "";
  if (!qd?.mission) return;
  const pay = missionPay(g, quest);
  const cur = g.spec.progression.currency;
  if (pay > 0 && cur) {
    giveItem(g, cur, pay);
    g.emit({ t: "money", n: pay, total: g.d.state.player.inventory[cur] ?? 0 });
  }
  const addRep = ACTION_IMPLS.add_rep;
  if (addRep) for (const r of qd.mission.rep) addRep(g, { do: "add_rep", ref: r.faction, n: r.n, at: "", text: "" });
  for (const e of tagged(g, quest)) {
    if (e.kind === "object" && e.variant === "race_gate") g.remove(e);
    else {
      // A crewed car the mission sent after the player stands down once it is won: it drives off, so it does
      // not ram the player at the next giver. (Cars chasing for the wanted level carry Flag.Pursuing: theirs.)
      if (e.kind === "vehicle" && e.flags & Flag.Hostile && !(e.flags & Flag.Pursuing) && orders(e).m === "pursue") flee(e, g.player.id);
      unpin(e);
      delete e.ai.owMission;
      delete e.ai.owStage;
    }
  }
  const last = qd.stages[qd.stages.length - 1];
  if (last?.objective.type === "escort") endEscort(g, last.objective);
  // The vehicle the player finished in: arriving at a garage with it is the hand-over, not a paid service (crime/vehicles.ts).
  const pv = missionDeps().vehicle(g);
  const ve = pv ? g.get(pv.id) : undefined;
  if (ve && ve.kind === "vehicle") ve.ai.owDelivered = g.d.playTime;
  delete m.stages[quest];
  m.passed[quest] = (m.passed[quest] ?? 0) + 1;
  const curName = g.spec.items.find((i) => i.id === cur)?.name ?? "";
  const total = missionTotal(g, quest);
  g.emit({ t: "mission", quest, state: "passed", title: qd.title, text: total > 0 && curName ? `Mission passed. You earned ${total} ${curName}.` : "Mission passed.", reward: total });
  emitSave(g);
  g.d.guideDirty = true;
}
