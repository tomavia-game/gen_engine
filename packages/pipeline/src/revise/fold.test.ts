/**
 * Never-folded lines are few by construction (fold.ts, second review of round C items 3 and 4): the longest list the
 * pipeline can make fits REVISION_LIMITS.changeLinesMax, and "kept at its earlier strength" is said only of a thing
 * of which nothing changed, in one line.
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { capChangeLines, parseSpec, REVISION_LIMITS, REVISION_NEVER_CUT, type GameSpec } from "@gen/spec";
import { foldNeverCut, keptLine } from "./fold";
import { proofLines } from "./run";

/** One list with `n` lines of every never-folded kind, worded as the pipeline words them. */
export function neverCut(n: number): { lines: string[]; balance: string[] } {
  const r = (k: number, f: (i: number) => string) => Array.from({ length: k }, (_, i) => f(i));
  return {
    lines: [
      ...r(n, (i) => `Not done: part ${i} of the request: nothing in the game changed for it.`),
      ...r(n, (i) => `Name ${i} already has that name, so nothing needed renaming.`),
      ...r(n, (i) => `This game has no setting for setting ${i}.`),
      ...r(n, (i) => `Corrected the number of waves in sign ${i} to match the game.`),
      "Only the difficulty was changed: adding, removing or reworking things can't be done in this game yet.",
      ...r(n, (i) => `Our playtest also re-balanced Boss ${i}, so the game can still be finished.`),
      "Rewrote 2 lines to keep the game inside the content rules.",
      "The map was laid out again.",
      "The Brass Moth was kept at its earlier strength.",
      ...r(REVISION_NEVER_CUT.settles, (i) => `Settled fault ${i} the stored game had.`),
    ],
    balance: r(n + 1, (i) => `The Thing ${i}: damage higher.`),
  };
}

describe("the longest list the pipeline can make", () => {
  it("folds each kind beyond its bound and fits changeLinesMax exactly, with the ordinary fold line", () => {
    const big = neverCut(12);
    const always = foldNeverCut(big.lines, big.balance);
    const ordinary = Array.from({ length: 30 }, (_, i) => `Ordinary ${i}.`);
    const out = capChangeLines(ordinary, { always });
    expect(always).toContain("Name 0, Name 1, Name 2 and nine more already had those names, so nothing needed renaming.");
    expect(always).toContain("This game has no setting for setting 0, setting 1, setting 2 or nine more things you asked to change.");
    expect(always).toContain("Corrected the number of waves in 12 lines to match the game.");
    expect(always[0]).toBe('Not done: twelve parts of your request, among them "part 0 of the request", "part 1 of the request", "part 2 of the request".');
    expect(always).toContain("Our playtest also re-balanced Boss 0, Boss 1, Boss 2 and nine more, so the game can still be finished.");
    expect(always).toContain("How hard The Thing 0, The Thing 1, The Thing 2 and ten more are also changed.");
    expect(out[out.length - 1]).toBe("And 30 more changes.");
    expect(out.length).toBeLessThanOrEqual(REVISION_LIMITS.changeLinesMax);
    // At every kind's bound nothing is folded, and that is the longest list: it is the limit itself.
    const atBound = neverCut(3);
    const most = capChangeLines(ordinary, { always: foldNeverCut(atBound.lines, [...atBound.balance]) });
    expect(most.length).toBe(REVISION_LIMITS.changeLinesMax);
    expect(REVISION_LIMITS.changeLinesMax).toBe(Object.values(REVISION_NEVER_CUT).reduce((a, b) => a + b, 0) + 1);
  });

  it("keeps the order: each kind stands where its first line stood", () => {
    const out = foldNeverCut(["X is already called that, so nothing was renamed.", "Only one.", "This game has no setting for a."]);
    expect(out).toEqual(["X is already called that, so nothing was renamed.", "Only one.", "This game has no setting for a."]);
  });
});

describe("kept at its earlier strength", () => {
  it("one line for one, up to three, and more", () => {
    expect(keptLine(["the Brass Owl"])).toEqual(["The Brass Owl was kept at its earlier strength."]);
    expect(keptLine(["A", "B", "C"])).toEqual(["A, B and C were kept at their earlier strength."]);
    expect(keptLine(["A", "B", "C", "D", "E", "F", "G", "H", "I"])).toEqual(["Nine enemies and bosses were kept at their earlier strength: A, B, C and six more."]);
  });

  const DATA = new URL("../../../../docs/study/2026-12-14-b/data/clockwork-mouse/", import.meta.url).pathname;
  const load = (f: string): { spec: GameSpec; balance: Record<string, number> } => {
    const b = JSON.parse(readFileSync(DATA + f, "utf8"));
    return { spec: parseSpec(b.spec), balance: b.balance ?? {} };
  };

  it("is not said of the owl whose tiers moved in the same edit, and is said of an untouched moth", () => {
    const v2 = load("bundle-v2.json");
    const v3 = load("bundle-v3.json");
    // The owl's damage put back (as holdDirection does): its tiers and health still moved.
    const shipped = { ...v3.balance, "brass_owl.damage": v2.balance["brass_owl.damage"]!, "brass_moth.damage": v2.balance["brass_moth.damage"]! };
    const was = { before: v2.spec, balanceBefore: v2.balance, balanceAfter: shipped };
    expect(proofLines(v3.spec, undefined, undefined, ["brass_owl.damage"], was)).toEqual([]);
    expect(proofLines(v3.spec, undefined, undefined, ["brass_owl.damage", "brass_moth.damage"], was)).toEqual(["The Brass Moth was kept at its earlier strength."]);
  });
});
