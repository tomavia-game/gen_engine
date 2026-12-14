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
async function run(breakLibrary: boolean, prompt = "knight climbs a frozen mountain", server = makeTestServer({ SHOTS_WAIT_MS: "0" })) {
  const t = server;
  if (breakLibrary) {
    // What the AWS adapter threw: the class name is safe to keep, the message names a role and an account.
    t.deps.storage.listPublishedGames = async () => {
      throw Object.assign(new Error("User: arn:aws:sts::000000000000:assumed-role/some-role is not authorized to perform: dynamodb:Query"), { name: "AccessDeniedException" });
    };
  }
  const orig = { error: console.error, log: console.log };
  const logs: string[] = [];
  console.error = () => {};
  console.log = (...a: unknown[]) => void logs.push(a.map(String).join(" "));
  try {
    const { job } = (await (await t.handler(req("POST", "/api/jobs", { prompt }))).json()) as { job: Job };
    await t.handler(req("POST", `/api/jobs/${job.id}/start`, {}));
    const end = await pollJob(t.handler, job.id, (j) => j.status === "done" || j.status === "failed");
    let raw: string | null = null;
    for (let i = 0; i < 50 && !raw; i++) (raw = await t.deps.storage.getBuildRecord(job.id)) || (await new Promise((r) => setTimeout(r, 10)));
    const line = logs.filter((l) => l.includes(`job ${job.id} references (`));
    const upkeep = logs.filter((l) => l.includes(`job ${job.id} references upkeep`));
    return { ...t, end, record: JSON.parse(raw!) as StoredBuildRecord, raw: raw!, line, upkeep };
  } finally {
    console.error = orig.error;
    console.log = orig.log;
  }
}

describe("a reference library that cannot be read", () => {
  it("does not stop the game, and the job and its build record say the library was not read", async () => {
    const { end, record, raw, deps, line } = await run(true);
    expect(end.status).toBe("done");
    expect(end.reuse).toEqual({ lines: [LIBRARY_UNREAD_LINE], games: 0, art: 0, sprites: 0, combinations: 0, library: "unreadable" });
    expect(record.pipeline?.notes).toContain("references: the library of published games could not be read (AccessDeniedException); the game was made without references");
    expect(record.pipeline?.report?.issues.some((i) => i.code === "pipeline.note" && /could not be read \(AccessDeniedException\)/.test(i.message))).toBe(true);
    // A field an operator can count, on the host's side and on the check's.
    expect(record.library).toEqual({ unread: "AccessDeniedException" });
    expect(record.pipeline?.references).toMatchObject({ state: "unread", why: "AccessDeniedException" });
    // One line in the worker's log with the same facts.
    expect(line).toEqual([`[gen/server] job ${end.id} references (done): library unread (AccessDeniedException); check: the library of published games could not be read (AccessDeniedException); the game was made without references`]);
    // The class name only: nothing of the error's message is kept anywhere a reader can reach.
    expect(raw + JSON.stringify(end) + line.join("")).not.toMatch(/arn:|000000000000|some-role/);
    // The game itself was still stored and published under its own id.
    expect((await deps.storage.getGame(end.gameId!))?.published).toBe(true);
  });

  it("a library that was read and has no similar game says nothing: no note, no flag", async () => {
    const { end, record, line } = await run(false);
    expect(end.status).toBe("done");
    expect(end.reuse).toBeUndefined();
    expect(JSON.stringify(record)).not.toMatch(/could not be read/);
    // But the record and the log still say the library was read: an empty one here.
    expect(record.library).toEqual({ published: 0, stored: 0, cards: 0, written: 0, missing: 0 });
    expect(record.pipeline?.references).toMatchObject({ state: "empty", cards: 0 });
    expect(line).toEqual([`[gen/server] job ${end.id} references (done): library published 0, stored 0, handed over 0, written 0, missing 0; check: mode art; 0 cards read, 0 compared; the library is empty`]);
  });

  it("a second game of the same kind: the record counts the card read and says it was used; a failed job carries the library's state too", async () => {
    const server = makeTestServer({ SHOTS_WAIT_MS: "0" });
    const first = await run(false, "knight climbs a frozen mountain", server);
    expect(first.end.status).toBe("done");
    const second = await run(false, "knight climbs a frozen mountain", server);
    expect(second.record.library).toEqual({ published: 1, stored: 1, cards: 1, written: 0, missing: 0 });
    expect(second.record.pipeline?.references).toMatchObject({ state: "used", cards: 1 });
    expect(second.end.reuse?.games).toBe(1);
    expect(second.line[0]).toMatch(/references \(done\): library published 1, stored 1, handed over 1, written 0, missing 0; check: mode art; 1 card read, 1 compared; close enough: /);
    const failed = await run(false, "an unplayable tower", server);
    expect(failed.end.status).toBe("failed");
    expect(failed.record.library).toMatchObject({ published: 2, stored: 2 });
    expect(failed.record.pipeline?.references).toMatchObject({ state: "none_close", cards: 2 });
    expect(failed.line[0]).toMatch(/references \(failed\): library published 2, stored 2, handed over 2, written 0, missing 0; check: mode art; 2 cards read, 0 compared; nothing was close enough$/);
  });

  it("older cards brought up to date beside the build are counted in that job's record and log line", async () => {
    const server = makeTestServer({ SHOTS_WAIT_MS: "0" });
    const first = await run(false, "knight climbs a frozen mountain", server);
    // The first game's card as one written before a card said where its subject came from.
    const card = (await server.deps.storage.getReference(first.end.gameId!))!;
    const { subject: _s, ...what } = card.what;
    await server.deps.storage.putReference({ ...card, what });
    const second = await run(false, "knight climbs a frozen mountain", server);
    expect(second.end.status).toBe("done");
    expect(second.record.library).toEqual({ published: 1, stored: 1, cards: 1, written: 0, missing: 0, upgraded: 1 });
    expect(second.line[0]).toMatch(/handed over 1, written 0, missing 0, brought up to date 1; check: /);
    // And its own line with the job's id, which a plan's invocation (no build record) also writes.
    expect(second.upkeep).toEqual([`[gen/server] job ${second.end.id} references upkeep: 1 older card brought up to date`]);
    expect(first.upkeep).toEqual([]);
    expect((await server.deps.storage.getReference(first.end.gameId!))!.what.subject).toBe("request");
  });

  it("a published game without a card gets one from the next job that reads the library, and the record counts it", async () => {
    const server = makeTestServer({ SHOTS_WAIT_MS: "0" });
    const first = await run(false, "knight climbs a frozen mountain", server);
    // The card is lost (as for a game published before cards existed).
    const storage = server.deps.storage;
    const list = storage.listReferences.bind(storage);
    let hide = true;
    storage.listReferences = async () => (hide ? [] : await list());
    const second = await run(false, "knight climbs a frozen mountain", server);
    hide = false;
    expect(second.record.library).toEqual({ published: 1, stored: 0, cards: 1, written: 1, missing: 0 });
    expect(second.line[0]).toMatch(/library published 1, stored 0, handed over 1, written 1, missing 0/);
    expect((await storage.getReference(first.end.gameId!))?.gameId).toBe(first.end.gameId);
  });
});

