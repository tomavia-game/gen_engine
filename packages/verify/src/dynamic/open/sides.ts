/**
 * Starts for the side missions and activities the plan does not reach (issue #85).
 *
 * The mission plan follows the solver's winning path, so it holds a start for a side mission or
 * an activity only when that path happens to take it; the rest shipped unplayed (Woolwind's
 * "Tamsin's Bun Run" failed for every player-like run, and no build saw it). Their start is
 * derived, as the study's harness did: the planned start of the first story mission whose state
 * already holds every quest the side mission requires, with those quests done. A giver offers its
 * story mission before a side mission, so a state where the giver has no story mission to offer is
 * preferred. Runs from these starts are warnings when they fail (missionIssues: not story).
 */
import type { GameSpec } from "@gen/spec";
import type { MissionPlan, MissionStart } from "../../open/plan";

export interface DerivedStarts {
  starts: MissionStart[];
  /** Side missions with no story state to start from. */
  none: string[];
}

export function derivedSideStarts(spec: GameSpec, plan: MissionPlan): DerivedStarts {
  const onPlan = new Set(plan.missions.map((m) => m.quest));
  const story = plan.missions.filter((m) => m.kind === "story" || m.kind === "finale");
  const starts: MissionStart[] = [];
  const none: string[] = [];
  for (const q of spec.quests) {
    const ms = q.mission;
    if (!ms || onPlan.has(q.id) || ms.kind === "story" || ms.kind === "finale") continue;
    const need = ms.requires.filter((g) => g.kind === "quest").map((g) => g.ref);
    const who = ms.giver || ms.at;
    const eligible = story.filter((m) => need.every((r) => m.questsDone.includes(r)));
    const base = eligible.find((m) => (m.giver || m.at) !== who) ?? eligible[0];
    if (!base) {
      none.push(q.id);
      continue;
    }
    const quests = { ...(base.injection.quests ?? {}) };
    for (const r of need) quests[r] = -1;
    starts.push({ ...base, quest: q.id, kind: ms.kind, giver: ms.giver, at: ms.at, order: plan.missions.length + starts.length, injection: { ...base.injection, quests } });
  }
  return { starts, none };
}
