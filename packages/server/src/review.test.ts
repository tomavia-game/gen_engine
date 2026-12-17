/**
 * The design sheet's answers and the plan review (docs/FLESHOUT.md, O1) on the fake
 * pipeline: answers validated by kind, the note checked before it is stored, the job
 * stopping in review with a plan, revisions up to the round limit, refusals, approval and
 * the skip.
 */
import { describe, expect, it } from "vitest";
import { PLAN_LIMITS, type GameRecord, type Job } from "@gen/spec";
import { makeTestServer, pollJob, req } from "./testing";
import type { ApiHandler } from "./handler";
import { parseAnswers } from "./validate";
import { PLAN_REVISING_NOTE, PLAN_WRITING_NOTE, REVISE_FAILED } from "./jobs/run";
import { fakePipeline } from "./pipeline";
import type { RunPlan } from "@gen/spec";
import { spentTodayUsd } from "./guards";

async function body<T>(res: Response): Promise<T> {
  return (await res.json()) as T;
}

async function create(handler: ApiHandler, prompt: string): Promise<Job> {
  return (await body<{ job: Job }>(await handler(req("POST", "/api/jobs", { prompt })))).job;
}

async function startReview(handler: ApiHandler, prompt: string, extra: Record<string, unknown> = {}) {
  const j = await create(handler, prompt);
  const res = await handler(req("POST", `/api/jobs/${j.id}/start`, { answers: { view: "open" }, review: true, ...extra }));
  expect(res.status).toBe(200);
  const started = (await body<{ job: Job }>(res)).job;
  return { id: j.id, token: started.editToken!, started };
}

const approve = (handler: ApiHandler, id: string, token: string, b: Record<string, unknown> = {}) =>
  handler(req("POST", `/api/jobs/${id}/approve`, b, { "x-edit-token": token }));

const inReview = (j: Job) => j.status === "review" || j.status === "failed";

describe("answers by kind", () => {
  const qs: Job["questions"] = [
    { id: "tone", text: "Feel?", options: [{ id: "a", label: "A" }, { id: "b", label: "B" }], default: "a" },
    { id: "features", kind: "many", max: 2, text: "Systems?", options: [{ id: "x", label: "X" }, { id: "y", label: "Y" }, { id: "z", label: "Z" }], default: "x,y" },
    { id: "notes", kind: "text", max: 20, text: "Note?", options: [], default: "" },
  ];

  it("fills defaults, normalises many answers and trims text", () => {
    expect(parseAnswers({}, qs)).toEqual({ tone: "a", features: "x,y", notes: "" });
    expect(parseAnswers({ features: "z, x,x", notes: "  hi\u0007 there  " }, qs)).toEqual({ tone: "a", features: "x,z", notes: "hi there" });
    expect(parseAnswers({ features: "" }, qs).features).toBe("");
  });

  it("rejects unknown ids, too many picks, long text and wrong types", () => {
    expect(() => parseAnswers({ features: "x,q" }, qs)).toThrow(/not an option/);
    expect(() => parseAnswers({ features: "x,y,z" }, qs)).toThrow(/at most 2/);
    expect(() => parseAnswers({ notes: "x".repeat(21) }, qs)).toThrow(/under 20/);
    expect(() => parseAnswers({ notes: 5 }, qs)).toThrow(/text/);
    expect(() => parseAnswers({ features: ["x"] }, qs)).toThrow(/commas/);
    expect(() => parseAnswers({ tone: "c" }, qs)).toThrow(/not an option/);
  });
});

