/**
 * The screenshot wait of the visual check (jobs/host.ts requestShots): SHOTS_WAIT_MS without
 * a sign of the client, up to SHOTS_SLOW_WAIT_MS from the request once the client has posted
 * /shots/started. Small configured numbers stand in for 25 s and 90 s.
 */
import { shotsWaitLeft } from "./jobs/host";
import { describe, expect, it } from "vitest";
import { SHOTS_LIMITS, type Job } from "@gen/spec";
import { loadConfig } from "./config";
import { visualCheckOf, visualLogLine } from "./jobs/run";
import { LocalStorage } from "./storage";
import { makeTestServer, pollJob, req } from "./testing";

const SHOT = "data:image/webp;base64,UklGRhoAAABXRUJQVlA4TA0AAAAvAAAAEAcQERGIiP4HAA==";
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function startJob(handler: ReturnType<typeof makeTestServer>["handler"]): Promise<Job> {
  const { job } = (await (await handler(req("POST", "/api/jobs", { prompt: "knight climbs a frozen mountain" }))).json()) as { job: Job };
  await handler(req("POST", `/api/jobs/${job.id}/start`, {}));
  return job;
}

const finished = (j: Job) => j.status === "done" || j.status === "failed";
const verifyNote = (j: Job) => j.stages.find((s) => s.id === "verify")?.note;

describe("screenshot wait", () => {
  it("defaults to the shared limits, and the environment overrides them", () => {
    const def = loadConfig({ STORAGE: "local" });
    expect(def.shotsWaitMs).toBe(SHOTS_LIMITS.waitMs);
    expect(def.shotsSlowWaitMs).toBe(SHOTS_LIMITS.slowWaitMs);
    expect(SHOTS_LIMITS).toEqual({ waitMs: 25_000, slowWaitMs: 90_000 });
    const env = loadConfig({ STORAGE: "local", SHOTS_WAIT_MS: "100", SHOTS_SLOW_WAIT_MS: "200" });
    expect([env.shotsWaitMs, env.shotsSlowWaitMs]).toEqual([100, 200]);
  });

  it("without the started mark waits only SHOTS_WAIT_MS", async () => {
    const { handler, deps } = makeTestServer({ SHOTS_WAIT_MS: "50", SHOTS_SLOW_WAIT_MS: "4000" });
    const job = await startJob(handler);
    await pollJob(handler, job.id, (j) => j.status === "needs_shots");
    const t0 = Date.now();
    const done = await pollJob(handler, job.id, finished);
    expect(Date.now() - t0).toBeLessThan(2000);
    expect(done.status).toBe("done");
    expect(verifyNote(done)).toBe("Visual check skipped");
    expect(await deps.storage.getShotsStarted(job.id)).toBe(false);
  });

  it("with the mark keeps waiting past SHOTS_WAIT_MS, and a late upload reaches the pipeline", async () => {
    const { handler, deps } = makeTestServer({ SHOTS_WAIT_MS: "50", SHOTS_SLOW_WAIT_MS: "4000" });
    const job = await startJob(handler);
    await pollJob(handler, job.id, (j) => j.status === "needs_shots");
    // Any body is ignored: the route takes no text.
    const started = await handler(req("POST", `/api/jobs/${job.id}/shots/started`, { note: "ignored" }));
    expect(started.status).toBe(200);
    expect(((await started.json()) as { job: Job }).job.status).toBe("needs_shots");
    await sleep(400); // eight times SHOTS_WAIT_MS
    const waiting = (await (await handler(req("GET", `/api/jobs/${job.id}`))).json()) as { job: Job };
    expect(waiting.job.status).toBe("needs_shots");
    const up = await handler(req("POST", `/api/jobs/${job.id}/shots`, { shots: [{ label: "start", dataUrl: SHOT }] }));
    expect(up.status).toBe(200);
    const done = await pollJob(handler, job.id, finished);
    expect(done.status).toBe("done");
    expect(verifyNote(done)).toBe("1 screenshots judged");
    // The mark is cleared with the shots.
    expect(await deps.storage.getShotsStarted(job.id)).toBe(false);
    expect(await deps.storage.getShots(job.id)).toBeNull();
  });

  it("the wait rule itself, with no clock: the short wait without the mark, the long one with it", () => {
    const cfg = { shotsWaitMs: 20, shotsSlowWaitMs: 300 };
    expect(shotsWaitLeft(cfg, false, 0)).toBe(20);
    expect(shotsWaitLeft(cfg, false, 20)).toBe(0);
    expect(shotsWaitLeft(cfg, false, 150)).toBeLessThan(0);
    expect(shotsWaitLeft(cfg, true, 150)).toBe(150);
    expect(shotsWaitLeft(cfg, true, 300)).toBe(0);
    // A slow wait configured shorter than the short one never cuts the short one.
    expect(shotsWaitLeft({ shotsWaitMs: 500, shotsSlowWaitMs: 100 }, true, 200)).toBe(300);
  });

  it("with the mark gives up at SHOTS_SLOW_WAIT_MS and clears the mark", async () => {
    // Wide windows so a loaded machine cannot blur them: the mark must arrive within the first second (or the
    // POST below is a 409), and then the job ends three seconds after the request. Without the mark it would end
    // at most one second after `t0`; with it, at least two. Nothing here depends on a few milliseconds.
    const { handler, deps } = makeTestServer({ SHOTS_WAIT_MS: "1000", SHOTS_SLOW_WAIT_MS: "3000" });
    const job = await startJob(handler);
    await pollJob(handler, job.id, (j) => j.status === "needs_shots");
    const t0 = Date.now();
    expect((await handler(req("POST", `/api/jobs/${job.id}/shots/started`))).status).toBe(200);
    const done = await pollJob(handler, job.id, finished);
    expect(Date.now() - t0).toBeGreaterThanOrEqual(1500);
    expect(done.status).toBe("done");
    expect(verifyNote(done)).toBe("Visual check skipped");
    expect(await deps.storage.getShotsStarted(job.id)).toBe(false);
    // The job no longer waits: both routes refuse.
    expect((await handler(req("POST", `/api/jobs/${job.id}/shots`, { shots: [{ label: "x", dataUrl: SHOT }] }))).status).toBe(409);
    expect((await handler(req("POST", `/api/jobs/${job.id}/shots/started`))).status).toBe(409);
  });

  it("refuses the started mark for a job that is not waiting for screenshots", async () => {
    const { handler } = makeTestServer();
    const { job } = (await (await handler(req("POST", "/api/jobs", { prompt: "lantern fox" }))).json()) as { job: Job };
    const res = await handler(req("POST", `/api/jobs/${job.id}/shots/started`));
    expect(res.status).toBe(409);
    expect((await handler(req("POST", "/api/jobs/nope/shots/started"))).status).toBe(404);
    expect((await handler(req("GET", `/api/jobs/${job.id}/shots/started`))).status).toBe(405);
    expect((await handler(req("POST", `/api/jobs/${job.id}/shots/other`))).status).toBe(404);
  });

  it("local storage clears the mark with the shots", async () => {
    const { deps } = makeTestServer();
    const storage = deps.storage as LocalStorage;
    expect(await storage.getShotsStarted("j1")).toBe(false);
    await storage.putShotsStarted("j1");
    expect(await storage.getShotsStarted("j1")).toBe(true);
    expect(await storage.getShots("j1")).toBeNull();
    await storage.deleteShots("j1");
    expect(await storage.getShotsStarted("j1")).toBe(false);
  });
});

