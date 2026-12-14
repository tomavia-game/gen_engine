import { describe, expect, it } from "vitest";
import type { ReferenceCard } from "@gen/spec";
import { buildPack, queryOf } from "./pack";
import { FIXTURE_REQUESTS, fixtureCard } from "./testkit";

describe("set-ups only from games that passed the human check (design review 1, ruling 20)", () => {
  const request = FIXTURE_REQUESTS.side_emberwake!;
  const q = queryOf(request);

  it("the card records the human verdict name-free", () => {
    const card = fixtureCard("side_emberwake");
    expect(card.outcome.human).toEqual({ verdict: "ok", difficulty: "standard", minutes: 14.3 });
    // No boss or region id, no line of text from the report.
    expect(JSON.stringify(card.outcome)).not.toContain("plays as intended");
    expect(fixtureCard("side_emberwake", { human: "none" }).outcome.human).toBeUndefined();
  });

  it("a card with a passing verdict lends art and set-ups, bosses with their balance and fight", () => {
    const pack = buildPack(q, [fixtureCard("side_emberwake")])!;
    expect(pack.art.length).toBeGreaterThan(0);
    expect(pack.sprites.length).toBeGreaterThan(0);
    expect(pack.enemies.length).toBeGreaterThan(0);
    expect(pack.bosses.length).toBeGreaterThan(0);
    expect(pack.regions.length).toBeGreaterThan(0);
    expect(pack.bosses.some((b) => b.balance || b.fight)).toBe(true);
  });

  for (const human of ["none", "hard", "trivial", "unproven"] as const) {
    it(`a card with ${human === "none" ? "no human report" : `the verdict "${human}"`} lends art, world slots and sprites only`, () => {
      const pack = buildPack(q, [fixtureCard("side_emberwake", { human })])!;
      expect(pack.sources.length).toBe(1);
      expect(pack.art.length).toBeGreaterThan(0);
      expect(pack.world.length).toBeGreaterThan(0);
      expect(pack.sprites.length).toBeGreaterThan(0);
      expect(pack.enemies).toEqual([]);
      expect(pack.bosses).toEqual([]);
      expect(pack.regions).toEqual([]);
      expect(pack.open).toBeUndefined();
    });
  }

  it("with two close games, the set-ups come from the one that passed, the art from both", () => {
    const passed: ReferenceCard = { ...fixtureCard("side_emberwake"), gameId: "passed" };
    const failed: ReferenceCard = { ...fixtureCard("side_emberwake", { human: "hard" }), gameId: "failed" };
    const pack = buildPack(q, [failed, passed])!;
    expect(pack.sources.map((s) => s.gameId).sort()).toEqual(["failed", "passed"]);
    for (const e of [...pack.enemies, ...pack.bosses, ...pack.regions]) expect(e.from).toBe("passed");
    expect(pack.enemies.length).toBeGreaterThan(0);
  });

  it("an open world's set-up comes only from a card that passed", () => {
    const req = FIXTURE_REQUESTS.open_sundered_vale!;
    const oq = queryOf(req);
    expect(buildPack(oq, [fixtureCard("open_sundered_vale", { human: "none" })])!.open).toBeUndefined();
    expect(buildPack(oq, [fixtureCard("open_sundered_vale")])!.open).toBeDefined();
  });
});
