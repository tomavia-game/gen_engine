import { describe, expect, it } from "vitest";
import { LIBRARY_UNREAD_LINE, type Job } from "@gen/spec";
import type { StoredBuildRecord } from "./jobs/record";
import { makeTestServer, pollJob, req } from "./testing";

/**
 * On 2026-12-14 the live worker could not query the table's index, so every job's reference cards
 * failed to load; the load was caught and turned into an empty list, and nothing but the worker's
 * log said so. A job whose library could not be read now says it: on the job (what the creator's
 * page and the study read) and in the build record, distinct from "no similar game found".
 */
async function run(breakLibrary: boolean) {
  const t = makeTestServer({ SHOTS_WAIT_MS: "0" });
  if (breakLibrary) {
    // What the AWS adapter threw: the class name is safe to keep, the message names a role and an account.
    t.deps.storage.listPublishedGames = async () => {
      throw Object.assign(new Error("User: arn:aws:sts::000000000000:assumed-role/some-role is not authorized to perform: dynamodb:Query"), { name: "AccessDeniedException" });
    };
  }
  const orig = console.error;
  console.error = () => {};
  try {
    const { job } = (await (await t.handler(req("POST", "/api/jobs", { prompt: "knight climbs a frozen mountain" }))).json()) as { job: Job };
    await t.handler(req("POST", `/api/jobs/${job.id}/start`, {}));
    const end = await pollJob(t.handler, job.id, (j) => j.status === "done" || j.status === "failed");
    let raw: string | null = null;
    for (let i = 0; i < 50 && !raw; i++) (raw = await t.deps.storage.getBuildRecord(job.id)) || (await new Promise((r) => setTimeout(r, 10)));
    return { ...t, end, record: JSON.parse(raw!) as StoredBuildRecord, raw: raw! };
  } finally {
    console.error = orig;
  }
}

describe("a reference library that cannot be read", () => {
  it("does not stop the game, and the job and its build record say the library was not read", async () => {
    const { end, record, raw, deps } = await run(true);
    expect(end.status).toBe("done");
    expect(end.reuse).toEqual({ lines: [LIBRARY_UNREAD_LINE], games: 0, art: 0, sprites: 0, combinations: 0, library: "unreadable" });
    expect(record.pipeline?.notes).toContain("references: the library of published games could not be read (AccessDeniedException); the game was made without references");
    expect(record.pipeline?.report?.issues.some((i) => i.code === "pipeline.note" && /could not be read \(AccessDeniedException\)/.test(i.message))).toBe(true);
    // The class name only: nothing of the error's message is kept anywhere a reader can reach.
    expect(raw + JSON.stringify(end)).not.toMatch(/arn:|000000000000|some-role/);
    // The game itself was still stored and published under its own id.
    expect((await deps.storage.getGame(end.gameId!))?.published).toBe(true);
  });

  it("a library that was read and has no similar game says nothing: no note, no flag", async () => {
    const { end, record } = await run(false);
    expect(end.status).toBe("done");
    expect(end.reuse).toBeUndefined();
    expect(JSON.stringify(record)).not.toMatch(/could not be read/);
  });
});
