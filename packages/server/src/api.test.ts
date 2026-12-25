import { describe, expect, it } from "vitest";
import { HUD_AUTO_KITS, TEST_PLAYER, TEST_PLAYER_NOTE, type GameBundle, type GameRecord, type Job } from "@gen/spec";
const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
import { makeTestServer, pollJob, req } from "./testing";
import { FAILED_MESSAGE } from "./jobs/run";
import { spentTodayUsd } from "./guards";

const SHOT = "data:image/webp;base64,UklGRhoAAABXRUJQVlA4TA0AAAAvAAAAEAcQERGIiP4HAA==";

async function body<T>(res: Response): Promise<T> {
  return (await res.json()) as T;
}

const pathOf = (url: string) => new URL(url).pathname;

describe("full flow", () => {
  it("creates, starts, polls, takes shots, finishes with the game published, and serves it", async () => {
    const { handler, deps } = makeTestServer();

    const created = await handler(req("POST", "/api/jobs", { prompt: "a fox who delivers letters at night" }));
    expect(created.status).toBe(201);
    const { job: j0 } = await body<{ job: Job }>(created);
    expect(j0.status).toBe("questions");
    expect(j0.questions?.length).toBeGreaterThan(0);
    expect(j0.editToken).toBeUndefined();
    expect(j0.stages.find((s) => s.id === "intake")?.status).toBe("done");
    expect(JSON.stringify(j0)).not.toContain("203.0.113.7");

    const started = await handler(req("POST", `/api/jobs/${j0.id}/start`, { answers: { view: "top" } }));
    expect(started.status).toBe(200);
    const { job: j1 } = await body<{ job: Job }>(started);
    expect(j1.status).toBe("running");
    expect(j1.answers).toEqual({ view: "top", camera: "chase", difficulty: "standard", length: "standard", features: "interiors,bystanders", hud: "auto", notes: "" });
    const token = j1.editToken!;
    expect(token).toMatch(/^[A-Za-z0-9_-]{20,}$/);

    const waiting = await pollJob(handler, j0.id, (j) => j.status === "needs_shots");
    expect(waiting.draftBundleUrl).toMatch(/^http:\/\/test\.local\/api\/files\/games\/.+\/bundle\.json$/);
    expect(waiting.reveal.title).toBe("The Last Lantern Route");
    expect(waiting.editToken).toBeUndefined();

    const draft = await handler(req("GET", pathOf(waiting.draftBundleUrl!)));
    expect(draft.status).toBe(200);
    expect(draft.headers.get("access-control-allow-origin")).toBe("*");
    const bundle = await body<GameBundle>(draft);
    expect(bundle.spec.meta.view).toBe("top");

    const shots = await handler(req("POST", `/api/jobs/${j0.id}/shots`, { shots: [{ label: "start", dataUrl: SHOT }] }));
    expect(shots.status).toBe(200);

    const done = await pollJob(handler, j0.id, (j) => j.status === "done" || j.status === "failed");
    expect(done.status).toBe("done");
    expect(done.pct).toBe(100);
    expect(done.gameId).toBeTruthy();
    expect(done.draftBundleUrl).toBeUndefined();
    expect(done.stages.find((s) => s.id === "verify")?.note).toBe("1 screenshots judged");
    expect(done.stages.find((s) => s.id === "repair")?.status).toBe("skipped");
    expect(done.cost!.usd).toBeCloseTo(0.001 + 0.1, 6);
    expect(await spentTodayUsd(deps.storage)).toBeCloseTo(0.101, 6);

    const mine = await body<{ job: Job }>(await handler(req("GET", `/api/jobs/${j0.id}`, undefined, { "x-edit-token": token })));
    expect(mine.job.editToken).toBe(token);
    const wrong = await body<{ job: Job }>(await handler(req("GET", `/api/jobs/${j0.id}`, undefined, { "x-edit-token": "nope" })));
    expect(wrong.job.editToken).toBeUndefined();
    const inUrl = await body<{ job: Job }>(await handler(req("GET", `/api/jobs/${j0.id}?editToken=${encodeURIComponent(token)}`)));
    expect(inUrl.job.editToken).toBeUndefined();

    const gameId = done.gameId!;
    const g0 = await body<{ game: GameRecord }>(await handler(req("GET", `/api/games/${gameId}`)));
    expect(g0.game).toMatchObject({ id: gameId, published: true, version: 1, title: "The Last Lantern Route", view: "top" });
    expect(g0.game.thumbUrl).toMatch(/\/api\/files\/games\/.+\/a\/[0-9a-f]{10}-titlecard\.png$/);
    expect(Object.keys(g0.game).sort()).toEqual(
      ["assetsUrl", "contentVersion", "createdAt", "difficulty", "id", "published", "render", "specUrl", "synopsis", "tagline", "thumbUrl", "title", "version", "view"],
    );
    const thumb = await handler(req("GET", pathOf(g0.game.thumbUrl)));
    expect(thumb.headers.get("content-type")).toBe("image/png");
    expect(g0.game.specUrl).toBe(`http://test.local/api/files/games/${gameId}/v1/bundle.json`);
    const spec = await body<GameBundle>(await handler(req("GET", pathOf(g0.game.specUrl))));
    expect(spec.spec.meta.title).toBe("The Last Lantern Route");
    expect((await handler(req("GET", pathOf(g0.game.assetsUrl)))).status).toBe(200);

    const list = await body<{ games: GameRecord[] }>(await handler(req("GET", "/api/games?limit=5")));
    expect(list.games.map((g) => g.id)).toEqual([gameId]);

    expect((await handler(req("POST", `/api/games/${gameId}/publish`, {}))).status).toBe(401);
    const forbidden = await handler(req("POST", `/api/games/${gameId}/publish`, { editToken: "wrong-token" }));
    expect(forbidden.status).toBe(403);
    expect(await body(forbidden)).toEqual({ error: expect.any(String), code: "forbidden" });
    const again = await body<{ game: GameRecord }>(
      await handler(req("POST", `/api/games/${gameId}/publish`, {}, { "x-edit-token": token })),
    );
    expect(again.game.version).toBe(1);
    expect((await handler(req("GET", pathOf(g0.game.specUrl)))).status).toBe(200);
  });

  it("a draft made before automatic publishing stays private until its creator publishes it", async () => {
    const { handler, deps } = makeTestServer();
    const bundle = { spec: { meta: { title: "Old Draft", tagline: "t", synopsis: "s", view: "side", render: "2d" } }, assets: { base: "", slots: {}, assets: [] }, balance: {} } as unknown as GameBundle;
    await deps.storage.putFile("games/olddraft00000001/draft/abc/bundle.json", new TextEncoder().encode(JSON.stringify(bundle)), { contentType: "application/json" });
    await deps.storage.putFile("games/olddraft00000001/draft/abc/assets.json", new TextEncoder().encode("{}"), { contentType: "application/json" });
    const { hashToken } = await import("./util");
    await deps.storage.putGame({
      id: "olddraft00000001", title: "Old Draft", tagline: "t", synopsis: "s", view: "side", render: "2d", version: 0, specUrl: "x", assetsUrl: "y", thumbUrl: "",
      published: false, createdAt: 1, editTokenHash: hashToken("old-token"), jobId: "j", draftKey: "games/olddraft00000001/draft/abc/bundle.json", draftAssetsKey: "games/olddraft00000001/draft/abc/assets.json",
    });
    expect((await body<{ games: GameRecord[] }>(await handler(req("GET", "/api/games")))).games).toEqual([]);
    expect((await body<{ game: GameRecord }>(await handler(req("GET", "/api/games/olddraft00000001")))).game.published).toBe(false);
    const pub = await body<{ game: GameRecord }>(await handler(req("POST", "/api/games/olddraft00000001/publish", { editToken: "old-token" })));
    expect(pub.game).toMatchObject({ published: true, version: 1, title: "Old Draft" });
    expect((await body<{ games: GameRecord[] }>(await handler(req("GET", "/api/games")))).games.map((g) => g.id)).toEqual(["olddraft00000001"]);
  });

  it("stores a reference card per published game and tells the creator of a later similar game what was reused", async () => {
    const { handler, deps } = makeTestServer({ SHOTS_WAIT_MS: "20" });
    const make = async (prompt: string, start: Record<string, unknown>) => {
      const { job } = await body<{ job: Job }>(await handler(req("POST", "/api/jobs", { prompt })));
      await handler(req("POST", `/api/jobs/${job.id}/start`, start));
      return pollJob(handler, job.id, (j) => j.status === "done" || j.status === "failed");
    };
    const first = await make("knight climbs a frozen mountain", {});
    expect(first.status).toBe("done");
    expect(first.reuse).toBeUndefined();
    const cards = await deps.storage.listReferences();
    expect(cards).toHaveLength(1);
    expect(cards[0]).toMatchObject({ gameId: first.gameId, version: 1, mature: false, what: { kind: "regional", view: "side" } });
    const text = JSON.stringify(cards[0]).toLowerCase();
    for (const banned of ["emberwake", first.reveal.title!.toLowerCase(), first.reveal.tagline!.toLowerCase()]) expect(text).not.toContain(banned);

    const second = await make("another knight on another mountain", {});
    expect(second.reuse).toMatchObject({ games: 1, lines: [expect.stringContaining("1 published game like this one"), expect.any(String)] });
    const other = await make("a fox who delivers letters at night", { answers: { view: "top" } });
    expect(other.status).toBe("done");
    expect(other.reuse).toBeUndefined();
    expect(await deps.storage.listReferences()).toHaveLength(3);

    const mature = await make("a knight with a gun on a mountain", { mature: true });
    expect((await deps.storage.getReference(mature.gameId!))!.mature).toBe(true);
    expect(mature.reuse).toMatchObject({ games: 2 });
    const after = await make("a third knight and a third mountain", {});
    expect(after.reuse).toMatchObject({ games: 2 });
  });

  it("writes cards for games published before cards existed, a few per job, and never for drafts", async () => {
    const { handler, deps } = makeTestServer({ SHOTS_WAIT_MS: "20" });
    const fixture = Object.values((await import("@gen/spec/fixtures")).FIXTURES)[0]!;
    const bytes = new TextEncoder().encode(JSON.stringify({ spec: fixture, assets: { base: "", slots: {}, assets: [] }, balance: {} }));
    const old = (n: number, published: boolean) => ({
      id: `oldgame${String(n).padStart(9, "0")}`, title: "Old", tagline: "", synopsis: "", view: "side" as const, render: "2d" as const, version: published ? 1 : 0, specUrl: "", assetsUrl: "", thumbUrl: "",
      published, createdAt: n, publishedAt: n, editTokenHash: "h", jobId: "j", draftKey: `games/oldgame${String(n).padStart(9, "0")}/draft/x/bundle.json`, draftAssetsKey: "",
    });
    for (let n = 1; n <= 6; n++) {
      const g = old(n, n !== 6);
      await deps.storage.putFile(g.draftKey, bytes, { contentType: "application/json" });
      await deps.storage.putGame(g);
    }
    const { job } = await body<{ job: Job }>(await handler(req("POST", "/api/jobs", { prompt: "knight climbs a frozen mountain" })));
    await handler(req("POST", `/api/jobs/${job.id}/start`, {}));
    const done = await pollJob(handler, job.id, (j) => j.status === "done" || j.status === "failed");
    const ids = (await deps.storage.listReferences()).map((c) => c.gameId).sort();
    expect(ids).toEqual([done.gameId!, "oldgame000000002", "oldgame000000003", "oldgame000000004", "oldgame000000005"].sort());
    expect(done.reuse).toMatchObject({ games: 4 });
    expect(await deps.storage.getReference("oldgame000000006")).toBeNull();
    expect(await deps.storage.getReference("oldgame000000005")).toMatchObject({ version: 1, what: { kind: "regional" } });
  });

  it("no API route returns a build record: it is for operators only", async () => {
    const { handler, deps } = makeTestServer({ SHOTS_WAIT_MS: "20" });
    const { job } = await body<{ job: Job }>(await handler(req("POST", "/api/jobs", { prompt: "knight climbs a frozen mountain" })));
    const started = await body<{ job: Job }>(await handler(req("POST", `/api/jobs/${job.id}/start`, {})));
    const done = await pollJob(handler, job.id, (j) => j.status === "done" || j.status === "failed");
    let record: string | null = null;
    for (let i = 0; i < 150 && !record; i++) {
      record = await deps.storage.getBuildRecord(job.id);
      if (!record) await new Promise((r) => setTimeout(r, 20));
    }
    expect(record).toBeTruthy();
    const fields = Object.keys(JSON.parse(record!)).filter((k) => !["v", "jobId", "gameId", "outcome", "cost", "changes", "failure"].includes(k));
    expect(fields.length).toBeGreaterThan(0);
    const token = started.job.editToken!;
    const views = [
      await body<{ job: Record<string, unknown> }>(await handler(req("GET", `/api/jobs/${job.id}`))).then((b) => b.job),
      await body<{ job: Record<string, unknown> }>(await handler(req("GET", `/api/jobs/${job.id}`, undefined, { "x-edit-token": token }))).then((b) => b.job),
      await body<{ game: Record<string, unknown> }>(await handler(req("GET", `/api/games/${done.gameId}`))).then((b) => b.game),
      await body<{ game: Record<string, unknown> }>(await handler(req("GET", `/api/games/${done.gameId}`, undefined, { "x-edit-token": token }))).then((b) => b.game),
    ];
    for (const view of views) {
      for (const k of ["record", "build", "sections", "ladder", "repair", "report", "breakdown", "timings"]) expect(view).not.toHaveProperty(k);
    }
    for (const path of [`/api/builds/${job.id}`, `/api/jobs/${job.id}/build`, `/api/jobs/${job.id}/record`, `/api/files/builds/${job.id}.json`, `/api/files/db/builds/${job.id}.json`]) {
      expect((await handler(req("GET", path))).status).toBe(404);
    }
  });

  it("pages the gallery: newest first, `next` while older games exist, every game reachable once", async () => {
    const { handler, deps } = makeTestServer();
    for (let n = 1; n <= 7; n++) {
      await deps.storage.putGame({ id: `pagegame0000000${n}`, title: `G${n}`, tagline: "", synopsis: "", view: "side", render: "2d", version: 1, specUrl: "", assetsUrl: "", thumbUrl: "", published: true, createdAt: n, publishedAt: 1000 + n, editTokenHash: "", jobId: "", draftKey: "", draftAssetsKey: "" });
    }
    const seen: string[] = [];
    let before: number | undefined;
    let pages = 0;
    for (;;) {
      const page = await body<{ games: GameRecord[]; next?: number }>(await handler(req("GET", `/api/games?limit=3${before ? `&before=${before}` : ""}`)));
      seen.push(...page.games.map((g) => g.title));
      pages++;
      if (!page.next) break;
      before = page.next;
    }
    expect(seen).toEqual(["G7", "G6", "G5", "G4", "G3", "G2", "G1"]);
    expect(pages).toBe(3);
    expect((await body<{ next?: number }>(await handler(req("GET", "/api/games?limit=7")))).next).toBeUndefined();
    expect((await handler(req("GET", "/api/games?before=soon"))).status).toBe(400);
  });

  it("lists ordinary games alone with variants=0: full pages and every game once when the newest games are variants", async () => {
    const { handler, deps } = makeTestServer();
    const record = (id: string, title: string, at: number) => ({ id, title, tagline: "", synopsis: "", view: "side" as const, render: "2d" as const, version: 1, specUrl: "", assetsUrl: "", thumbUrl: "", published: true, createdAt: at, publishedAt: at, editTokenHash: "", jobId: "", draftKey: "", draftAssetsKey: "" });
    const mark = (key: string) => ({ set: "hud-test", key, label: `Look ${key}`, tag: "HUD", name: "A test set", question: "Which one?" });
    for (let n = 1; n <= 7; n++) await deps.storage.putGame(record(`plaingame000000${n}`, `G${n}`, 1000 + n));
    for (let n = 1; n <= 9; n++) await deps.storage.putGame({ ...record(`variantgame0000${n}`, `V${n}`, n === 9 ? 1003.5 : 2000 + n), variant: mark(`A${n}`) });

    const list = async (query: string) => body<{ games: GameRecord[]; next?: number }>(await handler(req("GET", `/api/games?${query}`)));
    const first = await list("limit=3&variants=0");
    expect(first.games.map((g) => g.title)).toEqual(["G7", "G6", "G5"]);
    expect(first.next).toBe(1005);

    const seen: string[] = [];
    let before: number | undefined;
    let pages = 0;
    for (;;) {
      const page = await list(`limit=3&variants=0${before ? `&before=${before}` : ""}`);
      expect(page.games.some((g) => g.variant)).toBe(false);
      seen.push(...page.games.map((g) => g.title));
      pages++;
      if (!page.next) break;
      before = page.next;
    }
    expect(seen).toEqual(["G7", "G6", "G5", "G4", "G3", "G2", "G1"]);
    expect(pages).toBe(3);
    expect((await list("limit=7&variants=0")).next).toBeUndefined();

    const all = await list("limit=3");
    expect(all.games.map((g) => g.title)).toEqual(["V8", "V7", "V6"]);
    expect(all.games[0]!.variant).toMatchObject({ set: "hud-test", key: "A8" });
    expect((await list("limit=3&variants=1")).games).toEqual(all.games);
    expect((await list("limit=50")).games).toHaveLength(16);
    expect((await handler(req("GET", "/api/games?variants=no"))).status).toBe(400);

    const sets = await body<{ sets: { set: string; games: GameRecord[] }[] }>(await handler(req("GET", "/api/variants")));
    expect(sets.sets.map((s) => [s.set, s.games.length])).toEqual([["hud-test", 9]]);
  });

  it("a failed job makes no game", async () => {
    const { handler, deps } = makeTestServer();
    const orig = console.error;
    console.error = () => {};
    try {
      const { job } = await body<{ job: Job }>(await handler(req("POST", "/api/jobs", { prompt: "this game will explode" })));
      const started = await body<{ job: Job }>(await handler(req("POST", `/api/jobs/${job.id}/start`, {})));
      await pollJob(handler, job.id, (j) => j.status === "failed");
      const stored = await deps.storage.getJob(job.id);
      expect(await deps.storage.getGame(stored!.gameId!)).toBeNull();
      expect(started.job.gameId).toBeTruthy();
      expect(await deps.storage.listPublishedGames(10)).toEqual([]);
      expect(await deps.storage.listReferences()).toEqual([]);
    } finally {
      console.error = orig;
    }
  });

  it("the fixture sheet asks how the screen should look, and the answer reaches the spec", async () => {
    const { handler } = makeTestServer({ SHOTS_WAIT_MS: "50" });
    const make = async (answers: Record<string, string>) => {
      const { job } = await body<{ job: Job }>(await handler(req("POST", "/api/jobs", { prompt: "a knight climbs a frozen mountain" })));
      await handler(req("POST", `/api/jobs/${job.id}/start`, { answers }));
      const done = await pollJob(handler, job.id, (j) => j.status === "done" || j.status === "failed");
      expect(done.status).toBe("done");
      const { game } = await body<{ game: GameRecord }>(await handler(req("GET", `/api/games/${done.gameId}`)));
      return { job, spec: (await body<GameBundle>(await handler(req("GET", pathOf(game.specUrl))))).spec };
    };
    const picked = await make({ hud: "pixel" });
    const q = picked.job.questions!.find((x) => x.id === "hud")!;
    expect(q).toMatchObject({ kind: "one", group: "World", default: "auto", advanced: true, text: "How should the screen look?" });
    expect(q.options.map((o) => o.id)).toEqual(["auto", ...HUD_AUTO_KITS]);
    expect(q.options.every((o) => o.label && o.hint)).toBe(true);
    expect(picked.spec.meta.hud).toEqual({ kit: "pixel" });
    expect((await make({})).spec.meta.hud).toBeUndefined();
    expect((await make({ hud: "auto" })).spec.meta.hud).toBeUndefined();
  });

  it("the difficulty answer reaches the spec, the game card and the playtest line", async () => {
    const { handler } = makeTestServer({ SHOTS_WAIT_MS: "50" });
    const { job } = await body<{ job: Job }>(await handler(req("POST", "/api/jobs", { prompt: "a knight climbs a frozen mountain" })));
    const q = job.questions!.find((x) => x.id === "difficulty")!;
    expect(q).toMatchObject({ group: "Play", default: "standard" });
    expect(q.advanced).toBeUndefined();
    expect(q.options.map((o) => o.label)).toEqual(["Relaxed", "Balanced", "Tough"]);
    const hard = await body<{ job: Job }>(await handler(req("POST", "/api/jobs", { prompt: "a really hard climb up a frozen mountain" })));
    expect(hard.job.questions!.find((x) => x.id === "difficulty")!.default).toBe("tough");

    await handler(req("POST", `/api/jobs/${job.id}/start`, { answers: { difficulty: "tough" } }));
    const done = await pollJob(handler, job.id, (j) => j.status === "done" || j.status === "failed");
    expect(done.status).toBe("done");
    expect(done.playtest).toEqual({ difficulty: "tough", line: expect.stringMatching(new RegExp(`^Playtested for a tough game: our ${escapeRe(TEST_PLAYER.practised)}, ${escapeRe(TEST_PLAYER_NOTE)}, beat .+ on the third try and finished in about \\d+ minutes\\.$`)) });
    const { game } = await body<{ game: GameRecord }>(await handler(req("GET", `/api/games/${done.gameId}`)));
    expect(game.difficulty).toBe("tough");
    const bundle = await body<GameBundle>(await handler(req("GET", pathOf(game.specUrl))));
    expect(bundle.spec.meta.difficulty).toBe("tough");
    expect(bundle.human?.line).toBe(done.playtest!.line);
  });

  it("finishes without shots when the client never sends them", async () => {
    const { handler } = makeTestServer({ SHOTS_WAIT_MS: "50" });
    const { job } = await body<{ job: Job }>(await handler(req("POST", "/api/jobs", { prompt: "knight climbs a frozen mountain" })));
    await handler(req("POST", `/api/jobs/${job.id}/start`, {}));
    const done = await pollJob(handler, job.id, (j) => j.status === "done" || j.status === "failed");
    expect(done.status).toBe("done");
    expect(done.reveal.title).toBe("Emberwake");
    expect(done.stages.find((s) => s.id === "verify")?.note).toBe("Visual check skipped");
  });

  it("the fixture pipeline's open-world answer gives an open-world game, city or wilds by the prompt", async () => {
    const { handler } = makeTestServer({ SHOTS_WAIT_MS: "50" });
    for (const [prompt, title] of [["a city where you drive stolen cars", "Saltmarrow After Dark"], ["a valley where you build a home", "The Sundered Vale"]] as const) {
      const { job } = await body<{ job: Job }>(await handler(req("POST", "/api/jobs", { prompt })));
      expect(job.questions?.find((q) => q.id === "view")?.options.map((o) => o.id)).toContain("open");
      await handler(req("POST", `/api/jobs/${job.id}/start`, { answers: { view: "open" } }));
      const done = await pollJob(handler, job.id, (j) => j.status === "done" || j.status === "failed");
      expect(done.status).toBe("done");
      const { game } = await body<{ game: GameRecord }>(await handler(req("GET", `/api/games/${done.gameId}`)));
      expect(game).toMatchObject({ title, view: "top", open: true, render: "3d" });
    }
  });

  it("records intake refusals as failed jobs", async () => {
    const { handler } = makeTestServer();
    const res = await handler(req("POST", "/api/jobs", { prompt: "please refuse this one" }));
    expect(res.status).toBe(201);
    const { job } = await body<{ job: Job }>(res);
    expect(job.status).toBe("failed");
    expect(job.error).toMatch(/not something we can make/);
    expect((await handler(req("POST", `/api/jobs/${job.id}/start`, {}))).status).toBe(409);
  });

  it("marks the job failed with a player-facing message when the pipeline throws", async () => {
    const { handler } = makeTestServer();
    const errors: unknown[] = [];
    const orig = console.error;
    console.error = (...a: unknown[]) => errors.push(a);
    try {
      const { job } = await body<{ job: Job }>(await handler(req("POST", "/api/jobs", { prompt: "this game will explode" })));
      await handler(req("POST", `/api/jobs/${job.id}/start`, {}));
      const failed = await pollJob(handler, job.id, (j) => j.status === "failed" || j.status === "done");
      expect(failed.status).toBe("failed");
      expect(failed.error).toBe(FAILED_MESSAGE);
      expect(failed.failure).toMatchObject({ stage: "brief", kind: "internal", error: "Error", seconds: expect.any(Number) });
      expect(JSON.stringify(failed.failure)).not.toContain("exploded");
      expect(failed.stages.find((s) => s.id === "brief")?.status).toBe("failed");
      expect(errors.flat().map(String).join(" ")).toContain("exploded on purpose");
    } finally {
      console.error = orig;
    }
  });
});

