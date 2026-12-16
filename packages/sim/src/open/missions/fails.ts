/**
 * What fails a mission stage (MISSION_FAILS), each with the plain sentence the mission
 * panel shows before it happens ("Keep Ines Larkspur alive") and the reason the failed
 * card gives after ("Ines Larkspur was killed."). Names come from the spec through the
 * guide's name helpers; ids never reach the text.
 */
import { MISSION, placeInSentence, type MissionFailRef, type QuestStage } from "@gen/spec";
import type { Entity } from "../../entity";
import type { Game } from "../../game";
import { knowledge } from "../../guide";
import { npcName } from "../../guide/names";
import { rideWords } from "../../guide/ride";
import { capitalize, definite } from "../../guide/words";
import { currentRegion } from "../core";
import type { StageData } from "./data";
import { missionDeps } from "./deps";
import { escapeHeld } from "./escape";
import { escortEntity } from "./escort";
import { destination, isVehicleId, tagged, thingName } from "./places";

export interface FailImpl {
  /** The condition in plain words, before it happens. */
  text(g: Game, f: MissionFailRef, st: QuestStage, s?: StageData): string;
  /** Why the stage failed, when it did just now; "" otherwise. */
  check(g: Game, f: MissionFailRef, st: QuestStage, s: StageData): string;
  /**
   * Whether a false check arms the condition now (default yes). A chase target out of
   * sight (another area loaded) or out of reach has not been "near" yet.
   */
  arms?(g: Game, f: MissionFailRef, st: QuestStage, s: StageData): boolean;
}

/** The vehicle a stage is about: the one named, the one it hands out or spawns, the one to steal, the one the player started in. */
export function missionVehicle(g: Game, f: MissionFailRef | null, st: QuestStage, s?: StageData): string {
  if (f?.ref && isVehicleId(g.spec, f.ref)) return f.ref;
  const given = st.begin?.find((a) => (a.do === "give_vehicle" || a.do === "spawn_vehicle") && isVehicleId(g.spec, a.ref));
  if (given && (given.do === "give_vehicle" || st.objective.ref === given.ref)) return given.ref;
  if (st.objective.type === "steal") return st.objective.ref;
  return s?.start.vehicle ?? "";
}

/** "the Courier Van", or "your vehicle" ("your mount") when the stage names none. */
const vehicleName = (g: Game, id: string) => (id ? definite(thingName(g.spec, id)) : `your ${rideWords(g).noun}`);

function factionName(g: Game, id: string): string {
  const f = g.spec.factions?.find((x) => x.id === id);
  return f ? definite(f.name) : "the enemy";
}

const regionWords = (g: Game, id: string) => placeInSentence(g.spec.regions.find((r) => r.id === id)?.name ?? "the area");

