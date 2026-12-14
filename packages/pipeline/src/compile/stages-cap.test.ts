/**
 * QUEST_STAGES_MAX (16, @gen/spec) is room for stages compile writes itself; a model still gets at most
 * eight per quest. The cut is in compile (`AUTHORED_STAGES_MAX`, where authored stages are mapped):
 * the authoring schema sets no count, and before the bound moved the spec's max(8) was never reached
 * because compile had already cut to eight.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { QUEST_STAGES_MAX } from "@gen/spec";
import { compile, AUTHORED_STAGES_MAX, type Authoring } from "./compile";

function authored(): Authoring {
  const j = JSON.parse(readFileSync(path.join(__dirname, "fixtures/detective-evidence.sections.json"), "utf8"));
  return { seed: j.seed, axes: j.axes, ...j.sections };
}

describe("a model-written quest keeps at most eight stages", () => {
  it("eleven authored stages compile to the first eight, as before the spec bound moved", () => {
    expect(AUTHORED_STAGES_MAX).toBe(8);
    expect(QUEST_STAGES_MAX).toBeGreaterThan(AUTHORED_STAGES_MAX);
    const a = authored();
    const sk = a.skeleton as unknown as { quests: { id: string; stages: { text: string; objective: { type: string; ref: string; to: string; n: number }; then: unknown[] }[] }[] };
    const side = { id: "long_errand", title: "Run the hotel errands", desc: "", main: false, auto: true, rewards: [], next: "",
      stages: Array.from({ length: 11 }, (_, i) => ({ text: `Talk to Mrs. Crane (${i + 1})`, objective: { type: "talk", ref: "mrs_crane", to: "", n: 1 }, then: [] })) };
    sk.quests.push(side as unknown as (typeof sk.quests)[number]);
    const r = compile(a);
    expect(r.spec.quests.find((q) => q.id === "long_errand")!.stages.length).toBe(AUTHORED_STAGES_MAX);
  });
});
