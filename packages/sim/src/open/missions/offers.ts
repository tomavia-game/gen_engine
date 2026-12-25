import { MISSION, placeInSentence, type MapMarker, type MissionOfferView, type Quest } from "@gen/spec";
import type { QuestData } from "../../data";
import type { Entity } from "../../entity";
import type { Game } from "../../game";
import { knowledge, stageInstruction } from "../../guide";
import { abilityNoun, itemCount, landmarkName, npcName } from "../../guide/names";
import { capitalize, definite } from "../../guide/words";
import { GATE_IMPLS, gateOpen, type GateSpec } from "../../logic/gates";
import { conditionsHold } from "../../logic";
import { owData } from "../systems";
import { startQuest } from "../../logic/quests";
import { actAllows } from "../story/acts";
import { missions, questDef, type StageData } from "./data";
import { missionDeps } from "./deps";
import { refuses as npcRefuses } from "../../regard/state";
import { tooLate } from "../../mechanics/shape/clock";
import { failTexts, MISSION_FAILS_IMPL } from "./fails";
import { destination, landmarkPoint } from "./places";
import { missionTotal, stageTimer } from "./stages";
import { worldPoint } from "../core";

const AWAY = 12;

function requirementMet(g: Game, gate: { kind: string; ref?: string; n?: number }): boolean {
  const spec: GateSpec = { kind: gate.kind, ref: gate.ref ?? "", n: gate.n ?? 1 };
  if (spec.kind === "rep" && !GATE_IMPLS.rep) return (g.d.state.open?.rep[spec.ref] ?? -Infinity) >= spec.n;
  return gateOpen(g, spec);
}

export function offerable(g: Game, qd: Quest): boolean {
  const ms = qd.mission;
  if (!ms) return false;
  const q = g.d.quests.find((x) => x.id === qd.id);
  if (!q) return false;
  if (q.state === "active") return false;
  if (q.state === "done" && !ms.repeat) return false;
  if (!actAllows(g, qd)) return false;
  if (ms.giver && npcRefuses(g, ms.giver)) return false;
  if ((ms.kind === "side" || ms.kind === "activity") && tooLate(g, qd.id)) return false;
  return ms.requires.every((r) => requirementMet(g, r));
}

export function available(g: Game, qd: Quest): boolean {
  return !missions(g).active && offerable(g, qd);
}

export function offersAt(g: Game, who: string): Quest[] {
  const order = { story: 0, finale: 1, side: 2, activity: 3 } as const;
  return g.spec.quests
    .filter((qd) => qd.mission && (qd.mission.giver === who || (!qd.mission.giver && qd.mission.at === who)) && available(g, qd))
    .sort((a, b) => order[a.mission!.kind] - order[b.mission!.kind]);
}

export function openOffer(g: Game, quest: string): void {
  const qd = questDef(g, quest);
  if (!qd) return;
  const m = missions(g);
  m.offer = quest;
  g.d.state.mode = "offer";
  g.emit({ t: "mission", quest, state: "offered", title: qd.title, text: offerFirst(g, qd), reward: missionTotal(g, quest) });
}

export function acceptOffer(g: Game): void {
  const m = missions(g);
  const quest = m.offer;
  m.offer = "";
  if (g.d.state.mode === "offer") g.d.state.mode = "playing";
  if (quest) startMission(g, quest);
}

export function declineOffer(g: Game): void {
  const m = missions(g);
  const qd = questDef(g, m.offer);
  m.offer = "";
  if (g.d.state.mode === "offer") g.d.state.mode = "playing";
  const who = qd?.mission?.giver || qd?.mission?.at || "";
  if (who && !m.declined.includes(who)) m.declined.push(who);
  if (who && qd) {
    const passed = (heardData(g).passed ??= {});
    if (!(passed[who] ??= []).includes(qd.id)) passed[who]!.push(qd.id);
  }
}

export function startMission(g: Game, quest: string): void {
  const qd = questDef(g, quest);
  const q = g.d.quests.find((x) => x.id === quest);
  if (!qd || !q) return;
  if (q.state === "done" && qd.mission?.repeat) resetQuest(q);
  if (q.state !== "inactive") return;
  missions(g).active = quest;
  startQuest(g, quest);
  g.emit({ t: "mission", quest, state: "started", title: qd.title, text: stageInstruction(g, q).text || qd.stages[0]!.text, reward: missionTotal(g, quest) });
}

function resetQuest(q: QuestData): void {
  q.state = "inactive";
  q.stage = 0;
  q.progress = 0;
  q.timer = 0;
  q.base = 0;
}

function heardData(g: Game): { heard: string[]; passed?: Record<string, string[]> } {
  return owData(g, "offers", () => ({ heard: [] as string[] }));
}

function nextOffer(g: Game, who: string, list: Quest[]): Quest {
  const passed = heardData(g).passed;
  const seen = (passed?.[who] ?? []).filter((id) => list.some((q) => q.id === id));
  const next = list.find((q) => !seen.includes(q.id));
  if (next) return next;
  if (passed) delete passed[who];
  return list[0]!;
}

