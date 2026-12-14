import { describe, expect, it } from "vitest";
import type { ReferenceCard } from "@gen/spec";
import { withPeople } from "./people";
import { referenceCheck } from "./check";
import { closest } from "./similarity";
import { queryOf } from "./pack";
import { FIXTURE_REQUESTS, fixtureCard, referenceHost } from "./testkit";

const row = (game: string, over: Record<string, unknown> = {}) => ({
  game, version: 1, kind: "side", difficulty: "standard", sessions: 40, wins: 30, winRate: 0.75, minutes: 9, minutesToWin: 11,
  fallsPer: 2, stuckPer: 0.2, helpPer: 0.1, pastFirst: 0.9, quitAt: null, quitShare: 0, confidence: "ok", ...over,
});
const index = (...games: unknown[]) => ({ v: 1, generatedAt: "2026-12-14T00:00:00Z", sessions: 80, games });

describe("how people fared, from telemetry/index.json", () => {
  const base = fixtureCard("side_emberwake", { withRequest: true });
  const a: ReferenceCard = { ...base, gameId: "aaaa" };
  const b: ReferenceCard = { ...base, gameId: "bbbb" };
  const request = FIXTURE_REQUESTS.side_emberwake!;

  it("puts the numbers of a trustworthy row on the card and ignores low-confidence rows and unknown games", () => {
    const out = withPeople([a, b], index(row("aaaa"), row("bbbb", { confidence: "low" }), row("zzzz")));
    expect(out[0]!.outcome.people).toEqual({ plays: 40, finishedPct: 75, medianMinutes: 9 });
    expect(out[1]!.outcome.people).toBeUndefined();
  });

  it("changes nothing with the empty file, a missing file or an unreadable one", () => {
    for (const idx of [{ v: 1, generatedAt: null, sessions: 0, games: [] }, undefined, "garbage", { v: 9 }]) {
      expect(withPeople([a, b], idx)).toEqual([a, b]);
    }
  });

  it("ranks the game people finished above an equally close game they left, and never lifts a game over the threshold", () => {
    const q = queryOf(request);
    // Equal scores: the id decides.
    expect(closest(q, [b, a]).map((x) => x.card.gameId)).toEqual(["aaaa", "bbbb"]);
    const fared = withPeople([a, b], index(row("aaaa", { winRate: 0.1 }), row("bbbb", { winRate: 0.9 })));
    expect(closest(q, fared).map((x) => x.card.gameId)).toEqual(["bbbb", "aaaa"]);
    // A game of another view stays out however well people did in it.
    const far: ReferenceCard = { ...fixtureCard("top_lanternfox", { withRequest: true }), gameId: "cccc" };
    expect(closest(q, withPeople([far], index(row("cccc", { winRate: 1 }))))).toEqual([]);
  });

  it("the reference check reads the file: the pack's sources follow how people fared", async () => {
    const host = referenceHost(async () => [a, b]);
    const without = await referenceCheck({ host, ...request });
    expect(without!.sources.map((s) => s.gameId)).toEqual(["aaaa", "bbbb"]);
    const withData = await referenceCheck({ host, ...request, telemetry: index(row("aaaa", { winRate: 0.1 }), row("bbbb", { winRate: 0.9 })) });
    expect(withData!.sources.map((s) => s.gameId)).toEqual(["bbbb", "aaaa"]);
  });
});
