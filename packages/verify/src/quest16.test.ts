/**
 * A quest of QUEST_STAGES_MAX (16) stages in the engine: the guide and the quest's instruction at its
 * last two stages. The spec is the detective evidence record compiled with its questioning and padded to
 * sixteen (written by packages/pipeline/src/compile/sixteen.ts; a pipeline test checks it is current).
 * The "Then" line (GuideView.after) is filled for open worlds only, so a regional quest has none.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseSpec, QUEST_STAGES_MAX } from "@gen/spec";
import { Game } from "@gen/sim";
import { completeStage } from "@gen/sim/logic/quests";
import { run } from "@gen/sim/testing";
import { buildWorld } from "@gen/worldgen";

const spec = parseSpec(JSON.parse(readFileSync(new URL("./fixtures/detective-16.spec.json", import.meta.url), "utf8")));
const q = spec.quests.find((x) => x.id === spec.win.ref)!;

describe("the guide on a quest of sixteen stages", () => {
  it("stage 15 sends the player to the Long Table and stage 16 to the accusation, with no Then line", () => {
    expect(q.stages.length).toBe(QUEST_STAGES_MAX);
    const g = new Game({ spec, world: buildWorld(spec, spec.meta.seed), seed: spec.meta.seed, autostart: true });
    for (let i = 0; i < 600 && g.d.state.mode !== "playing"; i++) run(g, 1);
    const data = () => g.d.quests.find((x) => x.id === q.id)!;
    while (data().stage < 14) completeStage(g, q.id);
    expect(data().stage).toBe(14);
    run(g, 30);
    expect(q.stages[14]!.objective).toMatchObject({ type: "reach", ref: "long_table" });
    expect(g.state.quests.find((x) => x.id === q.id)!.instruction).toMatch(/Long Table/);
    // The guide names the stage itself, or a step on the way to it with its reason (a detour).
    { const gd = g.state.guide!; expect(new RegExp("Long Table").test(gd.instruction) || gd.reason.length > 0, `${gd.instruction} / ${gd.reason}`).toBe(true); }
    expect(g.state.guide!.after ?? []).toEqual([]);
    completeStage(g, q.id);
    expect(data().stage).toBe(15);
    run(g, 30);
    expect(q.stages[15]!.objective.type).toBe("choice");
    expect(g.state.quests.find((x) => x.id === q.id)!.instruction).toMatch(/Mrs\. Crane/);
    // The guide names the stage itself, or a step on the way to it with its reason (a detour).
    { const gd = g.state.guide!; expect(new RegExp("Mrs\. Crane").test(gd.instruction) || gd.reason.length > 0, `${gd.instruction} / ${gd.reason}`).toBe(true); }
    expect(g.state.guide!.after ?? []).toEqual([]);
  });
});