function openingKey(g: Game, dialogue: string): string {
  const dlg = g.spec.dialogues.find((d) => d.id === dialogue);
  if (!dlg || !dlg.starts.length) return "";
  const start = dlg.starts.find((st) => conditionsHold(g, st.if)) ?? dlg.starts[dlg.starts.length - 1]!;
  return `${dialogue}:${start.node}`;
}

export function onInteract(g: Game, npc: string): void {
  const def = g.spec.npcs.find((n) => n.id === npc);
  if (!def) return;
  const m = missions(g);
  if (g.d.state.mode !== "playing") return;
  if (m.active) {
    waitingWord(g, npc, m.active);
    return;
  }
  if (m.declined.includes(npc)) {
    m.declined.splice(m.declined.indexOf(npc), 1);
    if (def.shop.length && !def.dialogue) return;
  }
  const list = offersAt(g, npc);
  if (!list.length) return;
  const key = def.dialogue ? openingKey(g, def.dialogue) : "";
  const h = heardData(g);
  if (key && !h.heard.includes(key)) {
    h.heard.push(key);
    m.waiting = { npc, dialogue: def.dialogue };
  } else openOffer(g, nextOffer(g, npc, list).id);
}

function waitingWord(g: Game, npc: string, active: string): void {
  const own = g.spec.quests.filter((qd) => qd.mission && qd.id !== active && qd.mission.giver === npc && offerable(g, qd));
  if (!own.length) return;
  const k = knowledge(g);
  const title = questDef(g, active)?.title ?? "your current job";
  g.emit({ t: "toast", text: `${npcName(k, npc)} has work for you once ${title} is done.` });
}

export function onDialogueEnded(g: Game, dialogue: string): void {
  const m = missions(g);
  const w = m.waiting;
  if (!w || w.dialogue !== dialogue) return;
  m.waiting = null;
  if (g.d.state.mode !== "playing") return;
  const list = offersAt(g, w.npc);
  if (list.length) openOffer(g, nextOffer(g, w.npc, list).id);
}

export function tickOffers(g: Game): void {
  const m = missions(g);
  const p = g.player;
  for (let i = m.declined.length - 1; i >= 0; i--) {
    const who = m.declined[i]!;
    const e = (g.d.state.entities as Entity[]).find((x) => x.kind === "npc" && x.ref === who && !x.gone);
    const pt = e ? { area: g.area.id, x: e.x, y: e.y } : landmarkPoint(g, who);
    if (!pt || pt.area !== g.area.id || Math.hypot(pt.x - p.x, pt.y - p.y) > AWAY) m.declined.splice(i, 1);
  }
  if (m.active) return;
  for (const qd of g.spec.quests) {
    const ms = qd.mission;
    if (!ms || ms.giver || !ms.at) continue;
    const pt = landmarkPoint(g, ms.at);
    if (!pt || pt.area !== g.area.id) continue;
    const d = Math.hypot(pt.x - p.x, pt.y - p.y);
    const key = `${ms.at}:${qd.id}`;
    const at = m.near.indexOf(key);
    if (d > MISSION.arriveRadius * 2) {
      if (at >= 0) m.near.splice(at, 1);
      continue;
    }
    if (d > MISSION.arriveRadius || at >= 0 || m.declined.includes(ms.at) || !available(g, qd)) continue;
    m.near.push(key);
    openOffer(g, qd.id);
    return;
  }
}

export function offerFirst(g: Game, qd: Quest): string {
  const preview: QuestData = { id: qd.id, state: "inactive", stage: 0, progress: 0, timer: 0, base: 0 };
  return stageInstruction(g, preview).text || qd.stages[0]!.text;
}

export function offerExtras(g: Game, qd: Quest): string[] {
  const k = knowledge(g);
  const out: string[] = [];
  for (const a of qd.rewards) {
    if (a.do === "give_item" && a.ref) {
      const it = g.spec.items.find((i) => i.id === a.ref);
      if (it && it.id !== g.spec.progression.currency) out.push(capitalize(itemCount(k, a.ref, Math.max(1, a.n))));
    } else if (a.do === "give_vehicle" && a.ref) {
      const v = g.spec.vehicles?.find((x) => x.id === a.ref);
      if (v) out.push(capitalize(definite(v.name)));
    } else if (a.do === "unlock_recipe" && a.ref) {
      const r = g.spec.recipes?.find((x) => x.id === a.ref);
      const name = r ? g.spec.items.find((i) => i.id === r.item)?.name : "";
      if (name) out.push(`The ${name} recipe`);
    } else if (a.do === "grant_ability" && a.ref) out.push(capitalize(abilityNoun(a.ref)));
    else if (a.do === "set_flag" && a.ref) {
      for (const r of g.spec.regions) {
        for (const c of r.connections) {
          if (c.gate?.kind !== "flag" || c.gate.ref !== a.ref) continue;
          const to = g.spec.regions.find((x) => x.id === c.to);
          const line = to ? `The way to ${placeInSentence(to.name)} opens` : "";
          if (line && !out.includes(line)) out.push(line);
        }
      }
    }
  }
  for (const r of qd.mission?.rep ?? []) {
    const f = g.spec.factions?.find((x) => x.id === r.faction);
    if (!f || !r.n) continue;
    out.push(r.n > 0 ? `${capitalize(definite(f.name))} will like you more` : `${capitalize(definite(f.name))} will like you less`);
  }
  return out;
}

