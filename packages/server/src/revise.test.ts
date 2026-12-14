/**
 * Revising a finished game (docs/feedback/streams/e-revise.md) on the fixture pipeline:
 * the route's checks, the per-game limit under concurrency, the lock, the publish-time
 * re-check, and that every outcome but "published" leaves the game exactly as it was.
 */
import { describe, expect, it } from "vitest";
import { REVISION_LIMITS, revisionCounts, type GameBundle, type GameRecord, type Job } from "@gen/spec";
import { makeTestServer, pollJob, req } from "./testing";
import type { ApiHandler } from "./handler";
import { fakePipeline, type PipelineImpl } from "./pipeline";
import { fakeRunRevision } from "./pipeline/fake";
import { REVISION_REASONS, REVISION_SUPERSEDED, revisedCard } from "./jobs/revise";
import { buildReferenceCard } from "@gen/pipeline";
import { FIXTURES } from "@gen/spec/fixtures";
import { STALE_JOB_MS, activeRevision } from "./revise/active";
import { endRevisionJob, jobsCounter, refundable, usedCounter } from "./revise/end";
import { REVISION_LOCK_BUCKET_MS, revisionLockName, takeRevisionLock, releaseRevisionLock } from "./revise/lock";
import type { ServerDeps } from "./deps";
import { dayKey } from "./util";
import { publishVersion } from "./publish";

async function body<T>(res: Response): Promise<T> {
  return (await res.json()) as T;
}

const ended = (j: Job) => j.status === "done" || j.status === "failed";

async function makeGame(handler: ApiHandler): Promise<{ gameId: string; token: string }> {
  const created = (await body<{ job: Job }>(await handler(req("POST", "/api/jobs", { prompt: "a fox who delivers letters" })))).job;
  const started = (await body<{ job: Job }>(await handler(req("POST", `/api/jobs/${created.id}/start`, { answers: { view: "side" } })))).job;
  const done = await pollJob(handler, created.id, ended);
  expect(done.status).toBe("done");
  return { gameId: done.gameId!, token: started.editToken! };
}

const revise = (handler: ApiHandler, gameId: string, token: string | undefined, prompt: unknown) =>
  handler(req("POST", `/api/games/${gameId}/revise`, { ...(token !== undefined ? { editToken: token } : {}), prompt }));

async function reviseAndWait(handler: ApiHandler, gameId: string, token: string, prompt: string): Promise<Job> {
  const res = await revise(handler, gameId, token, prompt);
  expect(res.status).toBe(200);
  const { job } = await body<{ job: Job; game: GameRecord }>(res);
  return pollJob(handler, job.id, ended);
}

const getGame = async (handler: ApiHandler, gameId: string, token?: string) =>
  (await body<{ game: GameRecord }>(await handler(req("GET", `/api/games/${gameId}`, undefined, token ? { "x-edit-token": token } : {})))).game;

async function storedBundleBytes(deps: ServerDeps, gameId: string): Promise<string> {
  const g = (await deps.storage.getGame(gameId))!;
  return new TextDecoder().decode((await deps.storage.getFile(g.draftKey))!);
}

