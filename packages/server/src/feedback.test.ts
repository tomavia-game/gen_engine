import { describe, expect, it } from "vitest";
import { FEEDBACK_LIMITS, parseFeedback, type FeedbackListItem } from "@gen/spec";
import { makeTestServer, putTestGame, req } from "./testing";

const GAME = "gamefb0000000001";

describe("player feedback", () => {
  it("stores feedback on a game and lists it newest first with the game's title and picture", async () => {
    const { handler, deps } = makeTestServer();
    await putTestGame(deps.storage, GAME, 2);
    expect((await handler(req("POST", `/api/games/${GAME}/feedback`, { text: "Fun boss!", rating: 5 }))).status).toBe(200);
    expect((await handler(req("POST", `/api/games/${GAME}/feedback`, { text: "  The jump was hard  " }))).status).toBe(200);
    const res = await handler(req("GET", "/api/feedback"));
    expect(res.status).toBe(200);
    const { feedback } = (await res.json()) as { feedback: FeedbackListItem[] };
    expect(feedback.map((f) => f.text)).toEqual(["The jump was hard", "Fun boss!"]);
    expect(feedback[1]).toMatchObject({ gameId: GAME, version: 2, rating: 5 });
    const game = await deps.storage.getGame(GAME);
    expect(feedback[0]).toMatchObject({ title: game!.title, thumbUrl: game!.thumbUrl });
    // Nothing about the sender is kept.
    expect(JSON.stringify(feedback)).not.toContain("203.0.113.7");
  });

  it("refuses empty text, bad ratings, unknown games, and too much from one address", async () => {
    const { handler, deps } = makeTestServer();
    await putTestGame(deps.storage, GAME);
    expect((await handler(req("POST", `/api/games/${GAME}/feedback`, { text: "  " }))).status).toBe(400);
    expect((await handler(req("POST", `/api/games/${GAME}/feedback`, { text: "x", rating: 9 }))).status).toBe(400);
    expect((await handler(req("POST", `/api/games/${GAME}/feedback`, { text: "x".repeat(FEEDBACK_LIMITS.maxChars + 1) }))).status).toBe(400);
    expect((await handler(req("POST", "/api/games/gamefb0000000099/feedback", { text: "hi" }))).status).toBe(404);
    for (let i = 0; i < FEEDBACK_LIMITS.perIpPerDay; i++) expect((await handler(req("POST", `/api/games/${GAME}/feedback`, { text: `n${i}` }))).status).toBe(200);
    expect((await handler(req("POST", `/api/games/${GAME}/feedback`, { text: "one more" }))).status).toBe(429);
  });

  it("asks for the key when one is set (FEEDBACK_KEY, else the access code)", async () => {
    const { handler } = makeTestServer({ CREATE_ACCESS_CODE: "Friends" });
    expect((await handler(req("GET", "/api/feedback"))).status).toBe(401);
    expect((await handler(req("GET", "/api/feedback", undefined, { "x-feedback-key": "wrong" }))).status).toBe(401);
    expect((await handler(req("GET", "/api/feedback", undefined, { "x-feedback-key": "friends" }))).status).toBe(200);
    const own = makeTestServer({ CREATE_ACCESS_CODE: "Friends", FEEDBACK_KEY: "secret" }).handler;
    expect((await own(req("GET", "/api/feedback", undefined, { "x-feedback-key": "friends" }))).status).toBe(401);
    expect((await own(req("GET", "/api/feedback?key=secret"))).status).toBe(200);
  });

  it("parses requests", () => {
    expect(parseFeedback({ text: " ok ", rating: 3 })).toEqual({ text: "ok", rating: 3 });
    expect(typeof parseFeedback({ text: "ok", rating: 2.5 })).toBe("string");
    expect(typeof parseFeedback(null)).toBe("string");
  });
});
