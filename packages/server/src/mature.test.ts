import { describe, expect, it } from "vitest";
import type { GameBundle, GameRecord, Job } from "@gen/spec";
import { makeTestServer, pollJob, req } from "./testing";
import { confirmMature, matureFromIntake } from "./mature";

async function body<T>(res: Response): Promise<T> {
  return (await res.json()) as T;
}

async function create(handler: ReturnType<typeof makeTestServer>["handler"], prompt: string): Promise<Job> {
  const res = await handler(req("POST", "/api/jobs", { prompt }));
  expect(res.status).toBe(201);
  return (await body<{ job: Job }>(res)).job;
}

async function finish(handler: ReturnType<typeof makeTestServer>["handler"], id: string): Promise<{ job: Job; game: GameRecord; bundle: GameBundle }> {
  const job = await pollJob(handler, id, (j) => j.status === "done" || j.status === "failed", 10_000);
  expect(job.status).toBe("done");
  const { game } = await body<{ game: GameRecord }>(await handler(req("GET", `/api/games/${job.gameId}`)));
  const bundle = await body<GameBundle>(await handler(req("GET", new URL(game.specUrl).pathname)));
  return { job, game, bundle };
}

describe("mature content on jobs", () => {
  it("stores the themes intake found, unconfirmed", async () => {
    const { handler } = makeTestServer({ SHOTS_WAIT_MS: "0" });
    const j = await create(handler, "a getaway driver with a shotgun outruns the police");
    expect(j.status).toBe("questions");
    expect(j.mature).toEqual({ themes: ["guns", "police"], confirmed: false });
    const plain = await create(handler, "a fox who delivers letters at night");
    expect(plain.mature).toBeUndefined();
  });

  it("accepts mature: true only when themes were detected, and records the time", async () => {
    const { handler } = makeTestServer({ SHOTS_WAIT_MS: "0" });
    const j = await create(handler, "a gang heist with guns");
    const before = Date.now();
    const started = await body<{ job: Job }>(await handler(req("POST", `/api/jobs/${j.id}/start`, { answers: {}, mature: true })));
    expect(started.job.mature?.confirmed).toBe(true);
    expect(started.job.mature?.themes).toEqual(["guns", "crime"]);
    expect(started.job.mature?.confirmedAt).toBeGreaterThanOrEqual(before);

    const { game, bundle } = await finish(handler, j.id);
    expect(game.mature).toBe(true);
    expect(game.themes).toEqual(["guns", "crime"]);
    expect(bundle.spec.meta.mature).toBe(true);

    // Published mature games are listed, carrying the tag.
    await handler(req("POST", `/api/games/${game.id}/publish`, { editToken: started.job.editToken }));
    const { games } = await body<{ games: GameRecord[] }>(await handler(req("GET", "/api/games")));
    expect(games.map((g) => [g.id, g.mature, g.themes])).toEqual([[game.id, true, ["guns", "crime"]]]);
  });

  it("ignores mature: true on a job without themes", async () => {
    const { handler } = makeTestServer({ SHOTS_WAIT_MS: "0" });
    const j = await create(handler, "a fox who delivers letters at night");
    const started = await body<{ job: Job }>(await handler(req("POST", `/api/jobs/${j.id}/start`, { answers: {}, mature: true })));
    expect(started.job.status).toBe("running");
    expect(started.job.mature).toBeUndefined();
    const { game, bundle } = await finish(handler, j.id);
    expect(game.mature).toBeUndefined();
    expect(game.themes).toBeUndefined();
    expect(bundle.spec.meta.mature).toBeUndefined();
  });

  it("leaving the box unticked still makes the game, not marked mature", async () => {
    const { handler } = makeTestServer({ SHOTS_WAIT_MS: "0" });
    const j = await create(handler, "police chase a gang through the docks");
    const started = await body<{ job: Job }>(await handler(req("POST", `/api/jobs/${j.id}/start`, { answers: {} })));
    expect(started.job.mature).toEqual({ themes: ["crime", "police"], confirmed: false });
    const { game, bundle } = await finish(handler, j.id);
    expect(game.mature).toBeUndefined();
    expect(bundle.spec.meta.mature).toBeUndefined();
  });

  it("rejects a mature flag that is not a boolean, and a refused prompt stores no themes", async () => {
    const { handler } = makeTestServer({ SHOTS_WAIT_MS: "0" });
    const j = await create(handler, "a gang heist");
    const bad = await handler(req("POST", `/api/jobs/${j.id}/start`, { answers: {}, mature: "yes" }));
    expect(bad.status).toBe(400);
    const refused = await create(handler, "please refuse this gang heist");
    expect(refused.status).toBe("failed");
    expect(refused.mature).toBeUndefined();
  });

  it("helpers keep only known themes and never confirm without themes", () => {
    expect(matureFromIntake(["crime", "romance", "guns"])).toEqual({ mature: { themes: ["guns", "crime"], confirmed: false } });
    expect(matureFromIntake([])).toEqual({});
    expect(confirmMature({ themes: [], confirmed: false }, true, 5)).toEqual({ themes: [], confirmed: false });
    expect(confirmMature({ themes: ["drugs"], confirmed: false }, true, 5)).toEqual({ themes: ["drugs"], confirmed: true, confirmedAt: 5 });
  });
});