describe("guards", () => {
  it("limits jobs per IP per day", async () => {
    const { handler } = makeTestServer({ MAX_JOBS_PER_IP_PER_DAY: "2" });
    const make = (ip: string) => handler(req("POST", "/api/jobs", { prompt: "a tiny game" }, { "x-forwarded-for": ip }));
    expect((await make("198.51.100.1")).status).toBe(201);
    expect((await make("198.51.100.1")).status).toBe(201);
    const third = await make("198.51.100.1");
    expect(third.status).toBe(429);
    expect((await body<{ code: string }>(third)).code).toBe("rate_limited");
    expect((await make("198.51.100.2")).status).toBe(201);
  });

  it("refuses new jobs and starts once the daily spend cap is reached", async () => {
    const { handler } = makeTestServer({ DAILY_SPEND_CAP_USD: "0.0015" });
    const first = await body<{ job: Job }>(await handler(req("POST", "/api/jobs", { prompt: "first game" })));
    const second = await body<{ job: Job }>(await handler(req("POST", "/api/jobs", { prompt: "second game" })));
    expect(second.job.status).toBe("questions");
    const third = await handler(req("POST", "/api/jobs", { prompt: "third game" }));
    expect(third.status).toBe(503);
    expect((await body<{ code: string }>(third)).code).toBe("budget_exhausted");
    const start = await handler(req("POST", `/api/jobs/${first.job.id}/start`, {}));
    expect(start.status).toBe(503);
  });

  it("requires the access code when configured", async () => {
    const { handler } = makeTestServer({ CREATE_ACCESS_CODE: "letmein" });
    expect((await handler(req("POST", "/api/jobs", { prompt: "a game" }))).status).toBe(401);
    expect((await handler(req("POST", "/api/jobs", { prompt: "a game", accessCode: "nope" }))).status).toBe(401);
    expect((await handler(req("POST", "/api/jobs", { prompt: "a game", accessCode: "letmein" }))).status).toBe(201);
    expect((await handler(req("POST", "/api/jobs", { prompt: "a game" }, { "x-access-code": "letmein" }))).status).toBe(201);
    expect((await handler(req("POST", "/api/jobs", { prompt: "a game", accessCode: " LetMeIn " }))).status).toBe(201);
    const health = await (await handler(req("GET", "/api/health"))).json();
    expect(health).toMatchObject({ ok: true, accessCode: true });
    expect(JSON.stringify(health)).not.toContain("letmein");
  });
});

