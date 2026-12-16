import { describe, expect, it } from "vitest";
import { JobHost } from "./host";
import { makeTestServer } from "../testing";
import type { StoredJob } from "../storage/types";

describe("stage times across invocations (#236)", () => {
  it("keeps the time a stage took before the plan review when the build passes through it again", async () => {
    const { deps } = makeTestServer();
    // The plan was written in an earlier invocation: "brief" already took nine minutes.
    const job = { id: "job1", status: "running", pct: 8, reveal: {}, cost: undefined, stages: [{ id: "brief", label: "Designing the game", status: "done", ms: 553_278 }, { id: "skeleton", label: "Laying out", status: "pending" }] } as unknown as StoredJob;
    const host = new JobHost(deps, job, "game1");
    await host.progress({ stage: "brief", status: "running", pct: 8 });
    await host.progress({ stage: "brief", status: "done", pct: 9 });
    const brief = host.job.stages.find((s) => s.id === "brief")!;
    expect(brief.ms).toBeGreaterThanOrEqual(553_278);
    expect(brief.ms).toBeLessThan(553_278 + 5_000);
    // A stage first run in this invocation is timed from its own start.
    await host.progress({ stage: "skeleton", status: "running", pct: 10 });
    await host.progress({ stage: "skeleton", status: "done", pct: 12 });
    expect(host.job.stages.find((s) => s.id === "skeleton")!.ms).toBeLessThan(5_000);
  });
});
