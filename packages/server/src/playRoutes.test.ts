import { describe, expect, it } from "vitest";
import type { PlayDataGameResponse, PlayDataGameRow, PlayDataListResponse } from "@gen/spec";
import { PLAY_GAME_DOC, PLAY_INDEX_DOC, PLAY_PROBE_DOC } from "./storage/types";
import { makeTestServer, putTestGame, req, sampleTelemetryBatch } from "./testing";

const GAME = "testgame0001";
const row: PlayDataGameRow = {
  id: GAME, title: "Test Game", thumbUrl: "/t.webp", version: 2, sessions: 3, people: 1, automated: 2, wins: 1, minutes: 14.5,
  findings: 2, serious: 1, worst: "Players stop at the bridge", updated: "2026-12-14",
};

async function setup(env: Record<string, string> = {}) {
  const server = makeTestServer(env);
  await putTestGame(server.deps.storage, GAME, 2);
  const get = (path: string, headers: Record<string, string> = {}) => server.handler(req("GET", path, undefined, headers));
  const list = async () => (await (await get("/api/play-data")).json()) as PlayDataListResponse;
  const one = async (id = GAME) => (await (await get(`/api/play-data/${id}`)).json()) as PlayDataGameResponse;
  return { ...server, get, list, one };
}

describe("GET /api/play-data", () => {
  it("needs the feedback key when one is set, in the header or the address", async () => {
    const { get } = await setup({ FEEDBACK_KEY: "Owner-Key" });
    for (const path of ["/api/play-data", `/api/play-data/${GAME}`, "/api/play-data/nosuchgame01"]) {
      const refused = await get(path);
      expect(refused.status).toBe(401);
      expect(((await refused.json()) as { code: string }).code).toBe("unauthorized");
      expect((await get(path, { "x-feedback-key": "wrong" })).status).toBe(401);
    }
    const ok = await get("/api/play-data", { "x-feedback-key": "owner-key" });
    expect(ok.status).toBe(200);
    expect(ok.headers.get("cache-control")).toBe("no-store");
    expect((await get(`/api/play-data/${GAME}?key=owner-key`)).status).toBe(200);
  });

  it("answers an empty list from an empty store, with the day's counts", async () => {
    const { handler, list } = await setup();
    expect((await handler(req("POST", "/api/telemetry", sampleTelemetryBatch()))).status).toBe(204);
    expect(await list()).toMatchObject({ at: null, games: [], index: null, probe: null, counts: { today: { accepted: 1 } } });
  });

  it("leaves the counts out while telemetry is off", async () => {
    const { list } = await setup({ TELEMETRY: "0" });
    expect(await list()).toEqual({ at: null, games: [], index: null, probe: null });
  });

  it("returns what the export stored", async () => {
    const { deps, get, list, one } = await setup();
    const index = { v: 1, generatedAt: "2026-12-14", games: [], across: [] };
    const probe = { v: 1, generatedAt: "2026-12-14", sessions: [], rotated: 0 };
    await deps.storage.putPrivateDoc(PLAY_INDEX_DOC, { v: 1, at: 123, games: [row], index });
    await deps.storage.putPrivateDoc(PLAY_PROBE_DOC, { v: 1, at: 124, probe });
    await deps.storage.putPrivateDoc(PLAY_GAME_DOC(GAME), { v: 1, at: 125, summary: { v: 1, game: GAME }, traces: { v: 1 }, brief: null, briefMarkdown: "# Brief" });
    expect(await list()).toMatchObject({ at: 123, games: [row], index, probe });
    expect((await get(`/api/play-data/${GAME}`)).headers.get("cache-control")).toBe("no-store");
    expect(await one()).toEqual({
      game: { id: GAME, title: "Test Game", thumbUrl: "", version: 2 },
      at: 125, summary: { v: 1, game: GAME }, traces: { v: 1 }, brief: null, briefMarkdown: "# Brief",
    });
  });

  it("answers nulls for a game without play data and 404 for one that does not exist", async () => {
    const { get, one } = await setup();
    expect(await one()).toMatchObject({ game: { id: GAME }, at: null, summary: null, traces: null, brief: null, briefMarkdown: null });
    for (const id of ["nosuchgame01", "x", "..%2Fgames", "__proto__"]) expect((await get(`/api/play-data/${id}`)).status).toBe(404);
  });

  it("reads malformed documents without failing", async () => {
    const { deps, get, list, one } = await setup();
    for (const bad of [null, 7, "x", [], { games: 5, index: [], at: "now" }, { games: [null, 3, { id: 9 }, { id: "../x" }] }]) {
      await deps.storage.putPrivateDoc(PLAY_INDEX_DOC, bad);
      await deps.storage.putPrivateDoc(PLAY_PROBE_DOC, bad);
      await deps.storage.putPrivateDoc(PLAY_GAME_DOC(GAME), bad);
      expect((await get("/api/play-data")).status).toBe(200);
      expect(await list()).toMatchObject({ at: null, games: [], index: null, probe: null });
      expect(await one()).toMatchObject({ at: null, summary: null, traces: null, brief: null, briefMarkdown: null });
    }
    await deps.storage.putPrivateDoc(PLAY_INDEX_DOC, { games: [{ id: GAME, sessions: "many", worst: 4 }] });
    expect((await list()).games).toEqual([{
      id: GAME, title: "", thumbUrl: "", version: 0, sessions: 0, people: 0, automated: 0, wins: 0, minutes: 0, findings: 0, serious: 0, worst: null, updated: "",
    }]);
  });
});
