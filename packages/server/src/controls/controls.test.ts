/**
 * Controls a creator sets (docs/feedback/streams/d-controls.md): on the design sheet (start,
 * through the plan review, into the built spec) and after the build (POST
 * /api/games/:id/controls) on the fake pipeline.
 */
import { describe, expect, it } from "vitest";
import type { GameBundle, GameRecord, Job } from "@gen/spec";
import type { ApiHandler } from "../handler";
import { makeTestServer, pollJob, req } from "../testing";
import { parseControls, parseStartControls } from "../validate";

async function body<T>(res: Response): Promise<T> {
  return (await res.json()) as T;
}

const pathOf = (url: string) => new URL(url).pathname;
const finished = (j: Job) => j.status === "done" || j.status === "failed";

async function create(handler: ApiHandler, prompt = "a fox who climbs a tower"): Promise<Job> {
  return (await body<{ job: Job }>(await handler(req("POST", "/api/jobs", { prompt })))).job;
}

async function bundleOf(handler: ApiHandler, url: string): Promise<GameBundle> {
  return body<GameBundle>(await handler(req("GET", pathOf(url))));
}

/** Makes a game through the sheet and returns its record and the creator's token. */
async function makeGame(handler: ApiHandler, start: Record<string, unknown>): Promise<{ game: GameRecord; token: string; job: Job }> {
  const j = await create(handler);
  const res = await handler(req("POST", `/api/jobs/${j.id}/start`, start));
  expect(res.status).toBe(200);
  const token = (await body<{ job: Job }>(res)).job.editToken!;
  const done = await pollJob(handler, j.id, finished);
  expect(done.status).toBe("done");
  const { game } = await body<{ game: GameRecord }>(await handler(req("GET", `/api/games/${done.gameId}`)));
  return { game, token, job: done };
}

describe("controls on the design sheet", () => {
  it("valid controls reach the built spec, fitted to its kind, and stay off the public job", async () => {
    const { handler } = makeTestServer({ SHOTS_WAIT_MS: "30" });
    const controls = { keyboard: { jump: ["KeyZ"] }, touch: { stick: "right" } };
    const { game, job } = await makeGame(handler, { answers: { view: "side" }, controls });
    expect(JSON.stringify(job)).not.toContain("KeyZ");
    expect((await bundleOf(handler, game.specUrl)).spec.controls).toEqual(controls);
  });

  it("an open world keeps its own actions", async () => {
    const { handler } = makeTestServer({ SHOTS_WAIT_MS: "30" });
    const controls = { keyboard: { map: ["KeyN"] }, gamepad: { reload: ["Up"], craft: ["Left"] } };
    const { game } = await makeGame(handler, { answers: { view: "open" }, controls });
    expect((await bundleOf(handler, game.specUrl)).spec.controls).toEqual(controls);
  });

  it("no controls, or only the defaults, leave the spec without the field", async () => {
    const { handler } = makeTestServer({ SHOTS_WAIT_MS: "30" });
    const { game } = await makeGame(handler, { answers: { view: "side" }, controls: { keyboard: { jump: ["Space"] } } });
    expect("controls" in (await bundleOf(handler, game.specUrl)).spec).toBe(false);
  });

  it("refuses a clash with a message naming both actions, and an action the kind lacks, before anything is spent", async () => {
    const { handler } = makeTestServer();
    const j = await create(handler);
    const clash = await handler(req("POST", `/api/jobs/${j.id}/start`, { answers: { view: "side" }, controls: { keyboard: { jump: ["KeyE"] } } }));
    expect(clash.status).toBe(400);
    const msg = (await body<{ error: string; code: string }>(clash));
    expect(msg.code).toBe("bad_request");
    expect(msg.error).toMatch(/Jump/);
    expect(msg.error).toMatch(/Talk and use/);
    const lacks = await handler(req("POST", `/api/jobs/${j.id}/start`, { answers: { view: "side" }, controls: { keyboard: { reload: ["KeyR"] } } }));
    expect(lacks.status).toBe(400);
    expect((await body<{ error: string }>(lacks)).error).toMatch(/reload/);
    for (const bad of ["wasd", [1], { keyboard: { jump: "KeyZ" } }, { mouse: {} }, { keyboard: { jump: ["NotAKey"] } }]) {
      expect((await handler(req("POST", `/api/jobs/${j.id}/start`, { answers: { view: "side" }, controls: bad }))).status).toBe(400);
    }
    // Nothing moved: the job can still start.
    expect((await handler(req("POST", `/api/jobs/${j.id}/start`, { answers: { view: "side" } }))).status).toBe(200);
  });

  it("the plan review keeps them", async () => {
    const { handler } = makeTestServer({ SHOTS_WAIT_MS: "30" });
    const j = await create(handler);
    const started = await body<{ job: Job }>(
      await handler(req("POST", `/api/jobs/${j.id}/start`, { answers: { view: "top" }, review: true, controls: { gamepad: { item: ["Y"], special: ["LB"] } } })),
    );
    const token = started.job.editToken!;
    expect((await pollJob(handler, j.id, (x) => x.status === "review" || x.status === "failed")).status).toBe("review");
    // A change request, then the build: both phases carry the controls.
    await handler(req("POST", `/api/jobs/${j.id}/approve`, { changes: "a bigger lake" }, { "x-edit-token": token }));
    await pollJob(handler, j.id, (x) => x.status === "review" || x.status === "failed");
    await handler(req("POST", `/api/jobs/${j.id}/approve`, {}, { "x-edit-token": token }));
    const done = await pollJob(handler, j.id, finished);
    expect(done.status).toBe("done");
    const { game } = await body<{ game: GameRecord }>(await handler(req("GET", `/api/games/${done.gameId}`)));
    expect((await bundleOf(handler, game.specUrl)).spec.controls).toEqual({ gamepad: { item: ["Y"], special: ["LB"] } });
  });

  it("parseStartControls reads the kind from the answers and accepts either regional view when it cannot tell", () => {
    expect(parseStartControls(undefined, {})).toBeUndefined();
    expect(parseStartControls({}, {})).toBeUndefined();
    // Top view: the pad's A is Talk and use; on a side view it would clash with Jump.
    expect(parseStartControls({ gamepad: { item: ["A"], interact: ["LB"] } }, { genre: "dungeon_crawler" })).toEqual({ gamepad: { item: ["A"], interact: ["LB"] } });
    expect(() => parseStartControls({ gamepad: { item: ["A"], interact: ["LB"] } }, { view: "open" })).toThrow(/both on LB/);
  });
});

