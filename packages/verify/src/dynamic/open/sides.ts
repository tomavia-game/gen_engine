import type { GameSpec } from "@gen/spec";
import type { MissionPlan, MissionStart } from "../../open/plan";

export interface DerivedStarts {
  starts: MissionStart[];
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
