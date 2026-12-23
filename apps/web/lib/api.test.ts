import { describe, expect, it, vi } from "vitest";
import { ApiError, backoffDelay, createApiClient, isTransientStatus } from "./api";
import { nextPollDelay, pollNotice } from "./progress";

const job = { id: "job_1", status: "questions", prompt: "p", stages: [], pct: 5, reveal: {}, createdAt: 1, updatedAt: 1 };

function respond(status: number, body: unknown, headers: Record<string, string> = {}) {
  return new Response(typeof body === "string" ? body : JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", ...headers },
  });
}

function client(fetchImpl: (url: string, init: RequestInit) => Promise<Response>) {
  const sleeps: number[] = [];
  const f = vi.fn(fetchImpl);
  const c = createApiClient({
    fetch: f as unknown as typeof fetch,
    sleep: async (ms) => {
      sleeps.push(ms);
    },
    retries: 3,
  });
  return { c, f, sleeps };
}

describe("api client", () => {
  it("sends JSON to the contract routes and unwraps the envelope", async () => {
    const { c, f } = client(async () => respond(200, { job }));
    const got = await c.startJob("job 1", { mood: "cozy" });
    expect(got).toEqual(job);
    const [url, init] = f.mock.calls[0];
    expect(url).toBe("/api/jobs/job%201/start");
    expect(init.method).toBe("POST");
    expect(JSON.parse(String(init.body))).toEqual({ answers: { mood: "cozy" } });
  });

  it("sends the note and the review flag with start, and answers a plan with the edit token", async () => {
    const { c, f } = client(async () => respond(200, { job }));
    await c.startJob("j", { mood: "cozy" }, false, { notes: "A pet crow.", review: true });
    expect(JSON.parse(String(f.mock.calls[0][1].body))).toEqual({ answers: { mood: "cozy" }, notes: "A pet crow.", review: true });
    await c.approveJob("j", "tok");
    expect(f.mock.calls[1][0]).toBe("/api/jobs/j/approve");
    expect(JSON.parse(String(f.mock.calls[1][1].body))).toEqual({ editToken: "tok" });
    await c.approveJob("j", "tok", "More rain");
    expect(JSON.parse(String(f.mock.calls[2][1].body))).toEqual({ editToken: "tok", changes: "More rain" });
  });

  it("a refused change comes back as a 422 ApiError with the server's reason, not retried", async () => {
    const { c, f } = client(async () => respond(422, { error: "We can't add that to a game.", code: "refused" }));
    const err = await c.approveJob("j", "tok", "bad").catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect((err as ApiError).status).toBe(422);
    expect((err as ApiError).message).toBe("We can't add that to a game.");
    expect(f).toHaveBeenCalledTimes(1);
  });

  it("retries idempotent reads on 5xx and network errors, then succeeds", async () => {
    let n = 0;
    const { c, f, sleeps } = client(async () => {
      n++;
      if (n === 1) throw new TypeError("network down");
      if (n === 2) return respond(502, "<html>bad gateway</html>");
      return respond(200, { job });
    });
    await expect(c.getJob("job_1")).resolves.toEqual(job);
    expect(f).toHaveBeenCalledTimes(3);
    expect(sleeps).toHaveLength(2);
  });

  it("gives up after the retry budget with a transient ApiError", async () => {
    const { c, f } = client(async () => respond(503, { error: "Busy" }));
    const err = await c.getJob("x").catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect((err as ApiError).transient).toBe(true);
    expect((err as ApiError).message).toBe("Busy");
    expect(f).toHaveBeenCalledTimes(4);
  });

  it("does not retry client errors and surfaces the server's message", async () => {
    const { c, f } = client(async () => respond(403, { error: "Only the game's creator can publish it." }));
    const err = (await c.publishGame("g", "bad").catch((e: unknown) => e)) as ApiError;
    expect(err.status).toBe(403);
    expect(err.transient).toBe(false);
    expect(err.message).toMatch(/creator/);
    expect(f).toHaveBeenCalledTimes(1);
  });

  it("never resends job creation after a 500 or a network error (it may have run)", async () => {
    const a = client(async () => respond(500, {}));
    await expect(a.c.createJob("a lighthouse")).rejects.toBeInstanceOf(ApiError);
    expect(a.f).toHaveBeenCalledTimes(1);

    const b = client(async () => {
      throw new TypeError("offline");
    });
    const err = (await b.c.createJob("a lighthouse").catch((e: unknown) => e)) as ApiError;
    expect(err.status).toBe(0);
    expect(b.f).toHaveBeenCalledTimes(1);
  });

  it("does resend job creation when the server says it was not processed (429), honouring Retry-After", async () => {
    let n = 0;
    const { c, f, sleeps } = client(async () => (++n === 1 ? respond(429, { error: "slow down" }, { "retry-after": "2" }) : respond(200, { job })));
    await expect(c.createJob("a lighthouse")).resolves.toEqual(job);
    expect(f).toHaveBeenCalledTimes(2);
    expect(sleeps).toEqual([2000]);
  });

  it("sends the access code with job creation only when there is one, and reads from health whether the site asks", async () => {
    const bodies: unknown[] = [];
    const { c } = client(async (url, init) => {
      if (String(url).endsWith("/api/health")) return respond(200, { ok: true, accessCode: true });
      bodies.push(JSON.parse(String((init as RequestInit).body)));
      return respond(200, { job });
    });
    await c.createJob("a lighthouse");
    await c.createJob("a lighthouse", "friends");
    expect(bodies).toEqual([{ prompt: "a lighthouse" }, { prompt: "a lighthouse", accessCode: "friends" }]);
    expect(await c.needsAccessCode()).toBe(true);
    const off = client(async () => respond(200, { ok: true }));
    expect(await off.c.needsAccessCode()).toBe(false);
    const down = client(async () => respond(500, {}));
    expect(await down.c.needsAccessCode()).toBe(false);
  });

  it("reads health once and shares it between the access code question and the model choices", async () => {
    const { c, f } = client(async (url) => {
      if (String(url).endsWith("/api/health")) return respond(200, { ok: true, accessCode: true, models: ["savant"] });
      return respond(200, { job });
    });
    const [code, models, h] = await Promise.all([c.needsAccessCode(), c.offeredModels(), c.health()]);
    expect(code).toBe(true);
    expect(models).toEqual(["savant"]);
    expect(h?.models).toEqual(["savant"]);
    await c.createJob("a lighthouse", "", "savant");
    expect(await c.offeredModels()).toEqual(["savant"]);
    expect(f.mock.calls.filter(([u]) => String(u).endsWith("/api/health"))).toHaveLength(1);
  });

  it("sends model only for an offered non-default choice; a default job's body is unchanged", async () => {
    const run = async (health: unknown, model?: "default" | "savant", code = "") => {
      const bodies: unknown[] = [];
      const { c, f } = client(async (url, init) => {
        if (String(url).endsWith("/api/health")) return respond(200, health);
        bodies.push(JSON.parse(String(init.body)));
        return respond(200, { job });
      });
      await c.createJob("a lighthouse", code, model);
      const healthReads = f.mock.calls.filter(([u]) => String(u).endsWith("/api/health")).length;
      return { body: bodies[0], healthReads };
    };
    const offers = { ok: true, models: ["savant"] };
    expect(await run(offers)).toEqual({ body: { prompt: "a lighthouse" }, healthReads: 0 });
    expect(await run(offers, "default")).toEqual({ body: { prompt: "a lighthouse" }, healthReads: 0 });
    expect((await run(offers, "savant")).body).toEqual({ prompt: "a lighthouse", model: "savant" });
    expect((await run(offers, "savant", "friends")).body).toEqual({ prompt: "a lighthouse", accessCode: "friends", model: "savant" });
    // Not offered (absent, empty, unknown entries, or health down): the choice is dropped and the job runs on the default.
    expect((await run({ ok: true }, "savant")).body).toEqual({ prompt: "a lighthouse" });
    expect((await run({ ok: true, models: [] }, "savant")).body).toEqual({ prompt: "a lighthouse" });
    expect((await run({ ok: true, models: ["other"] }, "savant")).body).toEqual({ prompt: "a lighthouse" });
  });

  it("forgets a failed health read so a later call can try again", async () => {
    let n = 0;
    const { c, f } = client(async () => (++n <= 4 ? respond(500, {}) : respond(200, { ok: true, models: ["savant", "default", "savant"] })));
    expect(await c.offeredModels()).toEqual([]);
    expect(await c.offeredModels()).toEqual(["savant"]);
    expect(f).toHaveBeenCalledTimes(5);
  });

  it("uses a friendly message when the error body is not JSON", async () => {
    const { c } = client(async () => respond(404, "nope"));
    const err = (await c.getGame("missing").catch((e: unknown) => e)) as ApiError;
    expect(err.message).toBe("We couldn't find that.");
  });

  it("fetches bundles from absolute CDN URLs as given", async () => {
    const { c, f } = client(async () => respond(200, { spec: {}, assets: {}, balance: {} }));
    await c.getBundle("https://cdn.example.com/games/a/v1.json");
    expect(f.mock.calls[0][0]).toBe("https://cdn.example.com/games/a/v1.json");
  });
});