describe("validation and errors", () => {
  async function expectError(res: Response | Promise<Response>, status: number, code: string) {
    const r = await res;
    expect(r.status).toBe(status);
    expect(r.headers.get("content-type")).toMatch(/application\/json/);
    const b = await body<{ error: string; code: string }>(r);
    expect(b.code).toBe(code);
    expect(typeof b.error).toBe("string");
  }

  it("rejects bad input with JSON errors", async () => {
    const { handler } = makeTestServer({ MAX_PROMPT_CHARS: "50" });
    await expectError(handler(req("POST", "/api/jobs", "{not json")), 400, "invalid_json");
    await expectError(handler(req("POST", "/api/jobs", "[1,2]")), 400, "invalid_json");
    await expectError(handler(req("POST", "/api/jobs", {})), 400, "bad_request");
    await expectError(handler(req("POST", "/api/jobs", { prompt: "  a " })), 400, "bad_request");
    await expectError(handler(req("POST", "/api/jobs", { prompt: "x".repeat(51) })), 400, "bad_request");
    await expectError(handler(req("POST", "/api/jobs", { prompt: "x".repeat(20_000) })), 413, "payload_too_large");
    await expectError(handler(req("GET", "/api/jobs")), 405, "method_not_allowed");
    await expectError(handler(req("GET", "/api/jobs/nope!")), 404, "not_found");
    await expectError(handler(req("GET", "/api/jobs/abcdefgh12345678")), 404, "not_found");
    await expectError(handler(req("GET", "/api/games/abcdefgh12345678")), 404, "not_found");
    await expectError(handler(req("GET", "/api/games?limit=abc")), 400, "bad_request");
    await expectError(handler(req("GET", "/api/games?limit=500")), 400, "bad_request");
    await expectError(handler(req("GET", "/api/nothing")), 404, "not_found");
    await expectError(handler(req("GET", "/api/files/../../etc/passwd")), 404, "not_found");
    await expectError(handler(req("GET", "/api/files/%2e%2e/%2e%2e/etc/passwd")), 404, "not_found");

    const { job } = await body<{ job: Job }>(await handler(req("POST", "/api/jobs", { prompt: "a cave game" })));
    await expectError(handler(req("POST", `/api/jobs/${job.id}/start`, { answers: { colour: "red" } })), 400, "bad_request");
    await expectError(handler(req("POST", `/api/jobs/${job.id}/start`, { answers: { view: "diagonal" } })), 400, "bad_request");
    await expectError(handler(req("POST", `/api/jobs/${job.id}/start`, { answers: "side" })), 400, "bad_request");
    await expectError(handler(req("POST", `/api/jobs/${job.id}/shots`, { shots: [{ label: "x", dataUrl: SHOT }] })), 409, "conflict");

    const ok = await handler(req("POST", `/api/jobs/${job.id}/start`, { answers: { view: "side" } }));
    expect(ok.status).toBe(200);
    await expectError(handler(req("POST", `/api/jobs/${job.id}/start`, {})), 409, "conflict");

    await pollJob(handler, job.id, (j) => j.status === "needs_shots");
    await expectError(handler(req("POST", `/api/jobs/${job.id}/shots`, { shots: "none" })), 400, "bad_request");
    await expectError(handler(req("POST", `/api/jobs/${job.id}/shots`, { shots: [{ label: "x", dataUrl: "data:text/html;base64,AAAA" }] })), 400, "bad_request");
    await expectError(
      handler(req("POST", `/api/jobs/${job.id}/shots`, { shots: [{ label: "x", dataUrl: `data:image/webp;base64,${"A".repeat(400_000)}` }] })),
      400,
      "bad_request",
    );
    await expectError(
      handler(req("POST", `/api/jobs/${job.id}/shots`, { shots: Array.from({ length: 7 }, () => ({ label: "x", dataUrl: SHOT })) })),
      400,
      "bad_request",
    );
  });

  it("answers CORS preflight and tags responses for the configured origin only", async () => {
    const { handler } = makeTestServer({ ALLOWED_ORIGIN: "https://play.example" });
    const pre = await handler(req("OPTIONS", "/api/jobs", undefined, { origin: "https://play.example" }));
    expect(pre.status).toBe(204);
    expect(pre.headers.get("access-control-allow-origin")).toBe("https://play.example");
    expect(pre.headers.get("access-control-allow-headers")).toContain("x-edit-token");
    const other = await handler(req("GET", "/api/games", undefined, { origin: "https://evil.example" }));
    expect(other.headers.get("access-control-allow-origin")).toBeNull();
    const err = await handler(req("GET", "/api/nothing", undefined, { origin: "https://play.example" }));
    expect(err.headers.get("access-control-allow-origin")).toBe("https://play.example");
  });

  it("reports health", async () => {
    const { handler } = makeTestServer();
    expect(await body(await handler(req("GET", "/api/health")))).toEqual({
      ok: true, storage: "local", pipeline: "fake", telemetry: true,
      telemetryCounts: { today: expect.objectContaining({ accepted: 0 }), yesterday: expect.objectContaining({ accepted: 0 }) },
    });
  });
});