describe("the design sheet on start", () => {
  it("questions come with kinds, groups and help; the note is stored once and reaches the pipeline", async () => {
    const { handler } = makeTestServer({ SHOTS_WAIT_MS: "0" });
    const j = await create(handler, "an open world city where you drive stolen cars");
    const kinds = new Set(j.questions!.map((q) => q.kind));
    expect([...kinds].sort()).toEqual(["many", "one", "text"]);
    expect(j.questions!.every((q) => q.group && q.help)).toBe(true);
    expect(j.questions!.find((q) => q.id === "view")!.default).toBe("open");

    const res = await handler(req("POST", `/api/jobs/${j.id}/start`, { answers: { features: "side_jobs", notes: "Give the hero a pet crow." } }));
    const started = (await body<{ job: Job }>(res)).job;
    expect(started.status).toBe("running");
    expect(started.notes).toBe("Give the hero a pet crow.");
    expect(started.answers).toMatchObject({ features: "side_jobs", notes: "" });
    expect(started.review).toBeUndefined();
    const done = await pollJob(handler, j.id, (x) => x.status === "done" || x.status === "failed");
    expect(done.status).toBe("done");
  });

  it("a refused note is a 422 with the reason and the job does not start", async () => {
    const { handler } = makeTestServer();
    const j = await create(handler, "a lighthouse keeper");
    const res = await handler(req("POST", `/api/jobs/${j.id}/start`, { answers: {}, notes: "please refuse this" }));
    expect(res.status).toBe(422);
    expect(await body(res)).toEqual({ error: expect.stringMatching(/can't add that/), code: "refused" });
    const after = (await body<{ job: Job }>(await handler(req("GET", `/api/jobs/${j.id}`)))).job;
    expect(after.status).toBe("questions");
    // The creator can fix the note and start.
    expect((await handler(req("POST", `/api/jobs/${j.id}/start`, { answers: {}, notes: "a calm sea" }))).status).toBe(200);
  });

  it("a note longer than the limit is a 400; mature themes in a note join the job's, unconfirmed unless ticked", async () => {
    const { handler } = makeTestServer({ SHOTS_WAIT_MS: "0" });
    const j = await create(handler, "a lighthouse keeper");
    expect((await handler(req("POST", `/api/jobs/${j.id}/start`, { notes: "x".repeat(PLAN_LIMITS.notesChars + 1) }))).status).toBe(400);
    const s = (await body<{ job: Job }>(await handler(req("POST", `/api/jobs/${j.id}/start`, { notes: "the keeper smuggles guns" })))).job;
    expect(s.mature).toEqual({ themes: ["guns"], confirmed: false });
    const k = await create(handler, "a gang of smugglers");
    const t = (await body<{ job: Job }>(await handler(req("POST", `/api/jobs/${k.id}/start`, { notes: "and the police", mature: true })))).job;
    expect(t.mature).toMatchObject({ themes: ["crime", "police"], confirmed: true });
  });
});

describe("plan review", () => {
  it("start with review: the plan appears, a change revises it, approval builds it", async () => {
    const { handler, deps } = makeTestServer({ SHOTS_WAIT_MS: "0" });
    const { id, token, started } = await startReview(handler, "a city where you drive stolen cars", { notes: "A rival called the Magpie." });
    expect(started.status).toBe("running");
    expect(started.review).toBe(true);

    const r0 = await pollJob(handler, id, inReview);
    expect(r0.status).toBe("review");
    expect(r0.plan).toMatchObject({ title: "Saltmarrow After Dark", view: "open", camera: "chase" });
    expect(r0.plan!.places.length).toBeGreaterThan(0);
    expect(r0.plan!.cast.length).toBeGreaterThan(0);
    expect(r0.plan!.story.length).toBeGreaterThan(0);
    expect(r0.plan!.caveats).toEqual(["Your note: A rival called the Magpie."]);
    expect(r0.planRound).toBe(0);
    expect(r0.gameId).toBeTruthy();
    expect(JSON.stringify(r0)).not.toMatch(/planState|planChanges|"phase"/);

    // The token is required and checked.
    expect((await handler(req("POST", `/api/jobs/${id}/approve`, {}))).status).toBe(401);
    expect((await approve(handler, id, "wrong-token")).status).toBe(403);

    const revising = await approve(handler, id, token, { changes: "Make it rain all the time." });
    expect(revising.status).toBe(200);
    expect((await body<{ job: Job }>(revising)).job.status).toBe("running");
    // Answering twice while it revises is a conflict.
    expect((await approve(handler, id, token)).status).toBe(409);
    const r1 = await pollJob(handler, id, (j) => inReview(j) && (j.planRound ?? 0) >= 1);
    expect(r1.planRound).toBe(1);
    expect(r1.plan!.pitch).toContain("Make it rain all the time.");

    const spentBefore = await spentTodayUsd(deps.storage);
    const go = await approve(handler, id, token);
    expect((await body<{ job: Job }>(go)).job.status).toBe("running");
    const done = await pollJob(handler, id, (j) => j.status === "done" || j.status === "failed");
    expect(done.status).toBe("done");
    expect(done.plan!.title).toBe("Saltmarrow After Dark");
    expect(await spentTodayUsd(deps.storage)).toBeGreaterThan(spentBefore);
    const { game } = await body<{ game: GameRecord }>(await handler(req("GET", `/api/games/${done.gameId}`)));
    expect(game).toMatchObject({ open: true, title: "Saltmarrow After Dark" });
  });

  it("while the plan is written or revised the design stage runs with a note, even when the pipeline reports nothing (issue #113)", async () => {
    // A plan writer that reports no progress and waits to be released, as the real one did before #113.
    const opens: (() => void)[] = [];
    const gates = [0, 1].map(() => new Promise<void>((r) => opens.push(r)));
    let calls = 0;
    const release = () => opens.shift()!();
    const silent: RunPlan = async (input, host) => {
      await gates[calls++];
      return fakePipeline.runPlan(input, { ...host, progress: async () => {} });
    };
    const { handler } = makeTestServer({ SHOTS_WAIT_MS: "0" }, { pipeline: { ...fakePipeline, runPlan: silent } });
    const { id, token } = await startReview(handler, "a city where you drive stolen cars");
    const writing = await pollJob(handler, id, (j) => j.stages.find((s) => s.id === "brief")?.status === "running");
    expect(writing.status).toBe("running");
    expect(writing.stages.find((s) => s.id === "brief")).toMatchObject({ status: "running", note: PLAN_WRITING_NOTE });
    expect(writing.pct).toBeGreaterThan(5);
    release();
    await pollJob(handler, id, inReview);

    expect((await approve(handler, id, token, { changes: "Make it rain all the time." })).status).toBe(200);
    const revising = await pollJob(handler, id, (j) => j.stages.find((s) => s.id === "brief")?.note === PLAN_REVISING_NOTE);
    expect(revising.stages.find((s) => s.id === "brief")!.status).toBe("running");
    release();
    const back = await pollJob(handler, id, (j) => inReview(j) && (j.planRound ?? 0) >= 1);
    expect(back.status).toBe("review");
  });

  it("at most PLAN_LIMITS.rounds revisions; then only building is allowed", async () => {
    const { handler } = makeTestServer({ SHOTS_WAIT_MS: "0" });
    const { id, token } = await startReview(handler, "a valley where you build a home");
    await pollJob(handler, id, inReview);
    for (let i = 1; i <= PLAN_LIMITS.rounds; i++) {
      expect((await approve(handler, id, token, { changes: `Change number ${i}` })).status).toBe(200);
      const r = await pollJob(handler, id, (j) => inReview(j) && j.planRound === i);
      expect(r.status).toBe("review");
    }
    const over = await approve(handler, id, token, { changes: "One more" });
    expect(over.status).toBe(409);
    expect((await body<{ error: string }>(over)).error).toMatch(/changed 3 times/);
    expect((await approve(handler, id, token, { changes: "x".repeat(PLAN_LIMITS.changesChars + 1) })).status).toBe(400);
    expect((await approve(handler, id, token)).status).toBe(200);
    expect((await pollJob(handler, id, (j) => j.status === "done" || j.status === "failed")).status).toBe("done");
  });

  it("a change refused by the check is a 422 and the plan stays in review; one refused by the plan phase comes back with a note", async () => {
    const { handler } = makeTestServer({ SHOTS_WAIT_MS: "0" });
    const { id, token } = await startReview(handler, "a city where you drive stolen cars");
    const r0 = await pollJob(handler, id, inReview);
    const no = await approve(handler, id, token, { changes: "please refuse this" });
    expect(no.status).toBe(422);
    expect((await body<{ code: string }>(no)).code).toBe("refused");
    expect((await body<{ job: Job }>(await handler(req("GET", `/api/jobs/${id}`)))).job.status).toBe("review");

    expect((await approve(handler, id, token, { changes: "veto this change" })).status).toBe(200);
    const back = await pollJob(handler, id, (j) => inReview(j) && !!j.planNote);
    expect(back.status).toBe("review");
    expect(back.planNote).toMatch(/can't change the game that way/);
    expect(back.planRound).toBe(0);
    expect(back.plan).toEqual(r0.plan);
    // The next good change clears the note.
    await approve(handler, id, token, { changes: "More boats" });
    const r1 = await pollJob(handler, id, (j) => inReview(j) && j.planRound === 1);
    expect(r1.planNote).toBeUndefined();
    expect(r1.plan!.pitch).toContain("More boats");
    expect(r1.plan!.pitch).not.toContain("veto");
  });

  it("skipping the review builds straight away; approve is a conflict for a job not in review", async () => {
    const { handler } = makeTestServer({ SHOTS_WAIT_MS: "0" });
    const j = await create(handler, "a knight climbs a frozen mountain");
    const s = (await body<{ job: Job }>(await handler(req("POST", `/api/jobs/${j.id}/start`, { answers: {}, review: false })))).job;
    expect((await approve(handler, j.id, s.editToken!)).status).toBe(409);
    const done = await pollJob(handler, j.id, (x) => x.status === "done" || x.status === "failed");
    expect(done.status).toBe("done");
    expect(done.plan).toBeUndefined();
    expect((await handler(req("POST", `/api/jobs/${j.id}/start`, { answers: {}, review: "yes" }))).status).toBe(409);
    const k = await create(handler, "a knight");
    expect((await handler(req("POST", `/api/jobs/${k.id}/start`, { review: "yes" }))).status).toBe(400);
  });

  it("a job waiting in review is never reported stale, however old", async () => {
    const { handler, deps } = makeTestServer({ SHOTS_WAIT_MS: "0" });
    const { id } = await startReview(handler, "a city where you drive stolen cars");
    await pollJob(handler, id, inReview);
    const stored = (await deps.storage.getJob(id))!;
    await deps.storage.putJob({ ...stored, updatedAt: Date.now() - 2 * 60 * 60_000 });
    const j = (await body<{ job: Job }>(await handler(req("GET", `/api/jobs/${id}`)))).job;
    expect(j.status).toBe("review");
  });

  it("when no plan can be written the game is built without one; a failed revision keeps the plan", async () => {
    const { handler, deps } = makeTestServer({ SHOTS_WAIT_MS: "0" });
    const orig = console.error;
    console.error = () => {};
    try {
      const realPlan = deps.pipeline.runPlan;
      deps.pipeline.runPlan = async () => {
        throw new Error("no plan today");
      };
      const a = await startReview(handler, "a city where you drive stolen cars");
      const built = await pollJob(handler, a.id, (j) => j.status === "done" || j.status === "failed");
      expect(built.status).toBe("done");
      expect(built.plan).toBeUndefined();

      deps.pipeline.runPlan = realPlan;
      const b = await startReview(handler, "a city where you drive stolen cars");
      await pollJob(handler, b.id, inReview);
      deps.pipeline.runPlan = async () => {
        throw new Error("revision broke");
      };
      await approve(handler, b.id, b.token, { changes: "More rain" });
      const back = await pollJob(handler, b.id, (j) => inReview(j) && !!j.planNote);
      expect(back.planNote).toBe(REVISE_FAILED);
      expect(back.planRound).toBe(0);
      deps.pipeline.runPlan = realPlan;
    } finally {
      console.error = orig;
    }
  });

  it("a writing model too slow for any game ends the job in the plan phase, with the reason (issue #267)", async () => {
    const { handler, deps } = makeTestServer({ SHOTS_WAIT_MS: "0" });
    const orig = console.error;
    console.error = () => {};
    try {
      const reason = "The writing model is running too slowly right now to finish a game in time, so we stopped before spending more. Please try again later, or switch off SubQ Savant to use the usual models.";
      let builds = 0;
      const realBuild = deps.pipeline.runPipeline;
      deps.pipeline.runPlan = async () => {
        throw Object.assign(new Error(reason), { name: "PipelineError", detail: { code: "pace.slow_model", reason } });
      };
      deps.pipeline.runPipeline = async (input, host) => (builds++, realBuild(input, host));
      const a = await startReview(handler, "a moon colony where you drive rovers");
      const ended = await pollJob(handler, a.id, (j) => j.status === "done" || j.status === "failed");
      expect(ended.status).toBe("failed");
      expect(ended.error).toBe(reason);
      expect(ended.failure).toMatchObject({ kind: "timeout", told: true });
      // The build phase would have measured the pace again before stopping the same way.
      expect(builds).toBe(0);
    } finally {
      console.error = orig;
    }
  });
});