function duration(n: number): string {
  const t = Math.max(1, Math.round(n));
  const m = Math.floor(t / 60);
  const sec = t % 60;
  const part = (k: number, w: string) => `${k} ${w}${k === 1 ? "" : "s"}`;
  return m ? (sec ? `${part(m, "minute")} ${part(sec, "second")}` : part(m, "minute")) : part(sec, "second");
}

export function offerTiming(g: Game, qd: Quest): { step: number; limit: number } | null {
  const i = qd.stages.findIndex((st) => (st.timer ?? 0) > 0);
  if (i < 0) return null;
  const st = qd.stages[i]!;
  const p = g.player;
  let from = worldPoint(g, g.area.id, p.x, p.y);
  const before: QuestData = { id: qd.id, state: "active", stage: i - 1, progress: 0, timer: 0, base: 0 };
  const prev = i > 0 ? destination(g, qd.stages[i - 1]!.objective) ?? stageInstruction(g, before).target : null;
  if (prev) from = worldPoint(g, prev.area, prev.x, prev.y) ?? from;
  const preview: StageData = {
    quest: qd.id, stage: i, start: { area: g.area.id, x: p.x, y: p.y, vehicle: missionDeps().vehicle(g)?.ref ?? "" },
    t: 0, limit: -1, respawns: 0, pending: false, spawnArea: "", live: 0, c: {}, inv: {}, gates: [], escort: null, outT: 0,
  };
  return { step: i, limit: Math.round(stageTimer(g, preview, st, from ?? undefined)) };
}

export function offerFails(g: Game, qd: Quest): string[] {
  const clock = MISSION_FAILS_IMPL.time_out!.text(g, { kind: "time_out", ref: "", n: 0 }, qd.stages[0]!);
  const out: string[] = [];
  for (const st of qd.stages) for (const t of failTexts(g, st)) if (t !== clock && !out.includes(t)) out.push(t);
  return out;
}

export function offerView(g: Game): MissionOfferView | null {
  const m = missions(g);
  const qd = m.offer ? questDef(g, m.offer) : undefined;
  if (!qd?.mission || g.d.state.mode !== "offer") return null;
  const giver = qd.mission.giver ? npcName(knowledge(g), qd.mission.giver) : "";
  const view: MissionOfferView = {
    quest: qd.id, kind: qd.mission.kind, title: qd.title, giver, desc: qd.desc, first: offerFirst(g, qd),
    reward: missionTotal(g, qd.id), currency: g.spec.progression.currency, extras: offerExtras(g, qd),
  };
  const time = offerTiming(g, qd);
  if (time) {
    view.timeLimit = time.limit;
    const step = qd.stages.length > 1 ? `Step ${time.step + 1} is timed` : "Timed";
    const outside = time.step === 0 && !g.area.open ? ", from when you step outside" : "";
    view.timeText = `${step}: ${duration(time.limit)}${outside}.`;
  }
  const fails = offerFails(g, qd);
  if (fails.length) view.fails = fails;
  return view;
}

function markerLabel(g: Game, k: ReturnType<typeof knowledge>, qd: Quest): string {
  const ms = qd.mission!;
  if (!ms.giver) return ms.at ? `${qd.title} at ${landmarkName(k, ms.at)}` : qd.title;
  const more = g.spec.quests.filter((q) => q !== qd && q.mission?.giver === ms.giver && available(g, q)).length;
  return `${npcName(k, ms.giver)}: ${qd.title}${more ? `, and ${more} more ${more === 1 ? "job" : "jobs"}` : ""}`;
}

export function offerMarkers(g: Game, out: MapMarker[]): void {
  if (missions(g).active) return;
  const k = knowledge(g);
  const seen = new Set<string>();
  for (const qd of g.spec.quests) {
    const ms = qd.mission;
    if (!ms || !available(g, qd)) continue;
    const who = ms.giver || ms.at;
    if (!who || seen.has(who)) continue;
    seen.add(who);
    let pt: { area: string; x: number; y: number; entity?: number } | null = null;
    if (ms.giver) {
      const e = (g.d.state.entities as Entity[]).find((x) => x.kind === "npc" && x.ref === ms.giver && !x.gone);
      if (e) pt = { area: g.area.id, x: e.x, y: e.y, entity: e.id };
      else {
        for (const aid in g.world.areas) {
          const sp = g.world.areas[aid]!.spawns.find((s) => s.kind === "npc" && s.ref === ms.giver);
          if (sp) {
            pt = { area: aid, x: sp.x, y: sp.y };
            break;
          }
        }
      }
    } else pt = landmarkPoint(g, ms.at);
    if (!pt) continue;
    const m: MapMarker = { id: `mission:${qd.id}`, icon: ms.kind, area: pt.area, x: pt.x, y: pt.y, label: markerLabel(g, k, qd), pin: false };
    if (pt.entity !== undefined) m.entity = pt.entity;
    out.push(m);
  }
}