describe("a job never ends under its own load of the library (review of the tip, item 2)", () => {
  it("a build that fails while the load is still running waits for the load and the upkeep it starts before the record is written", async () => {
    const { deps } = makeTestServer();
    const { JobHost } = await import("./jobs/host");
    const { publishVersion } = await import("./publish");
    const { FIXTURES } = await import("@gen/spec/fixtures");
    const bundle = { spec: Object.values(FIXTURES)[0]!, assets: { base: "", slots: {}, assets: [] }, balance: {} } as unknown as import("@gen/spec").GameBundle;
    // One published game whose card has no label, so the load starts an upkeep.
    const { reference } = await publishVersion(deps, { gameId: "held000000000001", bundle, reason: "created", create: { jobId: "j", editTokenHash: "h" }, reference: await deps.pipeline.buildReference!(bundle, {}) });
    const { subject: _s, ...what } = reference!.what;
    await deps.storage.putReference({ ...reference!, what });
    // The load is held on a gate, as a slow listing would hold it.
    let open!: () => void;
    const gate = new Promise<void>((r) => (open = r));
    const list = deps.storage.listReferences.bind(deps.storage);
    deps.storage.listReferences = async () => (await gate, list());
    const host = new JobHost(deps, { id: "job1", stages: [], reveal: {}, cost: undefined } as unknown as import("./storage/types").StoredJob, "g");
    const orig = console.log;
    console.log = () => {};
    try {
      // The pipeline asked for the cards and then failed at once; the job runner now waits before it writes the record.
      void host.loadReferences().catch(() => undefined);
      let waited = false;
      const done = host.upkeepDone().then(() => (waited = true));
      await new Promise((r) => setTimeout(r, 30));
      expect(waited).toBe(false);
      expect(host.library).toBeUndefined();
      open();
      await done;
      // Both are over: the load told what it found, and the upkeep it started has rewritten the card.
      expect(host.library).toEqual({ published: 1, stored: 1, cards: 1, written: 0, missing: 0, upgraded: 1 });
      expect((await deps.storage.getReference("held000000000001"))!.what.subject).toBe("request");
    } finally {
      console.log = orig;
    }
  });

  it("gives up at its limit, and a load that failed is not waited for twice", async () => {
    const { deps } = makeTestServer();
    const { JobHost } = await import("./jobs/host");
    deps.storage.listReferences = () => new Promise(() => {});
    const host = new JobHost(deps, { id: "job2", stages: [], reveal: {}, cost: undefined } as unknown as import("./storage/types").StoredJob, "g");
    void host.loadReferences().catch(() => undefined);
    const t0 = Date.now();
    await host.upkeepDone(40);
    expect(Date.now() - t0).toBeLessThan(2000);
    // A host whose pipeline never asked for the library has nothing to wait for.
    const idle = new JobHost(deps, { id: "job3", stages: [], reveal: {}, cost: undefined } as unknown as import("./storage/types").StoredJob, "g");
    await idle.upkeepDone();
  });
});

