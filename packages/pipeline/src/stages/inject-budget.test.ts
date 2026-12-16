/** An injection check skipped for lack of time (inject.budget, info) neither blocks nor changes the verdict. */
import { describe, expect, it } from "vitest";
import type { VerifyReport } from "@gen/spec";
import { blocking, verdict } from "./fixes";

describe("inject.budget", () => {
  it("a report whose only issue is inject.budget ships, and blocks nothing", () => {
    const report = {
      ok: true,
      issues: [{ code: "inject.budget", severity: "info", path: "", message: "14 of 14 injection checks were not run for lack of time (kinds: gated door 3, quest stage 11)." }],
      checklist: [{ id: "inject", pass: true, note: "0/0 injection checks passed; 14 of 14 injection checks were not run for lack of time (kinds: gated door 3, quest stage 11)" }],
      playtests: [{ skill: "mid", outcome: "won", seconds: 60 }],
    } as unknown as VerifyReport;
    expect(blocking(report)).toEqual([]);
    expect(verdict(report).pass).toBe(true);
  });
});