describe("POST /api/games/:id/controls", () => {
  /** A save with the edit token in the x-edit-token header (the only place the route reads it). */
  const save = (handler: ApiHandler, id: string, b: Record<string, unknown>, headers: Record<string, string> = {}) => {
    const { editToken, ...rest } = b;
    return handler(req("POST", `/api/games/${id}/controls`, rest, typeof editToken === "string" ? { "x-edit-token": editToken, ...headers } : headers));
  };

  it("takes the edit token from the x-edit-token header only, never from the body or the query", async () => {
    const { handler } = makeTestServer({ SHOTS_WAIT_MS: "30" });
    const { game, token } = await makeGame(handler, { answers: { view: "side" } });
    const controls = { keyboard: { jump: ["KeyZ"] } };
    const inBody = await handler(req("POST", `/api/games/${game.id}/controls`, { editToken: token, controls }));
    expect(inBody.status).toBe(401);
    // A page loaded before the change still sends the token in the body: it is told to reload, plainly.
    expect((await body<{ error: string }>(inBody)).error).toBe("This page is out of date. Reload it, then save the controls again.");
    expect((await handler(req("POST", `/api/games/${game.id}/controls?editToken=${encodeURIComponent(token)}`, { controls }))).status).toBe(401);
    // A wrong token in the body does not spoil a right one in the header: the body is not read for it.
    const both = await handler(req("POST", `/api/games/${game.id}/controls`, { editToken: "wrong-token", controls }, { "x-edit-token": token }));
    expect(both.status).toBe(200);
    expect((await body<{ game: GameRecord }>(both)).game.version).toBe(game.version + 1);
  });

  it("needs the edit token, validates against the game's kind and changes only spec.controls", async () => {
    const { handler } = makeTestServer({ SHOTS_WAIT_MS: "30" });
    const { game, token } = await makeGame(handler, { answers: { view: "side" } });
    const before = await bundleOf(handler, game.specUrl);

    expect((await save(handler, game.id, { controls: {} })).status).toBe(401);
    expect((await save(handler, game.id, { editToken: "wrong-token", controls: {} })).status).toBe(403);
    const clash = await save(handler, game.id, { editToken: token, controls: { keyboard: { attack: ["Space"] } } });
    expect(clash.status).toBe(400);
    expect((await body<{ error: string }>(clash)).error).toBe("Jump and Attack are both on Space.");
    expect((await save(handler, game.id, { editToken: token, controls: { keyboard: { map: ["KeyN"] } } })).status).toBe(400);
    expect((await save(handler, game.id, { editToken: token })).status).toBe(400);

    const res = await save(handler, game.id, { editToken: token, controls: { keyboard: { jump: ["KeyZ"] } } });
    expect(res.status).toBe(200);
    const { game: g1 } = await body<{ game: GameRecord }>(res);
    // Every finished game is published as version 1, so a save makes version 2.
    expect(g1).toMatchObject({ published: true, version: game.version + 1 });
    expect(g1.specUrl).not.toBe(game.specUrl);
    const after = await bundleOf(handler, g1.specUrl);
    expect(after.spec.controls).toEqual({ keyboard: { jump: ["KeyZ"] } });
    expect({ ...after, spec: { ...after.spec, controls: undefined } }).toEqual({ ...before, spec: { ...before.spec, controls: undefined } });
  });

  it("a published game gets the next version, differing only in spec.controls; an empty object removes them", async () => {
    const { handler } = makeTestServer({ SHOTS_WAIT_MS: "30" });
    const { game, token } = await makeGame(handler, { answers: { view: "open" } });
    const pub = { game };
    expect(pub.game).toMatchObject({ published: true, version: 1 });
    const v1 = await bundleOf(handler, pub.game.specUrl);

    const controls = { keyboard: { sneak: ["KeyO"] }, touch: { size: "large" } };
    const r2 = await save(handler, game.id, { controls }, { "x-edit-token": token });
    expect(r2.status).toBe(200);
    const g2 = (await body<{ game: GameRecord }>(r2)).game;
    expect(g2).toMatchObject({ published: true, version: 2, specUrl: `http://test.local/api/files/games/${game.id}/v2/bundle.json` });
    const v2 = await bundleOf(handler, g2.specUrl);
    expect(v2.spec.controls).toEqual(controls);
    const { controls: _c, ...rest2 } = v2.spec;
    expect({ ...v2, spec: rest2 }).toEqual(v1);
    expect((await handler(req("GET", pathOf(g2.assetsUrl)))).status).toBe(200);
    // v1 stays as it was.
    expect("controls" in (await bundleOf(handler, pub.game.specUrl)).spec).toBe(false);

    // The same controls again: no new version.
    const same = (await body<{ game: GameRecord }>(await save(handler, game.id, { editToken: token, controls }))).game;
    expect(same.version).toBe(2);
    expect(same.specUrl).toBe(g2.specUrl);

    const g3 = (await body<{ game: GameRecord }>(await save(handler, game.id, { editToken: token, controls: {} }))).game;
    expect(g3.version).toBe(3);
    expect(await bundleOf(handler, g3.specUrl)).toEqual(v1);
  });

  it("a controls save is not a revision: the game's revision count and history are as before it", async () => {
    const { handler } = makeTestServer({ SHOTS_WAIT_MS: "30" });
    const { game, token } = await makeGame(handler, {});
    const mine = async () => (await body<{ game: GameRecord }>(await handler(req("GET", `/api/games/${game.id}`, undefined, { "x-edit-token": token })))).game;
    const before = await mine();
    expect(before.revisions).toBeTruthy();
    const res = await save(handler, game.id, { editToken: token, controls: { keyboard: { jump: ["KeyZ"] } } });
    expect(res.status).toBe(200);
    const after = await mine();
    expect(after.version).toBe(before.version + 1);
    expect(after.revisions).toEqual(before.revisions);
    expect(after.revisions!.used).toBe(0);
    expect(after.revisions!.history).toEqual([]);
  });

  it("publishes nothing when the game has no controls and none are sent, and waits for a running revision", async () => {
    const { handler, deps } = makeTestServer({ SHOTS_WAIT_MS: "30" });
    const storage = deps.storage;
    const { game, token } = await makeGame(handler, { answers: { view: "side" } });
    const none = (await body<{ game: GameRecord }>(await save(handler, game.id, { editToken: token, controls: {} }))).game;
    expect(none.version).toBe(game.version);
    // Defaults spelled out are no change either.
    const spelled = (await body<{ game: GameRecord }>(await save(handler, game.id, { editToken: token, controls: { keyboard: { jump: ["Space"] } } }))).game;
    expect(spelled.version).toBe(game.version);

    // A revision really running on the game (its job exists and is running) refuses the save.
    const stored = (await storage.getGame(game.id))!;
    const now = Date.now();
    await storage.putJob({ id: "jobbeingrevised01", status: "running", prompt: "make it harder", revision: { gameId: game.id, n: 1 }, gameId: game.id, stages: [], pct: 10, reveal: {}, createdAt: now, updatedAt: now, ip: "test" });
    await storage.putGame({ ...stored, revisingJobId: "jobbeingrevised01" });
    const busy = await save(handler, game.id, { editToken: token, controls: { keyboard: { jump: ["KeyZ"] } } });
    expect(busy.status).toBe(409);
    expect((await body<{ error: string }>(busy)).error).toMatch(/being revised/);
    expect((await storage.getGame(game.id))!.version).toBe(game.version);

    // A `revisingJobId` left behind by a job that is gone does not refuse saves for good (code review 5, finding 7):
    // the route asks activeRevision, which clears it.
    await storage.putGame({ ...(await storage.getGame(game.id))!, revisingJobId: "jobthatisgone0001" });
    const free = await save(handler, game.id, { editToken: token, controls: { keyboard: { jump: ["KeyZ"] } } });
    expect(free.status).toBe(200);
    expect((await storage.getGame(game.id))!.revisingJobId).toBeUndefined();
  });

  it("an old private draft stays private, and a save that started from an older version is refused", async () => {
    const { handler, deps } = makeTestServer({ SHOTS_WAIT_MS: "30" });
    const { game, token } = await makeGame(handler, { answers: { view: "side" } });
    const stored = (await deps.storage.getGame(game.id))!;
    // A game made before automatic publishing: version 0, not listed.
    await deps.storage.putGame({ ...stored, published: false, version: 0 });
    const res = await save(handler, game.id, { editToken: token, controls: { keyboard: { jump: ["KeyZ"] } } });
    expect(res.status).toBe(200);
    const g = (await body<{ game: GameRecord }>(res)).game;
    expect(g).toMatchObject({ published: false, version: 0 });
    expect((await bundleOf(handler, g.specUrl)).spec.controls).toEqual({ keyboard: { jump: ["KeyZ"] } });

    // Two writers: the record moved on after this save read it.
    const now = (await deps.storage.getGame(game.id))!;
    const { saveGameControls } = await import("./save");
    await deps.storage.putGame({ ...now, version: 3 });
    await expect(saveGameControls(deps, now, { keyboard: { jump: ["KeyX"] } })).rejects.toMatchObject({ status: 409, message: expect.stringMatching(/changed while you were saving/) });
    expect((await deps.storage.getGame(game.id))!.version).toBe(3);
  });

  it("stops at the daily cap with a plain message, and unchanged saves do not count", async () => {
    const { handler, deps } = makeTestServer({ SHOTS_WAIT_MS: "30" });
    const { game, token } = await makeGame(handler, { answers: { view: "side" } });
    const { CONTROLS_SAVES_PER_DAY } = await import("./save");
    const keys = ["KeyZ", "KeyX"];
    for (let i = 0; i < CONTROLS_SAVES_PER_DAY; i++) {
      expect((await save(handler, game.id, { editToken: token, controls: { keyboard: { jump: [keys[i % 2]!] } } })).status).toBe(200);
      // The same again changes nothing and is not counted.
      expect((await save(handler, game.id, { editToken: token, controls: { keyboard: { jump: [keys[i % 2]!] } } })).status).toBe(200);
    }
    const over = await save(handler, game.id, { editToken: token, controls: { keyboard: { jump: ["KeyC"] } } });
    expect(over.status).toBe(429);
    expect((await body<{ error: string }>(over)).error).toMatch(/again tomorrow/);
    expect((await deps.storage.getGame(game.id))!.version).toBe(game.version + CONTROLS_SAVES_PER_DAY);
  });

  it("parseControls returns the sparse set or undefined", () => {
    expect(parseControls(undefined, "side")).toBeUndefined();
    expect(parseControls({}, "side")).toBeUndefined();
    expect(parseControls({ keyboard: { jump: ["Space"], dash: ["KeyX"] } }, "side")).toEqual({ keyboard: { dash: ["KeyX"] } });
    expect(() => parseControls({ keyboard: { pause: ["Escape"] } }, "side")).toThrow();
    expect(() => parseControls({ keyboard: Object.fromEntries(Array.from({ length: 2000 }, (_, i) => [`a${i}`, []])) }, "side")).toThrow(/too long/);
  });
});
