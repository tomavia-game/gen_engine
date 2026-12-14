import { describe, expect, it } from "vitest";
import type { HumanReport, PipelineOutput } from "@gen/spec";
import { humanLogLine, playtestOf } from "./run";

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

describe("the human stage's log line", () => {
  it("says the difficulty, the profile, the verdict, the cost and each boss, or that there was none", () => {
    const h = { ...human, verdict: "ok", ms: 4200, bosses: [{ ref: "owl", verdict: "ok", tries: 2 }, { ref: "stag", verdict: "hard", tries: 5 }] } as unknown as HumanReport;
    expect(humanLogLine(out({ human: h }))).toBe("[human] relaxed newcomer ok ms=4200 owl:ok@try2 stag:hard@try5");
    expect(humanLogLine(out({}))).toBe("[human] none");
  });
});
