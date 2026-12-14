/**
 * The mature-content flow as the web app drives it: the questions step asks for the
 * creator's 18+ confirmation only when intake found themes, the start request carries
 * it, and the finished game carries the content notice and the gallery tag. Runs the
 * web API client against the real handler (@gen/server, fake pipeline) and the mock API.
 */
import { describe, expect, it } from "vitest";
import type { Job } from "@gen/spec";
import { makeTestServer, pollJob } from "@gen/server/testing";
import { createApiClient } from "./api";
import { handleMockApi } from "./mockApi";
import { CONFIRM_LABEL, asksForAge, contentNotice, creatorNotice, needsContentNotice, startBody, themeList } from "./mature";

function clientFor(handle: (r: Request) => Promise<Response>) {
  const seen: { path: string; body: unknown }[] = [];
  const fetchFn = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(String(input), "http://test.local");
    if (init?.body) seen.push({ path: url.pathname, body: JSON.parse(String(init.body)) });
    return handle(new Request(url, { ...init, headers: { ...(init?.headers as Record<string, string>), "x-forwarded-for": "203.0.113.9" } }));
  }) as typeof fetch;
  return { api: createApiClient({ base: "http://test.local", fetch: fetchFn, retries: 0 }), seen };
}

describe("mature notice helpers", () => {
  it("words the themes plainly and asks only when there are themes", () => {
    const job = { mature: { themes: ["violence", "guns", "language"] as const, confirmed: false } } as unknown as Job;
    expect(asksForAge(job)).toBe(true);
    expect(asksForAge({} as Job)).toBe(false);
    expect(themeList(["guns", "crime", "police"])).toBe("guns, crime and police");
    expect(creatorNotice(job)).toMatch(/^Your idea involves violence, guns and strong language\./);
    expect(CONFIRM_LABEL).toBe("I am 18 or older and want these themes written plainly");
    expect(startBody(job, { a: "b" }, true)).toEqual({ answers: { a: "b" }, mature: true });
    expect(startBody(job, { a: "b" }, false)).toEqual({ answers: { a: "b" } });
    expect(startBody({} as Job, {}, true)).toEqual({ answers: {} });
  });

  it("builds the players' content notice", () => {
    expect(needsContentNotice({ mature: true, themes: ["violence", "guns", "crime"] })).toBe(true);
    expect(needsContentNotice({})).toBe(false);
    expect(contentNotice({ themes: ["violence", "guns", "crime"] })).toBe("Contains: violence, guns, crime");
  });
});

describe("web flow against the server (fake pipeline)", () => {
  it("ticked: the job records the confirmation and the game is in the gallery, marked mature, with no publish step", async () => {
    const { handler } = makeTestServer({ SHOTS_WAIT_MS: "0" });
    const { api, seen } = clientFor((r) => handler(r));
    const job = await api.createJob("a heist crew with guns races the police");
    expect(job.status).toBe("questions");
    expect(asksForAge(job)).toBe(true);
    expect(creatorNotice(job)).toContain("guns, crime and police");

    const started = await api.startJob(job.id, {}, true);
    expect(seen.at(-1)).toEqual({ path: `/api/jobs/${job.id}/start`, body: { answers: {}, mature: true } });
    expect(started.mature).toMatchObject({ themes: ["guns", "crime", "police"], confirmed: true });

    const done = await pollJob(handler, job.id, (j) => j.status === "done", 10_000);
    const game = await api.getGame(done.gameId!);
    expect(needsContentNotice(game)).toBe(true);
    expect(contentNotice(game)).toBe("Contains: guns, crime, police");
    // Published when the job finished: no publish step.
    expect(game).toMatchObject({ published: true, version: 1, mature: true });
    const listed = await api.listGames();
    expect(listed.find((g) => g.id === game.id)?.mature).toBe(true);
  });

  it("unticked: no mature flag is sent and the game is not marked", async () => {
    const { handler } = makeTestServer({ SHOTS_WAIT_MS: "0" });
    const { api, seen } = clientFor((r) => handler(r));
    const job = await api.createJob("police chase a gang across the city");
    const started = await api.startJob(job.id, {});
    expect(seen.at(-1)!.body).toEqual({ answers: {} });
    expect(started.mature?.confirmed).toBe(false);
    const done = await pollJob(handler, job.id, (j) => j.status === "done", 10_000);
    expect(needsContentNotice(await api.getGame(done.gameId!))).toBe(false);
  });

  it("an idea without themes never asks", async () => {
    const { handler } = makeTestServer({ SHOTS_WAIT_MS: "0" });
    const { api } = clientFor((r) => handler(r));
    expect(asksForAge(await api.createJob("a fox who delivers letters at night"))).toBe(false);
  });
});

describe("mock API mirrors the server", () => {
  it("reports themes, accepts the confirmation, lists a seeded mature game, and no longer refuses gore", async () => {
    const { api } = clientFor((r) => handleMockApi(new Request(r.url.replace("http://test.local", "http://x"), r)));
    const job = await api.createJob("a gory zombie shoot-out with shotguns");
    expect(job.status).toBe("questions");
    expect(job.mature?.themes).toEqual(["violence", "guns", "gore"]);
    const started = await api.startJob(job.id, {}, true);
    expect(started.mature?.confirmed).toBe(true);
    const games = await api.listGames(60);
    expect(games.some((g) => g.mature && g.themes?.length)).toBe(true);
  });
});
