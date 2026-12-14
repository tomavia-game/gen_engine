import { afterEach, describe, expect, it, vi } from "vitest";
import { REVISION_LIMITS, TEST_PLAYER, TEST_PLAYER_NOTE, type GameRecord, type Job } from "@gen/spec";
import { handleMockApi } from "./mockApi";

const call = async (method: string, path: string, body?: unknown, headers: Record<string, string> = {}) => {
  const res = await handleMockApi(
    new Request(`http://x/api${path}`, { method, body: body ? JSON.stringify(body) : undefined, headers: { "content-type": "application/json", ...headers } }),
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

    // Every finished game is published when its job finishes: version 1, listed in the gallery.
    const game = (await call("GET", `/games/${j.gameId}`)).body.game as GameRecord;
    expect(game.published).toBe(true);
    expect(game.version).toBe(1);
    const listed = (await call("GET", "/games?limit=60")).body.games as GameRecord[];
    expect(listed.map((g) => g.id)).toContain(j.gameId);
    expect(j.reuse).toBeUndefined();
  });

  /** Walks a job with the given prompt to done and returns it (fake clock). */
  async function finish(prompt: string): Promise<{ job: Job; editToken: string }> {
    const created = (await call("POST", "/jobs", { prompt })).body.job as Job;
    vi.useFakeTimers({ toFake: ["Date"] });
    const t0 = Date.now();
    await call("POST", `/jobs/${created.id}/start`, { answers: {} });
    vi.setSystemTime(t0 + 30_000);
    await call("GET", `/jobs/${created.id}`);
    await call("POST", `/jobs/${created.id}/shots`, { shots: [] });
    vi.setSystemTime(t0 + 60_000);
    const job = (await call("GET", `/jobs/${created.id}`)).body.job as Job;
    expect(job.status).toBe("done");
    return { job, editToken: created.editToken! };
  }

  it("keeps the publish route for an old draft made before automatic publishing", async () => {
    const { job, editToken } = await finish("A tiny knight climbs a frozen mountain [draft]");
    const draft = (await call("GET", `/games/${job.gameId}`)).body.game as GameRecord;
    expect(draft).toMatchObject({ published: false, version: 0 });
    expect(((await call("GET", "/games?limit=60")).body.games as GameRecord[]).map((g) => g.id)).not.toContain(job.gameId);
    expect((await call("POST", `/games/${job.gameId}/publish`, { editToken: "nope" })).status).toBe(403);
    const pub = (await call("POST", `/games/${job.gameId}/publish`, { editToken })).body.game as GameRecord;
    expect(pub).toMatchObject({ published: true, version: 1 });
    expect(((await call("GET", "/games?limit=60")).body.games as GameRecord[]).map((g) => g.id)).toContain(job.gameId);
  });

  it("reports what a finished game reused from similar games", async () => {
    const { job } = await finish("A tiny knight climbs a frozen mountain [reuse]");
    expect(job.reuse?.lines.length).toBeGreaterThan(0);
    expect(job.reuse?.games).toBeGreaterThan(0);
    expect(job.summary).not.toMatch(/\[reuse\]/);
  });

  it("asks the difficulty up front; the answer reaches the game record and the playtest line", async () => {
    const created = await call("POST", "/jobs", { prompt: "A really hard climb up a frozen mountain" });
    const job = created.body.job as Job;
    const q = job.questions!.find((x) => x.id === "difficulty")!;
    expect(q).toMatchObject({ group: "Play", default: "tough" });
    expect(q.advanced).toBeUndefined();
    expect(q.options.map((o) => o.label)).toEqual(["Relaxed", "Balanced", "Tough"]);

    vi.useFakeTimers({ toFake: ["Date"] });
    const t0 = Date.now();
    await call("POST", `/jobs/${job.id}/start`, { answers: { difficulty: "relaxed" } });
    vi.setSystemTime(t0 + 30_000);
    let j = (await call("GET", `/jobs/${job.id}`)).body.job as Job;
    expect(j.playtest).toBeUndefined();
    await call("POST", `/jobs/${job.id}/shots`, { shots: [] });
    vi.setSystemTime(t0 + 40_000);
    j = (await call("GET", `/jobs/${job.id}`)).body.job as Job;
    expect(j.status).toBe("done");
    expect(j.playtest).toEqual({ difficulty: "relaxed", line: expect.stringContaining(`Playtested for a relaxed game: our ${TEST_PLAYER.newcomer}, ${TEST_PLAYER_NOTE}, `) });
    const game = (await call("GET", `/games/${j.gameId}`)).body.game as { difficulty?: string };
    expect(game.difficulty).toBe("relaxed");
  });

  it("the design sheet and plan review: plan, refused change, revision, build", async () => {
    const created = await call("POST", "/jobs", { prompt: "A lighthouse keeper on a stormy island" });
    const job = created.body.job as Job;
    const kinds = new Set(job.questions!.map((q) => q.kind));
    expect([...kinds].sort()).toEqual(["many", "one", "text"]);
    expect((await call("POST", `/jobs/${job.id}/start`, { answers: {}, notes: "please refuse this" })).status).toBe(422);

    vi.useFakeTimers({ toFake: ["Date"] });
    const t0 = Date.now();
    let j = (await call("POST", `/jobs/${job.id}/start`, { answers: {}, notes: "A pet crow.", review: true })).body.job as Job;
    expect(j.status).toBe("running");
    vi.setSystemTime(t0 + 10_000);
    j = (await call("GET", `/jobs/${job.id}`)).body.job as Job;
    expect(j.status).toBe("review");
    expect(j.plan?.title).toBeTruthy();
    expect(j.plan?.caveats).toEqual(["Your note: A pet crow."]);
    expect((await call("POST", `/jobs/${job.id}/approve`, { editToken: "nope" })).status).toBe(403);
    expect((await call("POST", `/jobs/${job.id}/approve`, { editToken: job.editToken, changes: "please refuse" })).status).toBe(422);
    await call("POST", `/jobs/${job.id}/approve`, { editToken: job.editToken, changes: "More storms" });
    vi.setSystemTime(t0 + 20_000);
    j = (await call("GET", `/jobs/${job.id}`)).body.job as Job;
    expect(j.status).toBe("review");
    expect(j.planRound).toBe(1);
    expect(j.plan?.pitch).toContain("More storms");
    await call("POST", `/jobs/${job.id}/approve`, { editToken: job.editToken });
    vi.setSystemTime(t0 + 23_000);
    j = (await call("GET", `/jobs/${job.id}`)).body.job as Job;
    expect(j.status).toBe("running");
    expect(j.plan).toBeTruthy();
  });

  it("carries the sheet's controls into the built game and saves the creator's controls", async () => {
    const job = (await call("POST", "/jobs", { prompt: "A tiny knight climbs a frozen mountain" })).body.job as Job;
    expect((await call("POST", `/jobs/${job.id}/start`, { answers: {}, controls: { keyboard: { jump: ["KeyE"] } } })).status).toBe(400);
    vi.useFakeTimers({ toFake: ["Date"] });
    const t0 = Date.now();
    await call("POST", `/jobs/${job.id}/start`, { answers: {}, controls: { keyboard: { jump: ["KeyZ"] } } });
    vi.setSystemTime(t0 + 30_000);
    await call("POST", `/jobs/${job.id}/shots`, { shots: [] });
    vi.setSystemTime(t0 + 40_000);
    const done = (await call("GET", `/jobs/${job.id}`)).body.job as Job;
    expect(done.status).toBe("done");
    const bundleAt = async (specUrl: string) => (await call("GET", specUrl.replace(/^\/api/, ""))).body as { spec: { controls?: unknown } };
    let game = (await call("GET", `/games/${done.gameId}`)).body.game as { specUrl: string; version: number; published: boolean };
    expect((await bundleAt(game.specUrl)).spec.controls).toEqual({ keyboard: { jump: ["KeyZ"] } });

    // The token travels in the x-edit-token header only, as on the server.
    const tok = { "x-edit-token": job.editToken! };
    expect((await call("POST", `/games/${done.gameId}/controls`, { editToken: job.editToken, controls: {} })).status).toBe(401);
    expect((await call("POST", `/games/${done.gameId}/controls`, { controls: {} }, { "x-edit-token": "nope" })).status).toBe(403);
    expect((await call("POST", `/games/${done.gameId}/controls`, { controls: { keyboard: { attack: ["Space"] } } }, tok)).status).toBe(400);
    await call("POST", `/games/${done.gameId}/publish`, { editToken: job.editToken });
    const saved = await call("POST", `/games/${done.gameId}/controls`, { controls: { keyboard: { item: ["KeyR"] } } }, tok);
    game = saved.body.game as typeof game;
    expect(game).toMatchObject({ published: true, version: 2 });
    expect((await bundleAt(game.specUrl)).spec.controls).toEqual({ keyboard: { item: ["KeyR"] } });
    game = (await call("POST", `/games/${done.gameId}/controls`, { controls: {} }, tok)).body.game as typeof game;
    expect((await bundleAt(game.specUrl)).spec.controls).toBeUndefined();
  });

  it("offers SubQ Savant in health and honours it only when offered", async () => {
    const health = (await call("GET", "/health")).body;
    expect(health).toMatchObject({ ok: true, models: ["savant"] });
    expect(health.accessCode).toBeUndefined();

    const savant = (await call("POST", "/jobs", { prompt: "A tiny knight climbs a frozen mountain", model: "savant" })).body.job as Job;
    expect(savant.model).toBe("savant");
    expect(((await call("GET", `/jobs/${savant.id}`)).body.job as Job).model).toBe("savant");
    const plain = (await call("POST", "/jobs", { prompt: "A tiny knight climbs a frozen mountain" })).body.job as Job;
    expect(plain.model).toBeUndefined();

    vi.stubEnv("MOCK_API_MODELS", "");
    try {
      expect((await call("GET", "/health")).body.models).toBeUndefined();
      const dropped = (await call("POST", "/jobs", { prompt: "A tiny knight climbs a frozen mountain", model: "savant" })).body.job as Job;
      expect(dropped.model).toBeUndefined();
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it("asks for an access code when MOCK_API_ACCESS_CODE is set", async () => {
    vi.stubEnv("MOCK_API_ACCESS_CODE", "friends");
    try {
      expect((await call("GET", "/health")).body.accessCode).toBe(true);
      expect((await call("POST", "/jobs", { prompt: "A tiny knight climbs a frozen mountain" })).status).toBe(401);
      expect((await call("POST", "/jobs", { prompt: "A tiny knight climbs a frozen mountain", accessCode: "friends" })).status).toBe(200);
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it("refuses kindly at intake", async () => {
    const j = (await call("POST", "/jobs", { prompt: "please [refuse] this one" })).body.job as Job;
    expect(j.status).toBe("failed");
    expect(j.error).toBeTruthy();
  });

  it("a refusal after the rewrite and the playtest uses no edit and says so on the job (only a published edit uses one)", async () => {
    const created = (await call("POST", "/jobs", { prompt: "A tiny knight climbs a frozen mountain" })).body.job as Job;
    vi.useFakeTimers({ toFake: ["Date"] });
    let t = Date.now();
    await call("POST", `/jobs/${created.id}/start`, { answers: {} });
    vi.setSystemTime((t += 30_000));
    await call("GET", `/jobs/${created.id}`);
    await call("POST", `/jobs/${created.id}/shots`, { shots: [] });
    vi.setSystemTime((t += 10_000));
    const id = ((await call("GET", `/jobs/${created.id}`)).body.job as Job).gameId!;
    const token = created.editToken!;
    const game = async () => (await call("GET", `/games/${id}`, undefined, { "x-edit-token": token })).body.game as GameRecord;
    const late = (await call("POST", `/games/${id}/revise`, { editToken: token, prompt: "latelimit change" })).body.job as Job;
    vi.setSystemTime((t += 20_000));
    expect((await call("GET", `/jobs/${late.id}`)).body.job).toMatchObject({ status: "failed", revision: { outcome: "refused", counted: false } });
    expect((await game()).version).toBe(1);
    expect((await game()).revisions).toMatchObject({ used: 0, history: [], attempts: 1, attemptLimit: 9 });
    const imp = (await call("POST", `/games/${id}/revise`, { editToken: token, prompt: "an impossible change" })).body.job as Job;
    vi.setSystemTime((t += 20_000));
    expect((await call("GET", `/jobs/${imp.id}`)).body.job).toMatchObject({ revision: { outcome: "unsupported", counted: false } });
    expect((await game()).revisions).toMatchObject({ used: 0, attempts: 2 });
  });

  it("nine attempts of any outcome, then revision_broken with the attempts sentence", async () => {
    const created = (await call("POST", "/jobs", { prompt: "A tiny knight climbs a frozen mountain" })).body.job as Job;
    vi.useFakeTimers({ toFake: ["Date"] });
    let t = Date.now();
    await call("POST", `/jobs/${created.id}/start`, { answers: {} });
    vi.setSystemTime((t += 30_000));
    await call("GET", `/jobs/${created.id}`);
    await call("POST", `/jobs/${created.id}/shots`, { shots: [] });
    vi.setSystemTime((t += 10_000));
    const id = ((await call("GET", `/jobs/${created.id}`)).body.job as Job).gameId!;
    const token = created.editToken!;
    for (let i = 0; i < REVISION_LIMITS.jobsPerGame; i++) {
      // Two a day apart keep the daily cap out of the way.
      if (i === 4) vi.setSystemTime((t += 86_400_000));
      const p = i < 2 ? `A real change ${i}` : `nothing at all ${i}`;
      expect((await call("POST", `/games/${id}/revise`, { editToken: token, prompt: p })).status).toBe(200);
      vi.setSystemTime((t += 20_000));
    }
    const g = (await call("GET", `/games/${id}`, undefined, { "x-edit-token": token })).body.game as GameRecord;
    expect(g.revisions).toMatchObject({ used: 2, attempts: 9, attemptLimit: 9 });
    const tenth = await call("POST", `/games/${id}/revise`, { editToken: token, prompt: "One more" });
    expect(tenth).toMatchObject({ status: 409, body: { code: "revision_broken", error: "This game has had the most edit attempts it allows. Edits that were not published did not use your 3 edits, but every attempt counts toward this limit." } });
  });

  it("revises a finished game: hooks, the limit of three, one at a time, history and versions", async () => {
    // Make a game the quick way: a job through to done.
    const created = (await call("POST", "/jobs", { prompt: "A tiny knight climbs a frozen mountain" })).body.job as Job;
    vi.useFakeTimers({ toFake: ["Date"] });
    let t = Date.now();
    await call("POST", `/jobs/${created.id}/start`, { answers: {} });
    vi.setSystemTime((t += 30_000));
    await call("GET", `/jobs/${created.id}`);
    await call("POST", `/jobs/${created.id}/shots`, { shots: [] });
    vi.setSystemTime((t += 10_000));
    const built = (await call("GET", `/jobs/${created.id}`)).body.job as Job;
    const id = built.gameId!;
    const token = created.editToken!;
    const game = async (withToken = true) => (await call("GET", `/games/${id}`, undefined, withToken ? { "x-edit-token": token } : {})).body.game as GameRecord;

    // Players see no revisions; the creator sees an empty count.
    expect((await game(false)).revisions).toBeUndefined();
    expect((await call("GET", `/games/${id}`, undefined, { "x-edit-token": "wrong" })).body.game).not.toHaveProperty("revisions");
    expect((await game()).revisions).toEqual({ used: 0, limit: REVISION_LIMITS.perGame, history: [], attempts: 0, attemptLimit: REVISION_LIMITS.jobsPerGame });

    // The request is checked first.
    expect((await call("POST", `/games/${id}/revise`, { prompt: "x" })).status).toBe(401);
    expect((await call("POST", `/games/${id}/revise`, { editToken: "nope", prompt: "x" })).status).toBe(403);
    expect((await call("POST", `/games/${id}/revise`, { editToken: token, prompt: "  " })).status).toBe(400);
    expect((await call("POST", `/games/${id}/revise`, { editToken: token, prompt: "a".repeat(REVISION_LIMITS.promptChars + 1) })).status).toBe(400);
    const refused = await call("POST", `/games/${id}/revise`, { editToken: token, prompt: "please refuse this" });
    expect(refused.status).toBe(422);
    expect(refused.body).toMatchObject({ code: "refused" });

    // Unsupported: fails fast with suggestions and uses nothing.
    const imp = (await call("POST", `/games/${id}/revise`, { editToken: token, prompt: "Make it an impossible racing game" })).body.job as Job;
    expect(imp).toMatchObject({ status: "running", revision: { gameId: id, n: 1 } });
    expect((await game()).revisions?.activeJobId).toBe(imp.id);
    const busy = await call("POST", `/games/${id}/revise`, { editToken: token, prompt: "Make the boss easier" });
    expect(busy).toMatchObject({ status: 409, body: { code: "revision_running" } });
    vi.setSystemTime((t += 20_000));
    const impDone = (await call("GET", `/jobs/${imp.id}`)).body.job as Job;
    expect(impDone).toMatchObject({ status: "failed", revision: { outcome: "unsupported" } });
    expect(impDone.error).toBeTruthy();
    expect(impDone.revision?.suggestions?.length).toBeGreaterThan(0);
    expect((await game()).revisions).toMatchObject({ used: 0, history: [] });
    expect((await game()).revisions?.activeJobId).toBeUndefined();

    // Unproven, unchanged and a fault: the version stays and none uses an edit or is listed (only a published edit does).
    for (const [word, outcome] of [["unproven", "unproven"], ["nothing", "unchanged"], ["explode", "failed"]] as const) {
      const j = (await call("POST", `/games/${id}/revise`, { editToken: token, prompt: `${word} at all` })).body.job as Job;
      vi.setSystemTime((t += 20_000));
      expect((await call("GET", `/jobs/${j.id}`)).body.job).toMatchObject({ status: "failed", revision: { outcome, counted: false } });
      expect((await game()).version).toBe(1);
      expect((await game()).revisions).toMatchObject({ used: 0, history: [] });
    }
    expect((await game()).revisions?.attempts).toBe(4);

    // Three published edits, each the next version with a history entry.
    for (let n = 1; n <= 3; n++) {
      const r = await call("POST", `/games/${id}/revise`, { editToken: token, prompt: `Make the last boss easier, round ${n}` });
      expect(r.status).toBe(200);
      const job = r.body.job as Job;
      expect(job.revision).toEqual({ gameId: id, n });
      vi.setSystemTime((t += 3_000));
      const mid = (await call("GET", `/jobs/${job.id}`)).body.job as Job;
      expect(mid.status).toBe("running");
      expect(mid.stages.some((s) => s.status === "running")).toBe(true);
      vi.setSystemTime((t += 20_000));
      const done = (await call("GET", `/jobs/${job.id}`)).body.job as Job;
      expect(done).toMatchObject({ status: "done", pct: 100, revision: { outcome: "published", version: n + 1, counted: true } });
      expect(done.revision?.changes?.length).toBeGreaterThan(0);
      const g = await game();
      expect(g.version).toBe(n + 1);
      expect(g.specUrl).toContain(`v=${n + 1}`);
      expect(g.revisions).toMatchObject({ used: n, limit: 3 });
      expect(g.revisions?.history.at(-1)).toMatchObject({ n, version: n + 1, prompt: `Make the last boss easier, round ${n}` });
      expect(g.revisions?.history.at(-1)?.outcome).toBeUndefined();
    }
    const fourth = await call("POST", `/games/${id}/revise`, { editToken: token, prompt: "One more please" });
    expect(fourth).toMatchObject({ status: 409, body: { code: "revision_limit", error: "You have used all 3 edits for this game." } });
  });
});