describe("api client: answers that are not our API's", () => {
  const CHALLENGE = { error: { code: "challenge", message: "This request requires a challenge to be completed." } };
  const failure = async (status: number, body: unknown) => {
    const { c, f } = client(async () => respond(status, body));
    return { err: (await c.getJob("j").catch((e: unknown) => e)) as ApiError, asked: f.mock.calls.length };
  };

  it("never shows the words of the host in front of the API, and asks once per poll", async () => {
    for (const status of [401, 403, 429]) {
      const { err, asked } = await failure(status, CHALLENGE);
      expect(err).toBeInstanceOf(ApiError);
      expect(err.outside).toBe(true);
      expect(err.code).toBeUndefined();
      expect(err.message).not.toMatch(/challenge|request/i);
      expect(asked).toBe(1);
    }
  });

  it("knows them by an unknown code, a missing sentence or a body that is not JSON", async () => {
    for (const [status, body] of [
      [403, "<html>Security Checkpoint</html>"],
      [403, { error: "Host words", code: "challenge" }],
      [429, { message: "Rate Exceeded." }],
      [500, { message: "Internal Server Error" }],
      [502, { error: { code: "502", message: "Host words" } }],
    ] as const) {
      const { err } = await failure(status, body);
      expect(err.outside).toBe(true);
      expect(err.message).not.toMatch(/checkpoint|host words|exceeded|internal/i);
    }
  });

  it("keeps our own API's sentence and code", async () => {
    const { err } = await failure(429, { error: "You have made 8 games today. Please come back tomorrow.", code: "rate_limited" });
    expect(err).toMatchObject({ outside: false, code: "rate_limited", message: "You have made 8 games today. Please come back tomorrow." });
  });

  it("the progress page says it in the site's own words and keeps polling, more gently the longer it lasts", async () => {
    const { err } = await failure(403, CHALLENGE);
    expect(pollNotice(err, true)).toBe("We can't reach the workshop right now. The build goes on without this page. This page keeps trying; you can also reload it.");
    expect(pollNotice(err, false)).toBe("We can't reach the workshop right now. This page keeps trying; you can also reload it.");
    expect([1, 2, 3, 4, 5, 50].map((n) => nextPollDelay({ status: "running" }, n, err.outside))).toEqual([2_000, 4_000, 8_000, 16_000, 30_000, 30_000]);
    expect(nextPollDelay({ status: "running" }, 0)).toBe(1_000);
  });
});

