import { describe, expect, it } from "vitest";
import { existsSync } from "node:fs";
import { join } from "node:path";
import type { Job } from "@gen/spec";
import { makeTestServer, pollJob, req } from "../testing";
import { UNPROVEN_MESSAGE } from "./failure";
import { capRecord, failureDetail, RECORD_MAX_BYTES, type StoredBuildRecord } from "./record";

async function run(prompt: string, env: Record<string, string> = {}) {
  const t = makeTestServer({ SHOTS_WAIT_MS: "0", ...env });
  const { job } = (await (await t.handler(req("POST", "/api/jobs", { prompt }))).json()) as { job: Job };
  await t.handler(req("POST", `/api/jobs/${job.id}/start`, {}));
  const end = await pollJob(t.handler, job.id, (j) => j.status === "done" || j.status === "failed");
  // The record is written right after the job's last update.
  let raw: string | null = null;
  for (let i = 0; i < 50 && !raw; i++) (raw = await t.deps.storage.getBuildRecord(job.id)) || (await new Promise((r) => setTimeout(r, 10)));
  return { ...t, end, raw };
}

describe("the build record (issue #47)", () => {
  it("a finished job keeps its record: the report, the repair rounds, the notes and the game as written", async () => {
    const { end, raw } = await run("knight climbs a frozen mountain");
    expect(end.status).toBe("done");
    const rec = JSON.parse(raw!) as StoredBuildRecord;
    expect(rec).toMatchObject({ v: 1, jobId: end.id, gameId: end.gameId, outcome: "done" });
    expect(rec.pipeline?.report?.ok).toBe(true);
    expect(rec.pipeline?.repair).toEqual({ rounds: 0 });
    // No page sent pictures in this test, so the last look did not happen, and the job says so (issue #185).
    expect(end.visualCheck).toEqual({ ran: false, skipped: "none" });
    expect(rec.pipeline?.notes).toEqual(["fake pipeline: fixture game", "references: mode art; 0 cards read, 0 compared; the library is empty"]);
    expect(rec.pipeline?.sections).toEqual({ brief: { title: "Emberwake" } });
    // Not on the job the creator reads.
    expect(JSON.stringify(end)).not.toMatch(/fake pipeline: fixture game/);
  });

  it("a failed job keeps what its error carried: the ladder, the blocking issues and the game as written", async () => {
    const orig = console.error;
    console.error = () => {};
    try {
      const { end, raw } = await run("an unplayable tower");
      expect(end.status).toBe("failed");
      expect(end.failure).toMatchObject({ kind: "unproven", codes: ["playtest.softlock"] });
      // No sentence of the engine's own for this failure: the creator still reads that the game could not be
      // made playable and what to try, never that "something went wrong" (issue #171). `told` marks only the specific sentence.
      expect(end.error).toBe(UNPROVEN_MESSAGE);
      expect(end.failure!.told).toBeUndefined();
      const rec = JSON.parse(raw!) as StoredBuildRecord;
      expect(rec).toMatchObject({ jobId: end.id, outcome: "failed", failure: { kind: "unproven" } });
      expect(rec.pipeline).toMatchObject({
        issues: ["playtest.softlock regions[1]: the bot could not reach the exit"],
        repair: { ladder: { path: "failed", steps: ["trim", "open"] } },
        notes: ["simplified to make it playable: side quests cut"],
        sections: { brief: { title: expect.any(String) } },
      });
    } finally {
      console.error = orig;
    }
  });

  it("a crash with no detail still leaves a record of where and why", async () => {
    const orig = console.error;
    console.error = () => {};
    try {
      const { end, raw } = await run("this game will explode");
      const rec = JSON.parse(raw!) as StoredBuildRecord;
      expect(rec).toMatchObject({ outcome: "failed", failure: { kind: "internal", stage: end.failure!.stage } });
      expect(rec.pipeline).toBeUndefined();
    } finally {
      console.error = orig;
    }
  });

  it("is never served: not through /api/files and not under the public files", async () => {
    const { end, handler, dataDir } = await run("knight climbs a frozen mountain");
    for (const path of [`builds/${end.id}.json`, `../db/builds/${end.id}.json`, `..%2Fdb%2Fbuilds%2F${end.id}.json`, `db/builds/${end.id}.json`]) {
      const res = await handler(req("GET", `/api/files/${path}`));
      expect(res.status, path).not.toBe(200);
    }
    expect(existsSync(join(dataDir, "db", "builds", `${end.id}.json`))).toBe(true);
    expect(existsSync(join(dataDir, "files", "builds"))).toBe(false);
  });

  it("is capped: the largest parts go first, the identity and the notes stay", () => {
    const big = "x".repeat(300_000);
    const rec: StoredBuildRecord = {
      v: 1, jobId: "j1", outcome: "failed", at: "2026-12-14T00:00:00Z", seconds: 600,
      pipeline: { notes: ["kept"], sections: { brief: big }, spec: { regions: big }, issues: ["a.b x: y"] },
    };
    const json = capRecord(rec);
    expect(Buffer.byteLength(json)).toBeLessThanOrEqual(RECORD_MAX_BYTES);
    const out = JSON.parse(json) as StoredBuildRecord;
    expect(out).toMatchObject({ jobId: "j1", outcome: "failed", pipeline: { notes: ["kept"], issues: ["a.b x: y"] } });
    expect(out.dropped).toHaveLength(1);
    expect(out.dropped![0]).toMatch(/^pipeline\.(sections|spec) \(\d+ bytes\)$/);
    // A record under the cap is stored whole.
    expect(capRecord({ ...rec, pipeline: { notes: ["small"] } })).toBe(JSON.stringify({ ...rec, pipeline: { notes: ["small"] } }));
    // Even a record whose every part is huge ends under the cap.
    expect(Buffer.byteLength(capRecord({ ...rec, changes: [big, big] }))).toBeLessThanOrEqual(RECORD_MAX_BYTES);
  });

  it("reads a failed run's detail without trusting its shape", () => {
    expect(failureDetail(new Error("x"))).toBeUndefined();
    expect(failureDetail({ detail: "text" })).toBeUndefined();
    expect(failureDetail({ detail: { notes: ["a", 3], issues: "no" } })).toEqual({ notes: ["a"] });
  });
});
