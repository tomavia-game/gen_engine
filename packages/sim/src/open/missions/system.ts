/**
 * Missions as an OpenSystem (order 40): offers and givers, stage begin, timers, fail
 * conditions, retry and abandon, rewards, and the mission views in state.open and the
 * quest views. See packages/sim/ARCHITECTURE.md, "Missions".
 */
import { Flag, type Injection, type MapMarker, type UiCommand } from "@gen/spec";
import type { Entity } from "../../entity";
import type { Game } from "../../game";
import { syncQuestViews } from "../../logic/quests";
import type { OpenSystem } from "../systems";
import { missions, questDef, stageDef, stageOf } from "./data";
import { failTexts, missionVehicle } from "./fails";
import { signalObjective } from "./objectives";
import { noteGain, noteTalk } from "./acts";
import { acceptOffer, declineOffer, offerMarkers, offerView, onDialogueEnded, onInteract, tickOffers } from "./offers";
import { tickPark } from "./park";
import { dropBeginCalls } from "../story/calls";
import { abandonMission, beginRecord, failStage, reloadStages, retryStage, tickStages } from "./stages";

export const missionSystem: OpenSystem = {
  id: "missions",
  order: 40,

  load(g, fromSave) {
    missions(g);
    if (!fromSave) reloadStages(g);
  },

  stage(g, q) {
    beginRecord(g, q);
  },

  signal(g, type, ref, n) {
    // Begin calls of stages that passed in this tick, the mission ending with them, are not played after its end.
    if (type === "quest_done") dropBeginCalls(g, ref);
    if (type === "interact") onInteract(g, ref);
    else if (type === "dialogue_ended") onDialogueEnded(g, ref);
    for (const q of g.d.quests) {
      if (q.state !== "active") continue;
      const s = stageOf(g, q.id);
      const st = stageDef(g, q.id, q.stage);
      if (!s || !st) continue;
      signalObjective(g, s, st.objective, type, ref, n);
      noteTalk(s, st.objective, type, ref);
      noteGain(s, st.objective, type, ref, n);
      if (type === "vehicle_wrecked" && ref && ref === missionVehicle(g, null, st, s)) s.c.wreckedOwn = 1;
    }
  },

  world(g) {
    if (g.d.state.mode !== "playing") return;
    tickOffers(g);
    tickStages(g);
    tickPark(g);
  },

  ui(g: Game, cmd: UiCommand) {
    const mode = g.d.state.mode;
    switch (cmd.type) {
      case "accept":
        if (mode === "offer") acceptOffer(g);
        return true;
      case "decline":
        if (mode === "offer") declineOffer(g);
        return true;
      case "retry":
        if (mode === "failed") retryStage(g);
        return true;
      case "abandon":
        if (mode === "failed" || (mode === "playing" && missions(g).active)) abandonMission(g);
        return true;
      case "close":
        if (mode === "offer") {
          declineOffer(g);
          return true;
        }
        return false;
      default:
        return false;
    }
  },

  sync(g) {
    const s = g.d.state;
    const v = s.open;
    if (!v) return;
    const m = missions(g);
    v.offer = offerView(g);
    if (s.mode === "failed" && m.failed) {
      const qd = questDef(g, m.failed.quest);
      v.failed = { quest: m.failed.quest, title: qd?.title ?? "", why: m.failed.why, canRetry: true };
    } else v.failed = null;
    for (const view of s.quests) {
      const qd = questDef(g, view.id);
      if (!qd) continue;
      if (qd.mission) view.kind = qd.mission.kind;
      const rec = view.state === "active" ? stageOf(g, view.id) : undefined;
      const st = view.state === "active" ? stageDef(g, view.id, view.stage) : undefined;
      if (qd.mission || rec?.limit !== undefined) {
        view.timeLeft = rec && rec.limit > 0 ? Math.max(0, Math.round((rec.limit - rec.t) * 10) / 10) : -1;
        view.fails = st ? failTexts(g, st, rec) : [];
      }
    }
    offerMarkers(g, v.markers);
    markOffering(g, v.markers);
    raceMarkers(g, v.markers);
  },

  inject(g: Game, inj: Injection) {
    if (inj.failQuest && stageOf(g, inj.failQuest) && g.d.state.mode === "playing") failStage(g, inj.failQuest, "The step was failed on purpose.");
    if (!inj.quests) return;
    for (const id in inj.quests) {
      const q = g.d.quests.find((x) => x.id === id);
      if (!q || q.state !== "active" || stageOf(g, id)) continue;
      beginRecord(g, q);
    }
    syncQuestViews(g);
  },
};

const OFFER_KINDS = new Set(["story", "finale", "side", "activity"]);

/**
 * Flag.Offering on exactly the people a mission marker stands on now (offerMarkers: a giver with a mission
 * available now), so the "!" over a person means a job (issue #156: it hung over a companion with no missions
 * and over a giver whose next mission was still locked, because it followed Flag.Interactable).
 */
function markOffering(g: Game, markers: readonly MapMarker[]): void {
  const on = new Set<number>();
  for (const m of markers) if (m.entity !== undefined && OFFER_KINDS.has(m.icon) && m.id.startsWith("mission:")) on.add(m.entity);
  for (const e of g.d.state.entities as Entity[]) {
    if (e.kind !== "npc") continue;
    if (on.has(e.id)) e.flags |= Flag.Offering;
    else e.flags &= ~Flag.Offering;
  }
}

/** The race's checkpoints on the map: the next one pinned. */
function raceMarkers(g: Game, out: NonNullable<Game["d"]["state"]["open"]>["markers"]): void {
  for (const q of g.d.quests) {
    if (q.state !== "active") continue;
    const s = stageOf(g, q.id);
    const st = stageDef(g, q.id, q.stage);
    if (!s || st?.objective.type !== "race" || !s.gates.length) continue;
    const a = g.area.open ? g.area.id : "";
    if (!a) continue;
    const next = s.c.gate ?? 0;
    for (let i = next; i < s.gates.length; i++) {
      const pt = s.gates[i]!;
      out.push({ id: `race:${q.id}:${i}`, icon: "race", area: a, x: pt.x, y: pt.y, label: `Checkpoint ${i + 1} of ${s.gates.length}`, pin: i === next });
    }
  }
}
