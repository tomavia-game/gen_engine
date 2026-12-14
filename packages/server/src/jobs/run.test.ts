import { describe, expect, it } from "vitest";
import type { HumanReport, PipelineOutput } from "@gen/spec";
import { playtestOf } from "./run";

const human = { version: 1, difficulty: "relaxed", profile: "newcomer", line: "Playtested for a relaxed game: our new player beat the boss on try 1." } as HumanReport;
const out = (report: Partial<PipelineOutput["report"]>, bundle: Partial<PipelineOutput["bundle"]> = {}) =>
  ({ report: { ok: true, issues: [], playtests: [], balance: {}, checklist: [], ms: 1, ...report }, bundle }) as Pick<PipelineOutput, "report" | "bundle">;

describe("the playtest line on the job", () => {
  it("is the human report's own sentence and difficulty", () => {
    expect(playtestOf(out({ human }))).toEqual({ difficulty: "relaxed", line: human.line });
    expect(playtestOf(out({}, { human }))).toEqual({ difficulty: "relaxed", line: human.line });
  });

  it("is absent when the human stage did not run or wrote no sentence", () => {
    expect(playtestOf(out({}))).toBeUndefined();
    expect(playtestOf(out({ human: { ...human, line: "  " } }))).toBeUndefined();
  });
});
