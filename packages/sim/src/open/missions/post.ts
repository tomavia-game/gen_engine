import { Flag, OPEN_FAIR, SIM_FOES_POSTED, type Action, type GameSpec, type Quest, type QuestStage } from "@gen/spec";
import type { QuestData } from "../../data";
import { Team, setAnim, setFlag, type Entity } from "../../entity";
import type { Game } from "../../game";
import { runActions } from "../../logic";
import { factionOf, classify } from "../crime/factions";
import { pin } from "../core";
import { questDef, type PostedFoes, type StageData } from "./data";
import { landmarkPoint } from "./places";
import { placeIsClear, sendToPlace, startOutOfSight } from "./spawns";

export const foesPosted = (spec: GameSpec): boolean => !!spec.open && (spec.meta.sim ?? 1) >= SIM_FOES_POSTED;

const sendsOf = (st: QuestStage | undefined, ref: string): Action[] => (st?.begin ?? []).filter((a) => a.do === "spawn_enemy" && a.at && (!ref || a.ref === ref));

function foesOf(qd: Quest, stage: number): Action[] {
  const st = qd.stages[stage]!;
  const o = st.objective;
  if (o.type === "clear") return sendsOf(st, "");
  if (o.type !== "defeat") return [];
  const own = sendsOf(st, o.ref);
  if (own.length) return own;
  let from: Action | undefined;
  let short = 0;
  for (let i = 0; i <= stage; i++) {
    const s = qd.stages[i]!;
    for (const a of sendsOf(s, o.ref)) (from = a), (short -= Math.max(1, a.n || 1));
    if (s.objective.type === "defeat" && s.objective.ref === o.ref) short += s.objective.n;
  }
  return from && short > 0 ? [{ ...from, n: Math.min(short, o.n) }] : [];
}

const leadsTo = (g: Game, st: QuestStage): string[] => [st.objective.to, st.objective.type === "reach" ? st.objective.ref : ""].filter((id) => !!landmarkPoint(g, id));

function due(g: Game, s: StageData, qd: Quest): { stage: number; a: Action }[] {
  const here = qd.stages[s.stage]!;
  const places = new Set([...leadsTo(g, here), ...sendsOf(here, "").map((a) => a.at)]);
  const out: { stage: number; a: Action }[] = [];
  for (let j = s.stage + 1; j < qd.stages.length; j++) {
    const foes = foesOf(qd, j);
    if (j === s.stage + 1) for (const a of foes) places.add(a.at);
    if (leadsTo(g, qd.stages[j]!).some((id) => !places.has(id))) break;
    for (const a of foes) if (places.has(a.at)) out.push({ stage: j, a });
  }
  return out;
}

function hold(g: Game, e: Entity, s: StageData, stage: number): void {
  e.ai.owMission = s.quest;
  e.ai.owStage = stage;
  e.ai.owHeld = true;
  e.team = Team.Neutral;
  setFlag(e, Flag.Hostile, false);
  setFlag(e, Flag.Neutral, true);
  pin(e, "missions");
}

function wake(g: Game, e: Entity): void {
  delete e.ai.owHeld;
  e.ai.owNeu = false;
  e.team = Team.Hostile;
  setFlag(e, Flag.Hostile, true);
  setFlag(e, Flag.Neutral, false);
  if (factionOf(g, e)) classify(g, e);
}

export function heldFoe(g: Game, e: Entity): boolean {
  if (!e.ai.owHeld) return false;
  if (e.hp < e.maxHp) {
    wake(g, e);
    return false;
  }
  e.vx = e.vy = 0;
  setAnim(e, "idle");
  return true;
}

function count(g: Game, s: StageData, qd: Quest): void {
  const o = qd.stages[s.stage]!.objective;
  for (const grp of s.ahead ?? []) {
    const left = grp.ids.filter((id) => g.get(id)?.alive);
    const lost = grp.ids.length - left.length;
    if (!lost) continue;
    grp.ids = left;
    if (o.type === "defeat" && o.ref === grp.ref && s.stage < grp.stage) grp.n -= lost;
    else grp.down += lost;
  }
}

export function postAhead(g: Game, s: StageData, loaded = false): void {
  const qd = questDef(g, s.quest);
  if (!qd || !foesPosted(g.spec) || !g.area.open) return;
  if (loaded) for (const grp of s.ahead ?? []) grp.ids = [];
  else count(g, s, qd);
  for (const { stage, a } of due(g, s, qd)) {
    let grp = s.ahead?.find((x) => x.stage === stage && x.ref === a.ref && x.at === a.at);
    if (grp && (grp.ids.length || grp.down >= grp.n)) continue;
    const n = grp ? grp.n - grp.down : Math.max(1, Math.min(12, a.n || 1));
    const sent = sendToPlace(g, a, n, loaded && grp ? LOADED_CLEAR : OPEN_FAIR.minSpawnDistance);
    if (!sent.length) continue;
    for (const e of sent) hold(g, e, s, stage);
    if (grp) grp.ids = sent.map((e) => e.id);
    else (s.ahead ??= []).push({ stage, ref: a.ref, at: a.at, n, ids: sent.map((e) => e.id), down: 0 });
  }
}

const LOADED_CLEAR = 3;

export function runStageBegin(g: Game, q: QuestData | undefined, s: StageData, st: QuestStage, back: boolean): void {
  const qd = questDef(g, s.quest);
  const begin = st.begin ?? [];
  if (!qd || !foesPosted(g.spec) || !g.area.open) return runActions(g, begin);
  count(g, s, qd);
  const mine = (s.ahead ?? []).filter((x) => x.stage === s.stage);
  s.ahead = (s.ahead ?? []).filter((x) => x.stage > s.stage);
  const o = st.objective;
  for (const grp of mine) {
    for (const id of grp.ids) {
      const e = g.get(id);
      if (!e?.alive) continue;
      wake(g, e);
      if (o.type === "defeat" && e.ref === o.ref) (e.ai.owFoe = true), factionOf(g, e) && classify(g, e);
      e.spawnT = Math.max(e.spawnT, OPEN_FAIR.postedCalm);
    }
    if (o.type === "defeat" && o.ref === grp.ref && q) q.base -= grp.down;
    s.c.placed = 1;
    const start = startOutOfSight(g, { do: "spawn_enemy", ref: grp.ref, n: grp.n, at: grp.at, text: "" });
    if (start && s.start.area === g.area.id) s.start = { ...s.start, x: start.x, y: start.y };
  }
  for (const a of begin) {
    if (a.do !== "spawn_enemy" || !a.at) runActions(g, [a]);
    else if (mine.some((x) => x.ref === a.ref && x.at === a.at)) continue;
    else if (back && s.c.placed) {
      const left = o.type === "defeat" && o.ref === a.ref && q ? o.n - q.progress : a.n;
      const sent = sendToPlace(g, a, Math.max(1, Math.min(12, a.n || 1, left)), LOADED_CLEAR);
      for (const e of sent) e.spawnT = OPEN_FAIR.postedCalm;
      if (!sent.length) runActions(g, [a]);
    } else {
      if (placeIsClear(g, a)) s.c.placed = 1;
      runActions(g, [a]);
    }
  }
}
