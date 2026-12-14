import { afterEach, describe, expect, it, vi } from "vitest";
import type { GameRecord, Job } from "@gen/spec";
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

    expect((await call("POST", `/games/${done.gameId}/controls`, { editToken: "nope", controls: {} })).status).toBe(403);
    expect((await call("POST", `/games/${done.gameId}/controls`, { editToken: job.editToken, controls: { keyboard: { attack: ["Space"] } } })).status).toBe(400);
    await call("POST", `/games/${done.gameId}/publish`, { editToken: job.editToken });
    const saved = await call("POST", `/games/${done.gameId}/controls`, { editToken: job.editToken, controls: { keyboard: { item: ["KeyR"] } } });
    game = saved.body.game as typeof game;
    expect(game).toMatchObject({ published: true, version: 2 });
    expect((await bundleAt(game.specUrl)).spec.controls).toEqual({ keyboard: { item: ["KeyR"] } });
    game = (await call("POST", `/games/${done.gameId}/controls`, { editToken: job.editToken, controls: {} })).body.game as typeof game;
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
});
