/**
 * The stage rule (docs/OPENWORLD.md, "Missions", "What counts in a mission stage"): in an open
 * world a mission stage asks for its act after it begins. A `talk` counts only for a
 * conversation with that person that starts during the stage; a `reach` only while the player
 * is there (being there already when the stage begins counts: they are there). Without the rule
 * both read whole-game memory (`g.d.talked`, `g.d.landmarksSeen`), so a mission that revisits
 * its giver or a place passed every such stage in the tick it began.
 *
 * Regional quests and quests without `mission` keep that memory. So does a stage whose record
 * was saved before the rule existed: the record carries the mark `c.since` from its begin on,
 * and a record without it is played to the old rule.
 */
import type { Objective } from "@gen/spec";
import type { QuestData } from "../../data";
import type { Game } from "../../game";
import { atLandmark } from "../../logic";
import { OBJECTIVE_IMPLS, type ObjectiveImpl } from "../../logic/quests";
import { currentRegion } from "../core";
import { questDef, stageOf, type StageData } from "./data";

/** Mark a new stage record of a mission as played to the stage rule. */
export function markSince(g: Game, s: StageData): void {
  if (g.spec.open && questDef(g, s.quest)?.mission) s.c.since = 1;
}

/**
 * How a quest's current stage counts acts: its stage record (the stage rule), "wait" (a
 * mission stage whose record the mission system has not made yet, as for a stage set by state
 * injection: nothing counts until it has) or "ever" (whole-game memory).
 */
export function stageRule(g: Game, q: QuestData): StageData | "wait" | "ever" {
  if (!g.spec.open || !questDef(g, q.id)?.mission) return "ever";
  const s = stageOf(g, q.id);
  if (!s) return "wait";
  return s.c.since ? s : "ever";
}

/** Is the player in region (district) `ref` or at landmark `ref` now? */
export function hereNow(g: Game, ref: string): boolean {
  if (!ref || !g.area) return false;
  // currentRegion is the district under the player in the open area, else the area's own region.
  return currentRegion(g) === ref || atLandmark(g, ref);
}

/** The interact signal of a conversation: a talk stage's person counts from now on. */
export function noteTalk(s: StageData, o: Objective, type: string, ref: string): void {
  if (type === "interact" && o.type === "talk" && ref && ref === o.ref) s.c.talked = 1;
}

/** Wrap talk and reach (after the district wrapper, which open/core registered first). */
export function registerStageRule(): void {
  for (const id of ["talk", "reach"] as const) {
    const base = OBJECTIVE_IMPLS[id]!;
    if ((base as { owSince?: boolean }).owSince) continue;
    const wrapped: ObjectiveImpl & { owSince: boolean } = {
      ...base,
      owSince: true,
      progress: (g, o, q) => {
        const r = stageRule(g, q);
        if (r === "ever") return base.progress(g, o, q);
        if (r === "wait") return 0;
        if (id === "talk") return r.c.talked ? 1 : 0;
        return hereNow(g, o.ref) ? 1 : 0;
      },
    };
    OBJECTIVE_IMPLS[id] = wrapped;
  }
}
