/**
 * Registers missions: the OpenSystem, the ten objective types, the fail conditions, the
 * `mission_failed` trigger, the `fail_quest` action, the `race_gate` object, fair placement of
 * `spawn_enemy` foes on the open map (spawns.ts), and the
 * guide's describers and targeters for the new objectives (with the open-world guide:
 * district crossings, tool, rep and vehicle gates, mining and crafting as item sources).
 */
import type { Action } from "@gen/spec";
import type { Game } from "../../game";
import { registerOpenGuide } from "../../guide/open";
import { STAGE_RULES } from "../../guide/registry";
import { sentence } from "../../guide/words";
import { ACTION_IMPLS, TRIGGER_IMPLS } from "../../logic";
import { OBJECTIVE_IMPLS } from "../../logic/quests";
import { OBJECT_IMPLS } from "../../objects";
import { MISSION_FAIL_IMPLS } from "../impls";
import { registerOpenSystem } from "../systems";
import { freshCount, registerStageRule } from "./acts";
import { connectVehicles } from "./connect";
import { registerMissionGuides } from "./describe";
import { MISSION_FAILS_IMPL } from "./fails";
import { MISSION_OBJECTIVES } from "./objectives";
import { RACE_GATE } from "./race";
import { registerFairSpawns } from "./spawns";
import { failStage } from "./stages";
import { missionSystem } from "./system";

registerOpenSystem(missionSystem);
Object.assign(OBJECTIVE_IMPLS, MISSION_OBJECTIVES);
registerStageRule();
STAGE_RULES.fresh = freshCount;
Object.assign(MISSION_FAIL_IMPLS, MISSION_FAILS_IMPL);
Object.assign(OBJECT_IMPLS, { race_gate: RACE_GATE });
Object.assign(TRIGGER_IMPLS, { mission_failed: {} });
Object.assign(ACTION_IMPLS, {
  /** Fail the current stage of an active quest; the player may retry it. */
  fail_quest: (g: Game, a: Action) => {
    if (!g.spec.open) return;
    const q = g.d.quests.find((x) => x.id === a.ref);
    if (q?.state !== "active") return;
    failStage(g, q.id, a.text ? sentence(a.text) : "The job went wrong.");
  },
});
connectVehicles();
registerFairSpawns();
registerOpenGuide();
registerMissionGuides();