export const MISSION_FAILS_IMPL: Record<string, FailImpl> = {
  time_out: {
    text: () => "Finish before the time runs out",
    check: (_g, _f, _st, s) => (s.limit > 0 && s.t >= s.limit ? "Time ran out." : ""),
  },
  npc_dies: {
    text: (g, f) => `Keep ${npcName(knowledge(g), f.ref)} alive`,
    check: (g, f) => {
      const e = escortEntity(g, f.ref, false);
      return e && !e.alive ? `${capitalize(npcName(knowledge(g), f.ref))} was killed.` : "";
    },
  },
  target_escapes: {
    text: (g, f, st) => `Do not let ${definite(thingName(g.spec, f.ref || st.objective.ref))} get away`,
    check: (g, f, st, s) => {
      const ref = f.ref || st.objective.ref;
      const dest = destination(g, st.objective);
      const p = g.player;
      for (const e of tagged(g, s.quest)) {
        if (e.ref !== ref || !e.alive || missionDeps().wrecked(g, e)) continue;
        const far = Math.hypot(e.x - p.x, e.y - p.y) > MISSION.chaseEscape;
        const home = !!dest && dest.area === g.area.id && Math.hypot(e.x - dest.x, e.y - dest.y) <= MISSION.arriveRadius;
        if (far || home) return `${capitalize(definite(thingName(g.spec, ref)))} got away.`;
      }
      return "";
    },
    arms: (g, f, st, s) => {
      const ref = f.ref || st.objective.ref;
      // Armed once the chase has begun (objectives.ts: the target runs when the player comes near in a
      // vehicle, or hurts it): a target spawned just inside chaseEscape, or one still waiting for
      // the player to find a ride, must not "get away" the moment the player steps back from it.
      if (st.objective.type === "chase" && st.objective.ref === ref) return !!s.c.go;
      const p = g.player;
      return tagged(g, s.quest).some((e) => e.ref === ref && e.alive && Math.hypot(e.x - p.x, e.y - p.y) <= MISSION.chaseStart);
    },
  },
  vehicle_wrecked: {
    // A machine is wrecked; an animal (a mount) is hurt, and the words say so.
    text: (g, f, st, s) => {
      const id = missionVehicle(g, f, st, s);
      return rideWords(g, id).wreck ? `Do not wreck ${vehicleName(g, id)}` : `Keep ${vehicleName(g, id)} safe`;
    },
    check: (g, f, st, s) => {
      const id = missionVehicle(g, f, st, s);
      if (!id) return "";
      const why = `${capitalize(vehicleName(g, id))} ${rideWords(g, id).wreck ? "was wrecked" : "was hurt too badly"}.`;
      if (s.c.wreckedOwn) return why;
      for (const e of g.d.state.entities as Entity[]) {
        if (e.gone || e.kind !== "vehicle" || e.ref !== id || e.ai.owMission !== s.quest || e.ai.owStage !== s.stage) continue;
        if (missionDeps().wrecked(g, e)) return why;
      }
      return "";
    },
  },
  object_destroyed: {
    text: (g, f) => `Keep ${definite(g.spec.objects.find((o) => o.id === f.ref)?.name || "it")} in one piece`,
    check: (g, f) => {
      const name = definite(g.spec.objects.find((o) => o.id === f.ref)?.name || "it");
      for (const e of g.d.state.entities as Entity[]) if (e.kind === "object" && e.ref === f.ref && !e.alive) return `${capitalize(name)} was destroyed.`;
      for (const aid in g.d.areas) {
        const mem = g.d.areas[aid]!;
        for (const sp of g.world.areas[aid]?.spawns ?? []) if (sp.ref === f.ref && (mem.gone.includes(sp.uid) || mem.objs[sp.uid]?.broken)) return `${capitalize(name)} was destroyed.`;
      }
      return "";
    },
  },
  spotted: {
    text: (g, f) => `Do not let ${factionName(g, f.ref)} see you`,
    check: (g, f) => (missionDeps().seenBy(g, f.ref) ? `${capitalize(factionName(g, f.ref))} saw you.` : ""),
  },
  wanted: {
    text: (_g, f) => `Keep your wanted level under ${Math.max(1, f.n)} ${Math.max(1, f.n) === 1 ? "star" : "stars"}`,
    check: (g, f) => {
      const n = Math.max(1, f.n);
      return missionDeps().wanted(g) >= n ? `You reached ${n} wanted ${n === 1 ? "star" : "stars"}.` : "";
    },
  },
  left_vehicle: {
    text: (g, f, st, s) => {
      const id = missionVehicle(g, f, st, s);
      return `Stay ${rideWords(g, id).on} ${vehicleName(g, id)}`;
    },
    check: (g, f, st, s) => {
      const id = missionVehicle(g, f, st, s);
      const v = missionDeps().vehicle(g);
      const inIt = !!v && (!id || v.ref === id);
      if (inIt) {
        s.c.boarded = 1;
        s.outT = 0;
        return "";
      }
      if (!s.c.boarded) return "";
      s.outT += g.dt;
      return s.outT >= MISSION.leaveGrace ? `You left ${vehicleName(g, id)}.` : "";
    },
  },
  left_area: {
    text: (g, f) => `Stay ${inPlaceOf(g, f.ref)}`,
    check: (g, f) => (f.ref && currentRegion(g) !== f.ref ? `You left ${regionWords(g, f.ref)}.` : ""),
  },
};

function inPlaceOf(g: Game, region: string): string {
  const name = g.spec.regions.find((r) => r.id === region)?.name ?? "";
  if (!name) return "here";
  const p = placeInSentence(name);
  return /^(on|at|in) /.test(p) ? p : `in ${p}`;
}

/** Does dying (or an arrest) fail this stage? Timed stages and escorts do, and an escape under the escape rule (escape.ts). */
export function deathFails(st: QuestStage, s: StageData, g?: Game): boolean {
  return s.limit > 0 || st.objective.type === "escort" || (!!g && escapeHeld(g, st));
}

/** The fail conditions of a stage in plain words, the implicit ones included. */
export function failTexts(g: Game, st: QuestStage, s?: StageData): string[] {
  const out: string[] = [];
  const list = st.fail ?? [];
  for (const f of list) {
    const t = MISSION_FAILS_IMPL[f.kind]?.text(g, f, st, s);
    if (t && !out.includes(t)) out.push(t);
  }
  const timed = s ? s.limit > 0 : (st.timer ?? 0) > 0;
  if (timed && !list.some((f) => f.kind === "time_out")) out.push(MISSION_FAILS_IMPL.time_out!.text(g, { kind: "time_out", ref: "", n: 0 }, st));
  if (timed || st.objective.type === "escort") out.push("Do not get knocked out");
  else if (escapeHeld(g, st)) out.push(g.spec.open?.wanted ? "Do not get knocked out or arrested" : "Do not get knocked out");
  return out;
}

/**
 * The first fail condition that holds now, as the reason; "" while the stage is fine.
 *
 * A condition fails the stage only once it has been false during the stage (it is
 * "armed" then): one that already holds when the stage begins (a chase target spawned
 * out of reach, stars the player already had, an area the stage starts outside of, an
 * ally who died before) would otherwise fail it on its first tick, and again on every
 * retry, which is a softlock. Arming state lives in the stage counters, so a retry
 * starts unarmed, and so does a stage whose begin actions run again (their spawns
 * came back after the player left their area).
 */
export function checkFails(g: Game, st: QuestStage, s: StageData): string {
  const list = st.fail ?? [];
  for (let i = 0; i < list.length; i++) {
    const f = list[i]!;
    const impl = MISSION_FAILS_IMPL[f.kind];
    const why = impl?.check(g, f, st, s) ?? "";
    const key = `arm${i}`;
    if (!why) {
      if (impl?.arms?.(g, f, st, s) ?? true) s.c[key] = 1;
    } else if (s.c[key]) return why;
  }
  if (s.limit > 0 && s.t >= s.limit) return "Time ran out.";
  return "";
}