describe("revise a game", () => {
  it("publishes a revision as the next version, with history and count for the creator only", async () => {
    const { handler, deps } = makeTestServer({ SHOTS_WAIT_MS: "0" });
    const { gameId, token } = await makeGame(handler);
    const before = await getGame(handler, gameId);
    expect(before.published).toBe(true);
    expect("revisions" in before).toBe(false);
    expect((await getGame(handler, gameId, token)).revisions).toEqual({ used: 0, limit: REVISION_LIMITS.perGame, history: [] });

    const res = await revise(handler, gameId, token, "Make the hero's lines funnier.");
    expect(res.status).toBe(200);
    const answer = await body<{ job: Job; game: GameRecord }>(res);
    expect(answer.job).toMatchObject({ status: "running", prompt: "Make the hero's lines funnier.", gameId, revision: { gameId, n: 1 } });
    expect(answer.job.stages.map((s) => s.label)).toEqual([
      "Reading your change", "Rewriting", "Choosing the art", "Playtesting the new version", "Fixing what the playtest found", "Publishing the new version",
    ]);
    expect(JSON.stringify(answer.job)).not.toMatch(/revisionLock|editTokenHash|203\.0\.113\.7/);
    // The edit is counted when the job is created (code-review-1 Major 5).
    expect(answer.game.revisions).toMatchObject({ used: 1, limit: 3 });

    const done = await pollJob(handler, answer.job.id, ended);
    expect(done.status).toBe("done");
    expect(done.pct).toBe(100);
    expect(done.revision).toMatchObject({ outcome: "published", version: before.version + 1 });
    expect(done.revision!.changes![0]).toMatch(/funnier/);
    expect(done.changes).toEqual(done.revision!.changes);
    expect(done.stages.find((s) => s.id === "publish")!.status).toBe("done");
    expect(done.stages.find((s) => s.id === "repair")!.status).toBe("skipped");

    const after = await getGame(handler, gameId, token);
    expect(after.version).toBe(before.version + 1);
    expect(after.specUrl).not.toBe(before.specUrl);
    expect(after.specUrl).toMatch(new RegExp(`/games/${gameId}/v${after.version}/bundle\\.json$`));
    expect(after.tagline).toMatch(/\(edit 1\)$/);
    expect(after.thumbUrl).toBe(before.thumbUrl);
    expect(after.revisions).toMatchObject({ used: 1, limit: 3 });
    expect(after.revisions!.activeJobId).toBeUndefined();
    expect(after.revisions!.history).toEqual([
      { n: 1, at: expect.any(Number), prompt: "Make the hero's lines funnier.", version: after.version, changes: done.revision!.changes, areas: ["text"] },
    ]);
    const bundle = JSON.parse(await storedBundleBytes(deps, gameId)) as GameBundle;
    expect(bundle.spec.meta.tagline).toBe(after.tagline);
    // The stored reference card is the revised game's (RevisionOutput.reference), at the new version.
    // What it is made of is the revision's; what it is about (axes, keywords) stays the original card's (revisedCard).
    const card = (await deps.storage.getReference(gameId))!;
    expect(card).toMatchObject({ gameId, version: after.version, made: { systems: ["edit-1"] } });
    expect(card.what.keywords).not.toContain("edit-1");

    // Anyone else sees the record as before, with no revisions; a wrong token is no token.
    const open = await getGame(handler, gameId);
    expect(Object.keys(open)).not.toContain("revisions");
    expect(open.version).toBe(after.version);
    expect(Object.keys(await getGame(handler, gameId, "wrong-token"))).not.toContain("revisions");
    expect(Object.keys((await body<{ games: GameRecord[] }>(await handler(req("GET", "/api/games")))).games[0]!)).not.toContain("revisions");
  });

  it("the count survives a later publish of another kind", async () => {
    const { handler, deps } = makeTestServer({ SHOTS_WAIT_MS: "0" });
    const { gameId, token } = await makeGame(handler);
    await reviseAndWait(handler, gameId, token, "A change.");
    const bundle = JSON.parse(await storedBundleBytes(deps, gameId)) as GameBundle;
    const { game } = await publishVersion(deps, { gameId, bundle, reason: "controls" });
    expect(game.revisions!.history).toHaveLength(1);
    expect((await getGame(handler, gameId, token)).revisions!.used).toBe(1);
    expect((await getGame(handler, gameId, token)).revisions!.history).toHaveLength(1);
  });

  it("allows three revisions and refuses the fourth with revision_limit", async () => {
    const { handler } = makeTestServer({ SHOTS_WAIT_MS: "0" });
    const { gameId, token } = await makeGame(handler);
    for (let i = 1; i <= REVISION_LIMITS.perGame; i++) {
      const j = await reviseAndWait(handler, gameId, token, `Change number ${i}.`);
      expect(j.revision).toMatchObject({ n: i, outcome: "published" });
    }
    const fourth = await revise(handler, gameId, token, "One more change.");
    expect(fourth.status).toBe(409);
    expect(await body(fourth)).toEqual({ code: "revision_limit", error: "You have used all 3 edits for this game." });
    const g = await getGame(handler, gameId, token);
    expect(g.revisions!.used).toBe(3);
    expect(g.revisions!.history.map((h) => h.n)).toEqual([1, 2, 3]);
    expect(g.tagline).toMatch(/\(edit 3\)$/);
  });

  it("checks the token, the game and the prompt", async () => {
    const { handler } = makeTestServer({ SHOTS_WAIT_MS: "0" });
    const { gameId, token } = await makeGame(handler);
    const code = async (res: Response, status: number, c: string) => {
      expect(res.status).toBe(status);
      expect((await body<{ code: string }>(res)).code).toBe(c);
    };
    await code(await revise(handler, gameId, undefined, "a change"), 401, "unauthorized");
    await code(await revise(handler, gameId, "nope", "a change"), 403, "forbidden");
    await code(await revise(handler, "abcdefgh12345678", token, "a change"), 404, "not_found");
    await code(await revise(handler, gameId, token, ""), 400, "bad_request");
    await code(await revise(handler, gameId, token, "  a "), 400, "bad_request");
    await code(await revise(handler, gameId, token, 42), 400, "bad_request");
    await code(await revise(handler, gameId, token, "x".repeat(REVISION_LIMITS.promptChars + 1)), 400, "bad_request");
    await code(await handler(req("GET", `/api/games/${gameId}/revise`)), 405, "method_not_allowed");
    // The token also works as a header.
    expect((await handler(req("POST", `/api/games/${gameId}/revise`, { prompt: "Add a line." }, { "x-edit-token": token }))).status).toBe(200);
  });

  it("a refused request is a 422, uses no edit, counts as an attempt and releases the lock", async () => {
    const { handler, deps } = makeTestServer({ SHOTS_WAIT_MS: "0" });
    const { gameId, token } = await makeGame(handler);
    const res = await revise(handler, gameId, token, "please refuse this");
    expect(res.status).toBe(422);
    expect(await body(res)).toEqual({ code: "refused", error: expect.stringMatching(/can't add that/) });
    expect(await deps.storage.getCounter(`revtry#${gameId}#${dayKey()}`)).toBe(1);
    expect((await getGame(handler, gameId, token)).revisions).toEqual({ used: 0, limit: 3, history: [] });
    const ok = await reviseAndWait(handler, gameId, token, "Now a fine change.");
    expect(ok.revision).toMatchObject({ n: 1, outcome: "published" });
  });

  // Design-review-1 ruling 17: the work was done for "unproven" and "unchanged", so they use an edit; faults are refunded and "unsupported" was turned away before any work.
  for (const [word, outcome, counts] of [["impossible", "unsupported", false], ["unproven", "unproven", true], ["nothing", "unchanged", true], ["explode", "failed", false]] as const) {
    it(`"${word}" ends ${outcome}, leaves the game untouched and ${counts ? "uses" : "uses no"} edit`, async () => {
      const { handler, deps } = makeTestServer({ SHOTS_WAIT_MS: "0" });
      const { gameId, token } = await makeGame(handler);
      const before = (await deps.storage.getGame(gameId))!;
      const bytes = await storedBundleBytes(deps, gameId);
      const orig = console.error;
      console.error = () => {};
      let j: Job;
      try {
        j = await reviseAndWait(handler, gameId, token, `make it ${word} please`);
      } finally {
        console.error = orig;
      }
      expect(j.status).toBe("failed");
      expect(j.revision!.outcome).toBe(outcome);
      expect(revisionCounts(outcome)).toBe(counts);
      expect(j.error).toBeTruthy();
      if (word === "unproven") {
        expect(j.error).toBe(REVISION_REASONS.unproven);
        expect(j.revision!.suggestions).toEqual(["Ask for a smaller change."]);
      }
      if (word === "impossible") expect(j.revision!.suggestions!.length).toBeGreaterThan(0);
      // Only a job that threw (an engine or provider fault) carries a failure record; an ending the pipeline chose does not.
      if (word === "explode") {
        expect(j.failure).toMatchObject({ kind: "internal", error: "Error", seconds: expect.any(Number) });
        expect(JSON.stringify(j.failure)).not.toContain("explod");
      } else expect(j.failure).toBeUndefined();
      const after = (await deps.storage.getGame(gameId))!;
      expect(after.version).toBe(before.version);
      expect(after.specUrl).toBe(before.specUrl);
      expect(after.draftKey).toBe(before.draftKey);
      expect(after.revisingJobId).toBeUndefined();
      expect(await storedBundleBytes(deps, gameId)).toBe(bytes);
      if (counts) {
        // Listed in the history at the game's unchanged version, with how it ended and why.
        expect(after.revisions).toEqual({
          history: [{ n: 1, at: expect.any(Number), prompt: `make it ${word} please`, version: before.version, changes: [], areas: ["text"], outcome, reason: j.error }],
        });
        expect((await getGame(handler, gameId, token)).revisions).toMatchObject({ used: 1, limit: 3 });
      } else {
        expect(after.revisions).toBeUndefined();
      }
      // The lock was given back: the next request runs, as the next counted edit.
      const next = await reviseAndWait(handler, gameId, token, "A plain change.");
      expect(next.revision).toMatchObject({ n: counts ? 2 : 1, outcome: "published" });
    });
  }

  it("three counted prompts of any outcome use all three edits; faults in between are free", async () => {
    const { handler } = makeTestServer({ SHOTS_WAIT_MS: "0" });
    const { gameId, token } = await makeGame(handler);
    const orig = console.error;
    console.error = () => {};
    try {
      const outcomes: string[] = [];
      for (const p of ["make it unproven", "it explode now", "make it impossible", "change nothing", "A real change."]) {
        outcomes.push((await reviseAndWait(handler, gameId, token, p)).revision!.outcome!);
      }
      expect(outcomes).toEqual(["unproven", "failed", "unsupported", "unchanged", "published"]);
    } finally {
      console.error = orig;
    }
    const fourth = await revise(handler, gameId, token, "One more change.");
    expect(fourth.status).toBe(409);
    expect((await body<{ code: string }>(fourth)).code).toBe("revision_limit");
    const g = await getGame(handler, gameId, token);
    expect(g.revisions!.used).toBe(3);
    expect(g.revisions!.history.map((h) => [h.n, h.outcome ?? "published"])).toEqual([[1, "unproven"], [2, "unchanged"], [3, "published"]]);
  });

  it("two requests at once: exactly one runs, the other is revision_running", async () => {
    const { handler } = makeTestServer({ SHOTS_WAIT_MS: "0", FAKE_PIPELINE_STEP_MS: "20" });
    const { gameId, token } = await makeGame(handler);
    const [a, b] = await Promise.all([revise(handler, gameId, token, "First change."), revise(handler, gameId, token, "Second change.")]);
    const statuses = [a.status, b.status].sort();
    expect(statuses).toEqual([200, 409]);
    const loser = a.status === 409 ? a : b;
    expect((await body<{ code: string }>(loser)).code).toBe("revision_running");
    const winner = await body<{ job: Job; game: GameRecord }>(a.status === 200 ? a : b);
    expect(winner.game.revisions!.activeJobId).toBe(winner.job.id);
    expect((await getGame(handler, gameId, token)).revisions!.activeJobId).toBe(winner.job.id);
    await pollJob(handler, winner.job.id, ended);
    const g = await getGame(handler, gameId, token);
    expect(g.revisions!.used).toBe(1);
    expect(g.revisions!.activeJobId).toBeUndefined();
  });

  // Code-review-1 Major 3: the record can be overwritten by an older copy, so the count is not kept on it.
  it("an older copy of the record written back cannot give edits back", async () => {
    const { handler, deps } = makeTestServer({ SHOTS_WAIT_MS: "0" });
    const { gameId, token } = await makeGame(handler);
    const old = (await deps.storage.getGame(gameId))!;
    for (let i = 1; i <= REVISION_LIMITS.perGame; i++) {
      expect((await reviseAndWait(handler, gameId, token, `Change number ${i}.`)).revision).toMatchObject({ n: i, outcome: "published" });
      // Another writer holding the record from before any revision puts it back at the current version.
      const cur = (await deps.storage.getGame(gameId))!;
      await deps.storage.putGame({ ...old, version: cur.version, specUrl: cur.specUrl, draftKey: cur.draftKey });
    }
    expect((await deps.storage.getGame(gameId))!.revisions).toBeUndefined();
    const fourth = await revise(handler, gameId, token, "One more change.");
    expect(fourth.status).toBe(409);
    expect((await body<{ code: string }>(fourth)).code).toBe("revision_limit");
    expect((await getGame(handler, gameId, token)).revisions!.used).toBe(3);
  });

  it("a game revised before the counter existed keeps its count (the counter is seeded from the record)", async () => {
    const { handler, deps } = makeTestServer({ SHOTS_WAIT_MS: "0" });
    const { gameId, token } = await makeGame(handler);
    const g = (await deps.storage.getGame(gameId))!;
    await deps.storage.putGame({ ...g, revisions: { used: 2, history: [{ n: 1, at: 1, prompt: "a", version: 2, changes: [] }, { n: 2, at: 2, prompt: "b", version: 3, changes: [] }] } });
    expect((await getGame(handler, gameId, token)).revisions).toMatchObject({ used: 2 });
    const j = await reviseAndWait(handler, gameId, token, "The third change.");
    expect(j.revision).toMatchObject({ n: 3, outcome: "published" });
    expect(await deps.storage.getCounter(usedCounter(gameId))).toBe(3);
    expect((await revise(handler, gameId, token, "A fourth.")).status).toBe(409);
    expect((await getGame(handler, gameId, token)).revisions!.history.map((h) => h.n)).toEqual([1, 2, 3]);
  });

  it("nine revision jobs, then editing is reported broken", async () => {
    const { handler, deps } = makeTestServer({ SHOTS_WAIT_MS: "0", FAKE_PIPELINE_STEP_MS: "1" });
    const { gameId, token } = await makeGame(handler);
    const orig = console.error;
    console.error = () => {};
    try {
      // Faults give their edit back but each one is a job.
      for (let i = 0; i < REVISION_LIMITS.jobsPerGame; i++) {
        await deps.storage.addToCounter(`revtry#${gameId}#${dayKey()}`, -1, 3600); // keep under the daily cap
        expect((await reviseAndWait(handler, gameId, token, `explode ${i}`)).revision!.outcome).toBe("failed");
      }
    } finally {
      console.error = orig;
    }
    expect(await deps.storage.getCounter(usedCounter(gameId))).toBe(0);
    expect(await deps.storage.getCounter(jobsCounter(gameId))).toBe(REVISION_LIMITS.jobsPerGame);
    const res = await revise(handler, gameId, token, "A fine change.");
    expect(res.status).toBe(409);
    expect(await body(res)).toEqual({ code: "revision_broken", error: "Editing this game is not working. Please make a new game." });
  });

  it("gives an edit back exactly once for each ending that does not count", async () => {
    const { handler, deps } = makeTestServer({ SHOTS_WAIT_MS: "0" });
    const { gameId, token } = await makeGame(handler);
    const orig = console.error;
    console.error = () => {};
    try {
      for (const [p, outcome, refunded] of [
        ["make it impossible", "unsupported", true], ["explode now", "failed", true], ["make it unproven", "unproven", false],
      ] as const) {
        const before = await deps.storage.getCounter(usedCounter(gameId));
        const j = await reviseAndWait(handler, gameId, token, p);
        expect(j.revision!.outcome).toBe(outcome);
        expect(await deps.storage.getCounter(usedCounter(gameId))).toBe(before + (refunded ? 0 : 1));
        const stored = (await deps.storage.getJob(j.id))!;
        expect(!!stored.revisionRefunded).toBe(refunded);
        if (outcome === "failed") expect(stored.failure).toMatchObject({ kind: "internal" });
        // Ending it again (a stale check that comes late) changes nothing.
        expect(await endRevisionJob(deps, stored, { status: "failed", outcome: "failed", refund: true })).toBe(false);
        expect(await deps.storage.getCounter(usedCounter(gameId))).toBe(before + (refunded ? 0 : 1));
      }
    } finally {
      console.error = orig;
    }
  });

  // Design-review-1 ruling 5: two writers must not silently overwrite each other.
  it("two writers: a controls save while the revision runs wins, the revision is dropped and uses no edit", async () => {
    const holder: { deps?: ServerDeps; controlsVersion?: number } = {};
    const pipeline: PipelineImpl = {
      ...fakePipeline,
      runRevision: async (input, host) => {
        const out = await fakeRunRevision(input, host);
        // The creator saves controls (another writer) before the revision publishes.
        const r = await publishVersion(holder.deps!, { gameId: input.gameId, bundle: input.bundle, reason: "controls", expectedVersion: (await holder.deps!.storage.getGame(input.gameId))!.version });
        holder.controlsVersion = r.version;
        return out;
      },
    };
    const { handler, deps } = makeTestServer({ SHOTS_WAIT_MS: "0" }, { pipeline });
    holder.deps = deps;
    const { gameId, token } = await makeGame(handler);
    const before = (await deps.storage.getGame(gameId))!;
    const j = await reviseAndWait(handler, gameId, token, "A change built on the old version.");
    expect(j).toMatchObject({ status: "failed", error: REVISION_SUPERSEDED, revision: { outcome: "failed" } });
    const after = (await deps.storage.getGame(gameId))!;
    expect(holder.controlsVersion).toBe(before.version + 1);
    expect(after.version).toBe(holder.controlsVersion);
    expect(after.history!.at(-1)!.reason).toBe("controls");
    expect(after.tagline).toBe(before.tagline);
    expect(after.revisions).toBeUndefined();
    // Superseded: the edit taken by the route was given back, once.
    expect(await deps.storage.getCounter(usedCounter(gameId))).toBe(0);
    expect((await deps.storage.getJob(j.id))!.revisionRefunded).toBe(true);
    expect(j.revision!.superseded).toBe(true);
    expect(after.revisingJobId).toBeUndefined();
  });

  it("two writers: a publish landing after the worker's last read is caught by expectedVersion", async () => {
    const holder: { deps?: ServerDeps; armed?: boolean; other?: number } = {};
    const pipeline: PipelineImpl = {
      ...fakePipeline,
      runRevision: async (input, host) => {
        const out = await fakeRunRevision(input, host);
        holder.armed = true;
        return out;
      },
    };
    const { handler, deps } = makeTestServer({ SHOTS_WAIT_MS: "0" }, { pipeline });
    holder.deps = deps;
    const { gameId, token } = await makeGame(handler);
    // The first file publishVersion writes for the revision comes after the worker's own
    // check of the record: another writer publishes right then.
    const putFile = deps.storage.putFile.bind(deps.storage);
    deps.storage.putFile = async (key, bytes, opts) => {
      if (holder.armed) {
        holder.armed = false;
        const g = (await deps.storage.getGame(gameId))!;
        const bundle = JSON.parse(new TextDecoder().decode((await deps.storage.getFile(g.draftKey))!)) as GameBundle;
        holder.other = (await publishVersion(deps, { gameId, bundle, reason: "rebalanced", expectedVersion: g.version })).version;
      }
      return putFile(key, bytes, opts);
    };
    const before = (await deps.storage.getGame(gameId))!;
    const j = await reviseAndWait(handler, gameId, token, "A change that loses to a late writer.");
    expect(j).toMatchObject({ status: "failed", error: REVISION_SUPERSEDED, revision: { outcome: "failed" } });
    const after = (await deps.storage.getGame(gameId))!;
    expect(holder.other).toBe(before.version + 1);
    expect(after.version).toBe(holder.other);
    expect(after.tagline).toBe(before.tagline);
    expect(after.revisions).toBeUndefined();
    // Superseded: the edit taken by the route was given back, once.
    expect(await deps.storage.getCounter(usedCounter(gameId))).toBe(0);
    expect((await deps.storage.getJob(j.id))!.revisionRefunded).toBe(true);
    expect(j.revision!.superseded).toBe(true);
  });

  it("revises an old unpublished draft in place and keeps it private", async () => {
    const { handler, deps } = makeTestServer({ SHOTS_WAIT_MS: "0" });
    const { gameId, token } = await makeGame(handler);
    // A draft made before automatic publishing.
    const g = (await deps.storage.getGame(gameId))!;
    const draft = { ...g, published: false, version: 0 };
    delete draft.publishedAt;
    delete draft.history;
    await deps.storage.putGame(draft);
    const j = await reviseAndWait(handler, gameId, token, "Rename the fox.");
    expect(j.revision).toMatchObject({ outcome: "published", version: 0 });
    const after = (await deps.storage.getGame(gameId))!;
    expect(after.published).toBe(false);
    expect(after.version).toBe(0);
    expect(after.draftKey).not.toBe(draft.draftKey);
    expect(after.specUrl).toBe(deps.storage.publicUrl(after.draftKey));
    expect(after.tagline).toMatch(/\(edit 1\)$/);
    expect(after.revisions).toMatchObject({ history: [{ n: 1, version: 0 }] });
    expect((await getGame(handler, gameId, token)).revisions!.used).toBe(1);
    expect((await body<{ games: GameRecord[] }>(await handler(req("GET", "/api/games")))).games).toEqual([]);
  });

  it("limits attempts per game per day", async () => {
    const { handler, deps } = makeTestServer({ SHOTS_WAIT_MS: "0" });
    const { gameId, token } = await makeGame(handler);
    await deps.storage.addToCounter(`revtry#${gameId}#${dayKey()}`, REVISION_LIMITS.attemptsPerDay, 3600);
    const res = await revise(handler, gameId, token, "One change too many today.");
    expect(res.status).toBe(429);
    expect((await body<{ code: string }>(res)).code).toBe("rate_limited");
  });

  it("the content check runs before the lock: a check that dies leaves no lock behind (code review 5, finding 2)", async () => {
    let die = true;
    const pipeline: PipelineImpl = { ...fakePipeline, checkNotes: async (text, host) => {
      if (die) throw new Error("the request was cut off during the content check");
      return fakePipeline.checkNotes(text, host);
    } };
    const { handler, deps } = makeTestServer({}, { pipeline });
    const { gameId, token } = await makeGame(handler);
    expect((await revise(handler, gameId, token, "Make the hero's lines funnier.")).status).toBe(500);
    // No lock was taken, in this bucket or the last, and no job points at the game.
    const bucket = Math.floor(Date.now() / REVISION_LOCK_BUCKET_MS);
    expect(await deps.storage.getCounter(revisionLockName(gameId, bucket))).toBe(0);
    expect((await deps.storage.getGame(gameId))!.revisingJobId).toBeUndefined();
    die = false;
    // The creator's next request goes through at once.
    expect((await revise(handler, gameId, token, "Make the hero's lines funnier.")).status).toBe(200);
  });

  it("caps revision requests per address per day across games, with a plain 429 (code review 5, finding 6)", async () => {
    const { handler } = makeTestServer({ MAX_REVISIONS_PER_IP_PER_DAY: "2" });
    const a = await makeGame(handler);
    const b = await makeGame(handler);
    expect((await reviseAndWait(handler, a.gameId, a.token, "Make the hero's lines funnier.")).status).toBe("done");
    expect((await reviseAndWait(handler, b.gameId, b.token, "Make the hero's lines funnier.")).status).toBe("done");
    const third = await revise(handler, b.gameId, b.token, "One more change.");
    expect(third.status).toBe(429);
    expect(await body(third)).toEqual({ code: "rate_limited", error: "You have asked for 2 changes to games today. Please come back tomorrow." });
  });

  it("refuses over the daily budget", async () => {
    const { handler, deps } = makeTestServer({ SHOTS_WAIT_MS: "0", DAILY_SPEND_CAP_USD: "5" });
    const { gameId, token } = await makeGame(handler);
    await deps.storage.addToCounter(`spend#${dayKey()}`, 5e6, 3600);
    const res = await revise(handler, gameId, token, "A change.");
    expect(res.status).toBe(503);
    expect((await body<{ code: string }>(res)).code).toBe("budget_exhausted");
  });

  // Code-review-1 minor 2: a job is ended by exactly one writer.
  it("a slow job declared dead, which then finishes, does not publish, flip to done or give anything back twice", async () => {
    const holder: { deps?: ServerDeps; handler?: ApiHandler; token?: string; stalled?: boolean } = {};
    const pipeline: PipelineImpl = {
      ...fakePipeline,
      runRevision: async (input, host) => {
        const out = await fakeRunRevision(input, host);
        if (holder.stalled) return out;
        holder.stalled = true;
        const d = holder.deps!;
        // The worker stalls past the stale rule; the creator's page asks meanwhile.
        const j = (await d.storage.getJob(input.jobId))!;
        await d.storage.putJob({ ...j, updatedAt: Date.now() - STALE_JOB_MS - 1000 });
        await getGame(holder.handler!, input.gameId, holder.token);
        await getGame(holder.handler!, input.gameId, holder.token);
        return out;
      },
    };
    const { handler, deps } = makeTestServer({ SHOTS_WAIT_MS: "0" }, { pipeline });
    Object.assign(holder, { deps, handler });
    const { gameId, token } = await makeGame(handler);
    holder.token = token;
    const before = (await deps.storage.getGame(gameId))!;
    const res = await revise(handler, gameId, token, "A change that takes too long.");
    const { job } = await body<{ job: Job }>(res);
    const lock = (await deps.storage.getJob(job.id))!.revisionLock!;
    const orig = console.error;
    console.error = () => {};
    let done: Job;
    try {
      done = await pollJob(handler, job.id, ended);
      // Give the worker time to finish after the job read as ended.
      await new Promise((r) => setTimeout(r, 300));
    } finally {
      console.error = orig;
    }
    const stored = (await deps.storage.getJob(job.id))!;
    expect(done.status).toBe("failed");
    expect(stored).toMatchObject({ status: "failed", revisionRefunded: true, failure: { kind: "timeout" } });
    const after = (await deps.storage.getGame(gameId))!;
    expect(after.version).toBe(before.version);
    expect(after.revisingJobId).toBeUndefined();
    expect(await deps.storage.getCounter(revisionLockName(gameId, lock))).toBe(0);
    expect(await deps.storage.getCounter(usedCounter(gameId))).toBe(0);
    expect((await reviseAndWait(handler, gameId, token, "Now a quick one.")).revision).toMatchObject({ n: 1, outcome: "published" });
  });

  it("a launch failure fails the job and gives the lock back", async () => {
    const { handler, deps } = makeTestServer({ SHOTS_WAIT_MS: "0" });
    const { gameId, token } = await makeGame(handler);
    const real = deps.launcher.launch;
    deps.launcher.launch = async () => {
      throw new Error("no worker");
    };
    const orig = console.error;
    console.error = () => {};
    try {
      const res = await revise(handler, gameId, token, "A change.");
      expect(res.status).toBe(200);
      const { job, game } = await body<{ job: Job; game: GameRecord }>(res);
      expect(job).toMatchObject({ status: "failed", revision: { outcome: "failed" } });
      expect(game.revisions!.activeJobId).toBeUndefined();
      expect(game.revisions!.used).toBe(0);
      // If the launch went through after all, the worker finds the job ended and does nothing.
      const { runRevisionJob } = await import("./jobs/revise");
      await runRevisionJob((await deps.storage.getJob(job.id))!, deps);
      expect((await deps.storage.getJob(job.id))!.status).toBe("failed");
      expect(await deps.storage.getCounter(usedCounter(gameId))).toBe(0);
    } finally {
      console.error = orig;
      deps.launcher.launch = real;
    }
    expect((await reviseAndWait(handler, gameId, token, "Again.")).revision!.outcome).toBe("published");
  });
});

describe("the revision lock", () => {
  it("is held once per game, also across the bucket boundary, and is given back", async () => {
    const { deps } = makeTestServer();
    const s = deps.storage;
    const t = 1_000 * REVISION_LOCK_BUCKET_MS + 5;
    const a = await takeRevisionLock(s, "game1", t);
    expect(a).toBe(1_000);
    expect(await takeRevisionLock(s, "game1", t + 1)).toBeNull();
    // The next bucket still sees the lock in the previous one.
    expect(await takeRevisionLock(s, "game1", t + REVISION_LOCK_BUCKET_MS)).toBeNull();
    expect(await s.getCounter(revisionLockName("game1", 1_001))).toBe(0);
    // Another game is free.
    expect(await takeRevisionLock(s, "game2", t)).toBe(1_000);
    // Two buckets later a leaked lock no longer matters.
    expect(await takeRevisionLock(s, "game1", t + 2 * REVISION_LOCK_BUCKET_MS)).toBe(1_002);
    await releaseRevisionLock(s, "game1", a!);
    expect(await s.getCounter(revisionLockName("game1", 1_000))).toBe(0);
    expect(await takeRevisionLock(s, "game1", t)).toBe(1_000);
  });

  it("counters take negative steps in the local adapter", async () => {
    const { deps } = makeTestServer();
    expect(await deps.storage.addToCounter("c", 2, 60)).toBe(2);
    expect(await deps.storage.addToCounter("c", -1, 60)).toBe(1);
    expect(await deps.storage.addToCounter("c", -1, 60)).toBe(0);
  });
});

describe("stale revision jobs", () => {
  it("a dead running revision reads as failed and its game no longer reports it", async () => {
    const { handler, deps } = makeTestServer({ SHOTS_WAIT_MS: "0" });
    const { gameId, token } = await makeGame(handler);
    const old = Date.now() - 60 * 60_000;
    const job = {
      id: "stalerevision01", status: "running" as const, prompt: "x", gameId, revision: { gameId, n: 1 }, stages: [], pct: 10, reveal: {},
      createdAt: old, updatedAt: old, ip: "x",
    };
    await deps.storage.putJob(job);
    await deps.storage.putGame({ ...(await deps.storage.getGame(gameId))!, revisingJobId: job.id });
    const g = await getGame(handler, gameId, token);
    expect(g.revisions!.activeJobId).toBeUndefined();
    expect((await deps.storage.getGame(gameId))!.revisingJobId).toBeUndefined();
    const j = (await body<{ job: Job }>(await handler(req("GET", `/api/jobs/${job.id}`)))).job;
    expect(j).toMatchObject({ status: "failed", revision: { outcome: "failed" } });
  });
});

describe("activeRevision (revise/active.ts)", () => {
  const setup = async () => {
    const { handler, deps } = makeTestServer({ SHOTS_WAIT_MS: "0" });
    const { gameId, token } = await makeGame(handler);
    const point = async (jobId: string) => {
      const g = { ...(await deps.storage.getGame(gameId))!, revisingJobId: jobId };
      await deps.storage.putGame(g);
      return g;
    };
    const job = (id: string, status: Job["status"], updatedAt = Date.now()) => ({
      id, status, prompt: "x", gameId, revision: { gameId, n: 1 }, stages: [], pct: 10, reveal: {}, createdAt: updatedAt, updatedAt, ip: "x",
    });
    return { handler, deps, gameId, token, point, job };
  };

  it("returns a running revision and keeps the game's field", async () => {
    const { deps, gameId, point, job } = await setup();
    await deps.storage.putJob(job("liverevision0001", "running"));
    const g = await point("liverevision0001");
    expect((await activeRevision(deps, g))!.id).toBe("liverevision0001");
    expect((await deps.storage.getGame(gameId))!.revisingJobId).toBe("liverevision0001");
  });

  for (const [name, make] of [
    ["gone", () => null],
    ["ended", (j: ReturnType<Awaited<ReturnType<typeof setup>>["job"]>) => ({ ...j, status: "done" as const })],
    ["dead (not updated for longer than STALE_JOB_MS)", (j: ReturnType<Awaited<ReturnType<typeof setup>>["job"]>) => ({ ...j, updatedAt: Date.now() - STALE_JOB_MS - 1000 })],
  ] as const) {
    it(`clears the game's field when the job is ${name}`, async () => {
      const { deps, gameId, point, job } = await setup();
      const j = make(job("oldrevision00001", "running"));
      if (j) await deps.storage.putJob(j);
      const g = await point("oldrevision00001");
      expect(await activeRevision(deps, g)).toBeNull();
      expect((await deps.storage.getGame(gameId))!.revisingJobId).toBeUndefined();
      if (name.startsWith("dead")) expect((await deps.storage.getJob("oldrevision00001"))!).toMatchObject({ status: "failed", revision: { outcome: "failed" } });
    });
  }

  it("the revise route answers revision_running for a live job and clears a stale one", async () => {
    const { handler, deps, gameId, token, point, job } = await setup();
    await deps.storage.putJob(job("liverevision0002", "running"));
    await point("liverevision0002");
    const res = await revise(handler, gameId, token, "A change.");
    expect(res.status).toBe(409);
    expect((await body<{ code: string }>(res)).code).toBe("revision_running");
    // The day's attempts were not touched by a request turned away for a running revision.
    expect(await deps.storage.getCounter(`revtry#${gameId}#${dayKey()}`)).toBe(0);
    await deps.storage.putJob({ ...job("liverevision0002", "running"), status: "failed" });
    expect((await reviseAndWait(handler, gameId, token, "A change.")).revision!.outcome).toBe("published");
  });
});

describe("the REVISIONS switch", () => {
  it("off: the route answers 503 revisions_off and the creator gets no revisions", async () => {
    for (const value of ["0", "off", "OFF"]) {
      const { handler } = makeTestServer({ SHOTS_WAIT_MS: "0", REVISIONS: value });
      const { gameId, token } = await makeGame(handler);
      const res = await revise(handler, gameId, token, "A change.");
      expect(res.status).toBe(503);
      expect(await body(res)).toEqual({ code: "revisions_off", error: "Editing games is switched off for now." });
      expect(Object.keys(await getGame(handler, gameId, token))).not.toContain("revisions");
    }
  });

  it("on by default and for any other value", async () => {
    for (const env of [{}, { REVISIONS: "1" }, { REVISIONS: "" }] as Record<string, string>[]) {
      const { handler } = makeTestServer({ SHOTS_WAIT_MS: "0", ...env });
      const { gameId, token } = await makeGame(handler);
      expect((await getGame(handler, gameId, token)).revisions).toMatchObject({ used: 0 });
    }
  });
});

describe("what counts (REVISION_COUNTED is the one place)", () => {
  const expected = { published: true, unproven: true, unchanged: true, failed: false, unsupported: false, refused: false } as const;
  for (const [outcome, counts] of Object.entries(expected) as [keyof typeof expected, boolean][]) {
    it(`${outcome} ${counts ? "keeps" : "gives back"} the edit`, () => {
      expect(revisionCounts(outcome)).toBe(counts);
      expect(refundable(outcome)).toBe(!counts);
    });
  }
});

describe("the card of a revised game keeps the label of its subject (review of the tip, R1)", () => {
  const spec = Object.values(FIXTURES)[0]!;
  const stored: GameBundle = { spec, assets: { version: 1, base: "", slots: {}, assets: [] } as unknown as GameBundle["assets"], balance: {} };
  const written = { ...buildReferenceCard({ bundle: stored, prompt: "a lantern keeper crossing a frozen marsh to relight a beacon" }), gameId: "g", version: 1, at: 1 };
  // What a revision's finish builds: no request, so its own subject is the game's text.
  const fresh = { ...buildReferenceCard({ bundle: stored }), gameId: "g", version: 2, at: 2 };

  it("a request-derived card: the label and the keywords survive the revision and a republish after it", () => {
    expect(fresh.what.subject).toBe("text");
    const revised = revisedCard(fresh, written);
    expect(revised.what).toMatchObject({ subject: "request", keywords: written.what.keywords, concept: written.what.concept });
    // The republish that follows hands this card to the builder, which keeps a request-derived subject.
    const republished = buildReferenceCard({ bundle: stored, previous: revised });
    expect(republished.what).toMatchObject({ subject: "request", keywords: written.what.keywords });
  });

  it("an unlabelled card stays unlabelled, so the library's upkeep still looks at it; its keywords are kept", () => {
    const { subject: _s, ...what } = written.what;
    const revised = revisedCard(fresh, { ...written, what });
    expect(revised.what.subject).toBeUndefined();
    expect(revised.what.keywords).toEqual(written.what.keywords);
    // Written by the job that made the game: the builder recognises it and keeps it at the republish.
    expect(buildReferenceCard({ bundle: stored, previous: revised }).what).toMatchObject({ subject: "request", keywords: written.what.keywords });
  });

  it("an unlabelled look-derived card edited before its upgrade is still rebuilt from the game's text afterwards", () => {
    const bare = { ...stored, spec: { ...spec, meta: { ...spec.meta, tagline: "Go.", synopsis: "" }, brief: undefined } } as unknown as GameBundle;
    const { subject: _s, ...lookWhat } = buildReferenceCard({ bundle: bare }).what;
    const revised = revisedCard(fresh, { ...written, what: lookWhat });
    expect(revised.what.subject).toBeUndefined();
    expect(buildReferenceCard({ bundle: stored, previous: revised }).what.subject).toBe("text");
  });
});
