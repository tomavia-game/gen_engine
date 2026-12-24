import { describe, expect, it } from "vitest";
import type { Job, JobFailure } from "@gen/spec";
import { failureLine } from "./failure";

const failed = (failure?: JobFailure, error = "Something went wrong while making your game.") => ({ status: "failed" as Job["status"], error, ...(failure ? { failure } : {}) });
const f = (kind: JobFailure["kind"]): JobFailure => ({ stage: "repair", kind, error: "PipelineError", seconds: 583, codes: ["playtest.stuck"], status: 529 });

describe("failureLine", () => {
  it("gives one plain sentence per kind and never the raw fields", () => {
    const kinds: JobFailure["kind"][] = ["refused", "timeout", "model", "unproven", "engine", "storage", "internal"];
    const lines = kinds.map((k) => failureLine(failed(f(k)))!);
    expect(new Set(lines).size).toBe(kinds.length);
    for (const line of lines) {
      expect(line).toMatch(/[.]$/);
      for (const raw of ["PipelineError", "playtest.stuck", "529", "583", "repair"]) expect(line).not.toContain(raw);
    }
    expect(failureLine(failed(f("unproven")))).toMatch(/playtests could not finish it/);
    expect(failureLine(failed(f("timeout")))).toMatch(/Try again/);
  });

  it("falls back to the server's sentence without the field or for an unknown kind, and says nothing for a job that did not fail", () => {
    expect(failureLine(failed(undefined, "The server's sentence."))).toBe("The server's sentence.");
    expect(failureLine(failed({ ...f("internal"), kind: "new_kind" as never }, "The server's sentence."))).toBe("The server's sentence.");
    expect(failureLine({ status: "done", failure: f("internal") })).toBeUndefined();
  });

  it("shows the engine's own sentence when the failure has one, and a sentence for a code that has one", () => {
    const told = "We could not make the jumps in Pendulum Hall playable, so we stopped. Try again, or ask for a shorter or easier game.";
    expect(failureLine(failed({ ...f("unproven"), told: true }, told))).toBe(told);
    expect(failureLine(failed({ ...f("unproven"), codes: ["playtest.stuck", "choice.decides_nothing"] }))).toMatch(/final choice did not change how it ends/);
  });
});
