/**
 * #8: the notice intake writes for a kind of game the engine cannot make yet (IntakeOutput.notice)
 * is stored on the job, so the design sheet shows it before anything is built.
 */
import { describe, expect, it } from "vitest";
import type { Job } from "@gen/spec";
import { makeTestServer, req } from "./testing";
import { fakePipeline, type PipelineImpl } from "./pipeline";

const NOTICE = 'We can\'t make tower defense yet: there is no placing and upgrading towers along a path. The closest we can make is "Survivor arena". Pick it below or change your idea.';

function withNotice(notice: string | undefined): PipelineImpl {
  return {
    ...fakePipeline,
    runIntake: async (prompt, host) => ({ ...(await fakePipeline.runIntake(prompt, host)), ...(notice ? { notice } : {}) }),
  };
}

async function create(pipeline: PipelineImpl): Promise<Job> {
  const { handler } = makeTestServer({}, { pipeline });
  const res = await handler(req("POST", "/api/jobs", { prompt: "a tower defense game with robot waves" }));
  expect(res.status).toBe(201);
  return ((await res.json()) as { job: Job }).job;
}

describe("the intake notice (#8)", () => {
  it("is on the job the design sheet reads, before the build starts", async () => {
    const job = await create(withNotice(NOTICE));
    expect(job.status).toBe("questions");
    expect(job.notice).toBe(NOTICE);
  });

  it("is absent when intake has nothing to say", async () => {
    const job = await create(withNotice(undefined));
    expect(job.notice).toBeUndefined();
  });
});