describe("retry helpers", () => {
  it("classifies transient statuses", () => {
    expect([0, 408, 425, 429, 500, 503].every(isTransientStatus)).toBe(true);
    expect([400, 401, 403, 404, 409, 422].some(isTransientStatus)).toBe(false);
  });

  it("backs off exponentially within the cap", () => {
    expect(backoffDelay(1, 400, 5000, () => 1)).toBe(400);
    expect(backoffDelay(3, 400, 5000, () => 1)).toBe(1600);
    expect(backoffDelay(10, 400, 5000, () => 1)).toBe(5000);
    expect(backoffDelay(3, 400, 5000, () => 0)).toBe(800);
  });
});

describe("api client: the game's controls", () => {
  it("saves with the edit token in the x-edit-token header and keeps it out of the body", async () => {
    const { c, f } = client(async () => respond(200, { game: { id: "g", version: 2 } }));
    const got = await c.saveControls("g 1", "tok", { keyboard: { jump: ["KeyZ"] } });
    expect(got).toEqual({ id: "g", version: 2 });
    const [url, init] = f.mock.calls[0];
    expect(url).toBe("/api/games/g%201/controls");
    expect(init.method).toBe("POST");
    expect((init.headers as Record<string, string>)["x-edit-token"]).toBe("tok");
    expect(JSON.parse(String(init.body))).toEqual({ controls: { keyboard: { jump: ["KeyZ"] } } });
  });
});

describe("api client: revisions", () => {
  it("sends the edit token as a header on getGame only when given", async () => {
    const { c, f } = client(async () => respond(200, { game: { id: "g" } }));
    await c.getGame("g");
    expect((f.mock.calls[0][1].headers as Record<string, string>)["x-edit-token"]).toBeUndefined();
    await c.getGame("g", { editToken: "tok" });
    expect(f.mock.calls[1][0]).toBe("/api/games/g");
    expect((f.mock.calls[1][1].headers as Record<string, string>)["x-edit-token"]).toBe("tok");
  });

  it("posts a revision and returns the job and the game", async () => {
    const { c, f } = client(async () => respond(200, { job: { ...job, status: "running", revision: { gameId: "g", n: 1 } }, game: { id: "g" } }));
    const got = await c.reviseGame("g 1", { editToken: "tok", prompt: "Make the boss easier" });
    expect(got.job.revision).toEqual({ gameId: "g", n: 1 });
    expect(got.game.id).toBe("g");
    expect(f.mock.calls[0][0]).toBe("/api/games/g%201/revise");
    expect(JSON.parse(String(f.mock.calls[0][1].body))).toEqual({ editToken: "tok", prompt: "Make the boss easier" });
    // The header too, so the server can move to header-only tokens without breaking open pages.
    expect((f.mock.calls[0][1].headers as Record<string, string>)["x-edit-token"]).toBe("tok");
    expect((f.mock.calls[0][1].headers as Record<string, string>)["content-type"]).toMatch(/json/);
  });

  it("a refused or limited revision is an ApiError with the server's message and code, never resent", async () => {
    for (const [status, code] of [[409, "revision_limit"], [409, "revision_running"], [422, "refused"], [429, "rate_limited"], [503, "budget_exhausted"]] as const) {
      const { c, f } = client(async () => respond(status, { error: `plain ${code}`, code }));
      const err = (await c.reviseGame("g", { editToken: "t", prompt: "p" }).catch((e: unknown) => e)) as ApiError;
      expect(err).toBeInstanceOf(ApiError);
      expect(err.status).toBe(status);
      expect(err.code).toBe(code);
      expect(err.message).toBe(`plain ${code}`);
      expect(f).toHaveBeenCalledTimes(1);
    }
  });
});
