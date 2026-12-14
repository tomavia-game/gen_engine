/**
 * A defeat stage whose boss is held back until the last wave (#68) is replayed from its own start as the game
 * reaches it: after the waves. The snapshot carries no wave memory, so the injection brings the boss in.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { parseSpec, type GameSpec } from "@gen/spec";
import { buildWorld } from "@gen/worldgen";
import { checkStages, heldBossAt } from "./inject";

function pumpkinWatch(): GameSpec {
  const file = path.join(__dirname, "../../../../docs/study/2026-12-14/bundles/pumpkin-watch.json");
  return parseSpec((JSON.parse(readFileSync(file, "utf8")) as { spec: unknown }).spec);
}

describe("inject: the stage of a boss held for the waves", () => {
  it("brings the held boss in for the defeat stage, and the stage completes from its start", () => {
    const spec = pumpkinWatch();
    const world = buildWorld(spec, spec.meta.seed);
    const defeat = spec.quests[0]!.stages[3]!.objective;
    const at = { area: "pumpkin_field", anchor: "waves", quests: { guard_the_field: 3 } };
    expect(heldBossAt(spec, world, defeat, at)).toEqual({ bossPhase: { ref: "harvest_moon_stag", phase: 0 } });
    // Not for a stage that is not a defeat, nor outside the boss's area.
    expect(heldBossAt(spec, world, spec.quests[0]!.stages[1]!.objective, at)).toEqual({});
    const r = checkStages(spec, world, spec.meta.seed, { flags: new Set(), steps: [] }, [{ quest: "guard_the_field", stage: 3, at, seconds: 0 }]);
    expect(r.checks.map((c) => `${c.what}: ${c.pass} ${c.note}`)).toEqual(["guard_the_field stage 4: true "]);
  }, 60_000);
});
