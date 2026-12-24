/**
 * Play length against the length asked (#94), on the two shipped study games with the bot times
 * the study measured (docs/study/2026-12-14/data/<slug>/botplay.md): Tick Tock Climb asks for 8
 * minutes and the mid bot won in 2:03 and 1:27; Pearls in the Snow asks for 14 and won in 1:22.
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { parseSpec, type GameSpec, type VerifyReport } from "@gen/spec";
import { FIXTURES } from "@gen/spec/fixtures";
import { paceShort } from "./pace";

const bundle = (slug: string): GameSpec => {
  const j = JSON.parse(readFileSync(fileURLToPath(new URL(`../../../../docs/study/2026-12-14/bundles/${slug}.json`, import.meta.url)), "utf8"));
  return parseSpec(j.spec ?? j);
};
const runs = (xs: [VerifyReport["playtests"][number]["skill"], VerifyReport["playtests"][number]["outcome"], number][]) =>
  xs.map(([skill, outcome, seconds]) => ({ skill, outcome, seconds, seed: 1, deaths: 0, kills: 0, damageTaken: 0, questsDone: [], regionsVisited: [] })) as unknown as VerifyReport["playtests"];

describe("a game well under the length asked (#94)", () => {
  it("Tick Tock Climb is reported", () => {
    const s = bundle("clockwork-mouse");
    expect(s.meta.minutes).toBe(8);
    const p = paceShort(s, runs([["low", "won", 105], ["mid", "won", 123], ["mid", "won", 87], ["mid", "lost", 199], ["high", "won", 49]]))!;
    expect(p.issue.code).toBe("pace.short");
    expect(p.issue.severity).toBe("warn");
    expect(p.line).toBe("The game is shorter than asked: about 3 minutes for a first play, against the 8 minutes you chose.");
  });

  it("Pearls in the Snow is reported", () => {
    const s = bundle("hotel-heron");
    expect(paceShort(s, runs([["mid", "won", 82]]))?.line).toMatch(/^The game is shorter than asked: about 3 minutes for a first play, against the 14 minutes you chose\.$/);
  });

  it("a game near its length, an unwon game and an open world are not", () => {
    const s = bundle("clockwork-mouse");
    expect(paceShort(s, runs([["mid", "won", 180]]))).toBeNull();
    expect(paceShort(s, runs([["mid", "lost", 30]]))).toBeNull();
    expect(paceShort(FIXTURES.open_saltmarrow!, runs([["mid", "won", 5]]))).toBeNull();
  });

  it("one play time on the page: Red Maple Pass says the test player's six minutes in both lines", () => {
    const at = (rel: string) => JSON.parse(readFileSync(fileURLToPath(new URL(`../../../../docs/study/2026-12-23/${rel}`, import.meta.url)), "utf8"));
    const b = at("bundles/ronin-bridge.json");
    const job = at("data/ronin-bridge/job.json");
    const s = parseSpec(b.spec);
    const p = paceShort(s, runs([["mid", "won", 120]]), b.human.minutes)!;
    expect((job.job ?? job).playtest.line).toContain("finished in about 6 minutes");
    expect(p.line).toBe("The game is shorter than asked: about 6 minutes for a first play, against the 15 minutes you chose.");
    expect(p.issue.message).toContain("our test player took about 6 min");
    expect(paceShort(s, runs([["mid", "won", 120]]), 0)!.line).toContain("about 4 minutes");
    expect(paceShort(s, runs([["mid", "won", 120]]), 9)).toBeNull();
  });

  it("Lantern Broth is told once, with the test player's five minutes in both lines", () => {
    const at = (rel: string) => JSON.parse(readFileSync(fileURLToPath(new URL(`../../../../docs/study/2026-12-23/${rel}`, import.meta.url)), "utf8"));
    const b = at("bundles/ramen-run.json");
    const job = at("data/ramen-run/job.json");
    const s = parseSpec(b.spec);
    const mid = runs([["mid", "won", 94.6], ["mid", "won", 125], ["mid", "won", 91]]);
    expect((job.job ?? job).changes.at(-1)).toBe(paceShort(s, mid)!.line);
    expect((job.job ?? job).playtest.line).toContain("finished in about 5 minutes");
    expect(paceShort(s, mid, b.human.minutes)!.line).toBe("The game is shorter than asked: about 5 minutes for a first play, against the 15 minutes you chose.");
  });
});
