import { afterEach, describe, expect, it, vi } from "vitest";
import type { Job } from "@gen/spec";
import { handleMockApi } from "./mockApi";

const call = async (method: string, path: string, body?: unknown) => {
  const res = await handleMockApi(
    new Request(`http://x/api${path}`, { method, body: body ? JSON.stringify(body) : undefined, headers: { "content-type": "application/json" } }),
  );
  return { status: res.status, body: (await res.json()) as Record<string, unknown> };
};

afterEach(() => vi.useRealTimers());

describe("mock API", () => {
  it("walks a job from intake to a published game, waiting for shots", async () => {
    const created = await call("POST", "/jobs", { prompt: "A tiny knight climbs a frozen mountain" });
    const job = created.body.job as Job;
    expect(job.status).toBe("questions");
    expect(job.questions?.length).toBeGreaterThanOrEqual(2);
    expect(job.editToken).toBeTruthy();

    vi.useFakeTimers({ toFake: ["Date"] });
    const t0 = Date.now();
    await call("POST", `/jobs/${job.id}/start`, { answers: {} });

    vi.setSystemTime(t0 + 3_000);
    let j = (await call("GET", `/jobs/${job.id}`)).body.job as Job;
    expect(j.status).toBe("running");
    expect(j.reveal.title).toBeTruthy();

    vi.setSystemTime(t0 + 30_000);
    j = (await call("GET", `/jobs/${job.id}`)).body.job as Job;
    expect(j.status).toBe("needs_shots");
    expect(j.draftBundleUrl).toMatch(/bundles/);

    await call("POST", `/jobs/${job.id}/shots`, { shots: [] });
    vi.setSystemTime(t0 + 40_000);
    j = (await call("GET", `/jobs/${job.id}`)).body.job as Job;
    expect(j.status).toBe("done");
    expect(j.pct).toBe(100);

    const game = (await call("GET", `/games/${j.gameId}`)).body.game as { published: boolean };
    expect(game.published).toBe(false);
    expect((await call("POST", `/games/${j.gameId}/publish`, { editToken: "nope" })).status).toBe(403);
    const pub = await call("POST", `/games/${j.gameId}/publish`, { editToken: job.editToken });
    expect((pub.body.game as { published: boolean }).published).toBe(true);
  });

  it("refuses kindly at intake", async () => {
    const j = (await call("POST", "/jobs", { prompt: "please [refuse] this one" })).body.job as Job;
    expect(j.status).toBe("failed");
    expect(j.error).toBeTruthy();
  });
});
