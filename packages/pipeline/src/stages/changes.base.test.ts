/**
 * Issue #48, proved through a seam the round's base already had: `creatorChanges(authored, spec)`.
 * This file imports nothing the fix added, so it runs on the base (f6758bc6) and fails there:
 * with every lock of a game opened, the old function returned an empty list, so the creator of
 * such a game was told nothing (the study's case: a build whose only ladder step was "Opening
 * locked ways" and whose job listed no change).
 */
import { describe, expect, it } from "vitest";
import { parseSpec, type GameSpec } from "@gen/spec";
import { FIXTURES, OPEN_FIXTURES } from "@gen/spec/fixtures";
import { creatorChanges } from "./changes";

/** The game with every gate on every way removed, as the ladder's opening step leaves it. Nothing else changes. */
function allWaysOpened(authored: GameSpec): GameSpec {
  const spec: GameSpec = structuredClone(authored);
  for (const region of spec.regions) for (const c of region.connections) delete (c as { gate?: unknown }).gate;
  return spec;
}
const gates = (spec: GameSpec) => spec.regions.flatMap((r) => r.connections).filter((c) => (c as { gate?: unknown }).gate).length;

describe("a game whose locks were all opened tells its creator (issue #48)", () => {
  for (const [name, raw] of [["top_lanternfox", FIXTURES.top_lanternfox!], ["side_emberwake", FIXTURES.side_emberwake!], ["open_sundered_vale", OPEN_FIXTURES.open_sundered_vale!]] as const) {
    it(`${name}: the change list is not empty and names an opened way`, () => {
      const authored = parseSpec(raw);
      expect(gates(authored)).toBeGreaterThan(0);
      const lines = creatorChanges(authored, allWaysOpened(authored));
      // On the base this list was empty.
      expect(lines.length).toBeGreaterThan(0);
      expect(lines.some((l) => /opened to make the game playable/.test(l))).toBe(true);
      for (const l of lines) expect(l).not.toMatch(/[a-z]+_[a-z]+/);
    });
  }

  it("a game that was not changed lists nothing", () => {
    const authored = parseSpec(FIXTURES.top_lanternfox!);
    expect(creatorChanges(authored, structuredClone(authored))).toEqual([]);
  });
});