describe("visualCheckOf: the job says whether the last look ran (issue #185)", () => {
  const note = (message: string) => [{ code: "pipeline.note", message }];
  it("ran when no skip was noted; else why, as one of four fixed words and nothing of the detail", () => {
    expect(visualCheckOf([])).toEqual({ ran: true });
    expect(visualCheckOf(note("visual check skipped: client did not answer in time"))).toEqual({ ran: false, skipped: "late" });
    expect(visualCheckOf(note("visual check skipped: no screenshots"))).toEqual({ ran: false, skipped: "none" });
    expect(visualCheckOf(note("visual check skipped: screenshots unreadable"))).toEqual({ ran: false, skipped: "none" });
    expect(visualCheckOf(note("visual check skipped: behind schedule"))).toEqual({ ran: false, skipped: "behind" });
    expect(visualCheckOf(note("visual check skipped: vision model failed: 500 upstream said <secret>"))).toEqual({ ran: false, skipped: "model" });
    // Another note is not a skip.
    expect(visualCheckOf(note("references: mode art; 0 cards read"))).toEqual({ ran: true });
  });
});

describe("visualLogLine", () => {
  it("names the fixed reason of a skipped check, or says it ran", () => {
    const note = (message: string) => [{ code: "pipeline.note", message }];
    expect(visualLogLine([])).toBe("[visual] ran");
    expect(visualLogLine(note("visual check skipped: no screenshots"))).toBe("[visual] skipped: no screenshots");
    expect(visualLogLine(note("visual check skipped: behind schedule"))).toBe("[visual] skipped: behind schedule");
    expect(visualLogLine(note("visual check skipped: vision model failed: 500 upstream"))).toBe("[visual] skipped: vision model failed");
  });
});
