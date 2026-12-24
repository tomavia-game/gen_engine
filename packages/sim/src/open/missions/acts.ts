import type { Objective } from "@gen/spec";
import type { QuestData } from "../../data";
import type { Game } from "../../game";
import { atLandmark } from "../../logic";
import { OBJECTIVE_IMPLS, type ObjectiveImpl } from "../../logic/quests";
import { currentRegion } from "../core";
import { questDef, stageOf, type StageData } from "./data";

export function markSince(g: Game, s: StageData): void {
  if (g.spec.open && questDef(g, s.quest)?.mission) s.c.since = 1;
}

export function stageRule(g: Game, q: QuestData): StageData | "wait" | "ever" {
  if (!g.spec.open || !questDef(g, q.id)?.mission) return "ever";
  const s = stageOf(g, q.id);
  if (!s) return "wait";
  return s.c.since ? s : "ever";
}

export function hereNow(g: Game, ref: string): boolean {
  if (!ref || !g.area) return false;
  return currentRegion(g) === ref || atLandmark(g, ref);
}

export function noteTalk(s: StageData, o: Objective, type: string, ref: string): void {
  if (type === "interact" && o.type === "talk" && ref && ref === o.ref) s.c.talked = 1;
}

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
