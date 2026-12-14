/**
 * Issue #85: side missions and activities off the winning path get a start and are played (as warnings).
 */
import { describe, expect, it } from "vitest";
import { parseSpec } from "@gen/spec";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import { buildWorld } from "@gen/worldgen";
import { missionPlan } from "../../open/plan";
import { derivedSideStarts } from "./sides";
import { missionIssues, playMission } from "./playtest";

describe.each(Object.keys(OPEN_FIXTURES))("%s: side missions off the plan", (id) => {
  const spec = parseSpec(structuredClone(OPEN_FIXTURES[id]!));
  const plan = missionPlan(spec);

  it("every side mission and activity is on the plan or has a derived start after the quests it requires", () => {
    const { starts, none } = derivedSideStarts(spec, plan);
    expect(none).toEqual([]);
    const onPlan = new Set(plan.missions.map((m) => m.quest));
    for (const q of spec.quests) {
      if (!q.mission || q.mission.kind === "story" || q.mission.kind === "finale") continue;
      const s = starts.find((x) => x.quest === q.id);
      expect(onPlan.has(q.id) || !!s, q.id).toBe(true);
      for (const r of q.mission.requires) if (s && r.kind === "quest") expect(s.injection.quests?.[r.ref], `${q.id} requires ${r.ref}`).toBe(-1);
    }
  });

  it("the bot plays each derived start; a failure is a warning, never an error", () => {
    const { starts } = derivedSideStarts(spec, plan);
    const world = buildWorld(spec, 1);
    for (const s of starts) {
      const { run } = playMission(spec, world, 1, s);
      for (const i of missionIssues(spec, run)) expect(i.severity, `${s.quest}: ${i.message}`).toBe("warn");
      console.log(`${id} ${s.quest} (${s.kind}): ${run.outcome} in ${run.seconds}s${run.stuck ? `: ${run.stuck.note}` : ""}`);
    }
  }, 300_000);
});
