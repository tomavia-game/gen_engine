import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseSpec, type GameBundle } from "@gen/spec";
import { buildReferenceCard } from "./card";
import { keywordScore, REFERENCE_TUNING, similarity } from "./similarity";

/**
 * Cards built from the study's stored bundles alone (as the back-fill and a republish build them), checked
 * against each other. Measured on the fifteen published games on 2026-12-16: a western and a harbour crime
 * game passed the subject gate against each other on "steal", "shoot", "take" and "lose", words every game's
 * synopsis uses; and a game that was asked for as another published game in other words must still be found.
 */
const card = (round: string, slug: string) => {
  const j = JSON.parse(readFileSync(new URL(`../../../../docs/study/${round}/bundles/${slug}.json`, import.meta.url), "utf8"));
  const bundle = { ...(j.bundle ?? j), spec: parseSpec((j.bundle ?? j).spec ?? j) } as GameBundle;
  return { ...buildReferenceCard({ bundle }), gameId: slug, version: 1, at: 1 };
};
const B = "2026-12-14-b";
const C = "2026-12-16";

describe("a subject taken from a game's own text (study bundles)", () => {
  it("holds no word for what every game has you do", () => {
    for (const c of [card(C, "dry-gulch"), card(B, "cannery-row"), card(B, "ringside-couriers"), card(C, "tide-knight")]) {
      expect(c.what.subject).toBe("text");
      for (const w of ["steal", "shoot", "take", "takes", "lose", "win", "use", "reach", "beat", "defeat"]) expect(c.what.keywords, `${c.gameId}: ${w}`).not.toContain(w);
      expect(c.what.keywords.length).toBeGreaterThanOrEqual(8);
    }
  });

  it("two different games that share only those words do not pass the subject gate", () => {
    const western = card(C, "dry-gulch");
    const harbour = card(B, "cannery-row");
    expect(keywordScore(western.what.keywords, harbour.what.keywords)).toBeLessThan(REFERENCE_TUNING.subject.keywords);
    // Asked with the mature rule set aside, in both directions: neither lends the other anything.
    expect(similarity({ what: western.what, mature: true }, harbour)).toBeLessThan(REFERENCE_TUNING.useAt);
    expect(similarity({ what: harbour.what, mature: true }, western)).toBeLessThan(REFERENCE_TUNING.useAt);
  });

  it("no pair of the stored games of two rounds passes the gate, except the game made as another one in other words", () => {
    const all = [...["cannery-row", "clockwork-mouse", "drowned-archive", "ice-shelf", "pumpkin-watch", "ringside-couriers"].map((s) => card(B, s)), ...["dry-gulch", "kitchen-titans", "oasis-keepers", "paper-fox", "redline-canyon", "sunken-library", "tide-knight"].map((s) => card(C, s))];
    const over: string[] = [];
    for (const a of all) for (const b of all) if (a !== b && similarity({ what: a.what, mature: true }, b) >= REFERENCE_TUNING.useAt) over.push(`${a.gameId}>${b.gameId}`);
    // Round C's sunken-library is round B's drowned-archive asked for again in other words: the one pair that should be found.
    expect(over.sort()).toEqual(["drowned-archive>sunken-library", "sunken-library>drowned-archive"]);
  });
});
