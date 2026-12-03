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
import { core, emitSave, openArea, pin, unpin } from "../core";
import { openInject } from "../systems";
import { missions, questDef, stageDef, stageOf, type StageData } from "./data";
import { missionDeps, tierOf, vehicleSpeed } from "./deps";
import { beginEscort, endEscort } from "./escort";
import { removeSpawned } from "./connect";
import { flee, orders } from "../vehicles";
import { checkFails, deathFails, missionVehicle } from "./fails";
import { initCounters, respawnedSince, tickObjective } from "./objectives";
import { beginOf, destroyObjects, destination, landmarkPoint, tagged } from "./places";
import { beginRace } from "./race";
import { markWatched } from "./alarm";
import { pathLength, roadDistance } from "./roads";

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
  m.stages[q.id] = s;
  if (questDef(g, q.id)?.mission && !m.active) m.active = q.id;
  initCounters(g, s, st.objective);
  if (retry) s.c.retry = 1;
  runBegin(g, s, st);
  return s;
}

/** Run a stage's begin actions and set-up, once the player is in the area they belong to. */
export function runBegin(g: Game, s: StageData, st: QuestStage): void {
  const want = s.c.retry && s.start.area !== g.area.id ? s.start.area : beginArea(g, st.begin);
  if (want && want !== g.area.id) {
    s.pending = true;
    return;
  }
  s.pending = false;
  const first = g.d.nextId;
  if (s.c.retry && s.start.vehicle && missionDeps().vehicle(g)?.ref !== s.start.vehicle && !beginOf(st.begin, s.start.vehicle)) {
    openInject(g, { vehicle: s.start.vehicle });
  }
  if (st.begin?.length) runActions(g, st.begin);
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
  s.live = live;
  s.limit = st.timer ? stageTimer(g, s, st) : -1;
  g.d.guideDirty = true;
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
    if (e.kind !== "enemy" || e.ref !== o.ref || !e.alive) continue;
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

/** Seconds on a stage's clock: the road route to its target at the speed of the fastest vehicle the stage gives or the player has. */
export function stageTimer(g: Game, s: StageData, st: QuestStage): number {
  const o = st.objective;
  const p = g.player;
  const a = openArea(g);
  const from = { x: p.x, y: p.y };
  let len = 0;
  if (o.type === "race" && s.gates.length) len = pathLength([from, ...s.gates]);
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
    const t = dest ?? stageInstruction(g, g.d.quests.find((x) => x.id === s.quest)!).target;
    if (t) len = roadDistance(a, from, t);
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
    tickObjective(g, s, st.objective);
    if (g.area.id === s.spawnArea) s.live = tagged(g, s.quest).filter((e) => e.ai.owStage === s!.stage).length;
    const why = checkFails(g, st, s) || (deathFails(st, s) && respawnedSince(g, s) ? "You were knocked out." : "");
    if (!deathFails(st, s)) s.respawns = core(g).respawns;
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
    // Spawns of the begin actions live only while their area is loaded: bring them back.
    if (s.spawnArea === g.area.id && s.live > 0 && !tagged(g, s.quest).some((e) => e.ai.owStage === s.stage)) {
      // Foes an earlier stage sent are all this stage made: only they come back (its begin actions do not run again).
      const mine = st.begin?.some((a) => a.do === "spawn_vehicle" || a.do === "spawn_enemy" || a.do === "spawn_item" || a.do === "give_vehicle");
      if (mine || st.objective.type !== "defeat") runBegin(g, s, st);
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
        v.x = start.x;
        v.y = start.y;
        v.vx = v.vy = 0;
        v.ai.spd = 0;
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
  g.emit({ t: "mission", quest, state: "passed", title: qd.title, text: pay > 0 && curName ? `Mission passed. You earned ${pay} ${curName}.` : "Mission passed.", reward: pay });
  emitSave(g);
  g.d.guideDirty = true;
}
