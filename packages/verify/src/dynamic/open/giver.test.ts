import { describe, expect, it } from "vitest";
import { parseSpec, type GameSpec } from "@gen/spec";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import { buildWorld } from "@gen/worldgen";
import { missionPlan } from "../../open/plan";
import { walkIns } from "./giver";

const QUICK = 20;

function indoors(id: string): GameSpec {
  const raw = structuredClone(OPEN_FIXTURES[id]!) as GameSpec;
  const givers = new Set(raw.quests.map((q) => q.mission?.giver).filter(Boolean));
  for (const n of raw.npcs) {
    if (!givers.has(n.id)) continue;
    const lm = raw.regions.flatMap((r) => r.landmarks).find((l) => l.id === n.at);
    if (lm) lm.interior = true;
  }
  return parseSpec(raw);
}

describe.each(Object.keys(OPEN_FIXTURES))("%s: walking in to a giver", (id) => {
  it.each([1, 2, 3])("seed %i: every indoor giver's offer is reached from their front door within the limit", (seed) => {
    const spec = indoors(id);
    const plan = missionPlan(spec);
    const runs = walkIns(spec, buildWorld(spec, seed), seed, plan.missions);
    expect(runs.map((r) => r.giver).sort()).toEqual([...new Set(plan.missions.map((m) => m.giver).filter(Boolean))].sort());
    for (const r of runs) {
      const what = `${r.quest}: ${r.giver} in ${r.inside} took ${r.seconds.toFixed(1)}s`;
      expect(r.ok, what).toBe(true);
      expect(r.seconds, what).toBeLessThan(QUICK);
    }
  });
});
