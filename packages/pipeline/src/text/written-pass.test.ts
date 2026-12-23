import { describe, expect, it } from "vitest";
import { wordCount, type GameSpec } from "@gen/spec";
import { FIXTURES } from "@gen/spec/fixtures";
import { plainTextIssues, type PlainIssue } from "@gen/verify";
import type { Run, Sections } from "../stages/context";
import { firstLook, missionFallbackFixes, judgeMissions, missionLooks, renderFirstLook, renderMissionLooks, truthOf } from "./comprehension";
import { finalText } from "./final";
import { keyForPath } from "./keys";
import { comprehensionFallback, paidIssues, textRepair } from "./pass";
import { fallback } from "./stale";
import { bundle, sampleGames, written } from "./written.testkit";

const fakeRun = (lines: { path: string; text: string }[], seen: string[]): Run => ({
  models: { json: async (req: { user: string }) => { seen.push(req.user); return { lines }; } },
  clock: { now: () => 0 }, timings: {}, deadline: { callTimeout: (ms: number) => ms }, log: () => {}, notes: [],
}) as unknown as Run;

describe("the first look of a written game", () => {
  it("shows the tracker with its place, and only for a written game", () => {
    for (const [name, spec] of sampleGames()) {
      const s = written(spec);
      const step = truthOf(s).firstStep;
      expect(step, name).toBe(truthOf(spec).firstStep);
      expect(renderFirstLook(firstLook(s)), name).toContain(`On screen while playing: the tracker reads "${step}" and a marker stands on that spot.`);
      expect(renderFirstLook(firstLook(spec)), name).not.toContain("On screen while playing");
    }
  });

  it("shows each mission's tracker too, and never writes the step into an offer", () => {
    const s = written(FIXTURES.open_saltmarrow!);
    const looks = missionLooks(s);
    expect(renderMissionLooks(looks).match(/On screen once you accept/g)).toHaveLength(looks.length);
    expect(missionFallbackFixes(s, judgeMissions(s, looks, { missions: [] }))).toEqual({});
    expect(renderMissionLooks(missionLooks(FIXTURES.open_saltmarrow!))).not.toContain("On screen");
  });
});

describe("the opening rebuilt by code", () => {
  const opening = (s: GameSpec) => comprehensionFallback(s, { textFixes: { "text.goal": "x", "text.intro[0]": "y" } } as unknown as Sections);

  it("sets a short goal and keeps the game's own intro line", () => {
    const s = written(bundle("2026-12-16/bundles/dry-gulch"));
    const out = opening(s);
    expect(out.tables!.goal).toBe("Defeat Cornelius Vane.");
    expect(out.tables!.intro).toEqual(s.text.intro.slice(0, 1));
    expect(JSON.stringify(out.tables)).not.toMatch(/Your goal:|First, /);
    expect(out.textFixes).toEqual({});
    expect(opening(written(s, "bare")).tables!.intro).toEqual([]);
  });

  it("stays as it was for a game without a written style", () => {
    expect((opening(bundle("2026-12-16/bundles/dry-gulch")).tables!.intro as string[])[0]).toMatch(/^Your goal: /);
  });
});

describe("the paid rewrite", () => {
  const cand = (path: string, text: string) => ({ path, text, problems: ["too long"] });

  it("asks for cuts in the game's voice and refuses a longer line", async () => {
    const s = written(FIXTURES.top_lanternfox!);
    s.lose.text = "The dark got you this time and it will do so again soon enough.";
    s.win.text = "The lamps are lit.";
    s.text.goal = "Defeat them.";
    const seen: string[] = [];
    const fixes = await textRepair(fakeRun([
      { path: "lose.text", text: "The dark got you." }, { path: "win.text", text: "The lamps are all lit again." }, { path: "text.goal", text: "Defeat it." },
    ], seen), s, [cand("lose.text", s.lose.text), cand("win.text", s.win.text)]);
    expect(fixes).toEqual({ [keyForPath(s, "lose.text")]: "The dark got you." });
    expect(seen[0]).toContain("# This game's voice: Plain");
    expect(seen[0]).toContain("Every fix is a cut");
    expect(seen[0]).not.toContain("What each quest-giver must tell the player");
  });

  it("refuses a line over the limit for its kind", async () => {
    const s = written(FIXTURES.top_lanternfox!);
    s.lose.text = Array.from({ length: 30 }, () => "dark").join(" ");
    const long = Array.from({ length: 13 }, () => "dark").join(" ");
    expect(wordCount(long)).toBe(13);
    expect(await textRepair(fakeRun([{ path: "lose.text", text: long }], []), s, [cand("lose.text", s.lose.text)])).toEqual({});
  });

  it("asks a stored game for what it always asked", async () => {
    const seen: string[] = [];
    const s = FIXTURES.top_lanternfox!;
    const fixes = await textRepair(fakeRun([{ path: "lose.text", text: `${s.lose.text} And one more thing.` }], seen), s, [cand("lose.text", s.lose.text)]);
    expect(Object.keys(fixes)).toHaveLength(1);
    expect(seen[0]).toContain("What each quest-giver must tell the player");
    expect(seen[0]).not.toContain("This game's voice");
  });

  it("pays for the new codes, but not for long talk or what code settles alone", () => {
    const issue = (code: string, path: string) => ({ code, path, message: "", hint: "" }) as PlainIssue;
    const s = written(FIXTURES.top_lanternfox!, "bare");
    s.quests[0]!.desc = "Rent is due.";
    const paid = paidIssues([
      issue("text.tell", "win.text"), issue("text.recites", "dialogues[0].nodes[0].text"), issue("text.over_limit", "lose.text"),
      issue("text.long_talk", "dialogues[0]"), issue("text.over_limit", "text.intro"), issue("text.over_limit", "regions[0].intro"), issue("text.over_limit", "quests[0].desc"),
    ], s);
    expect(paid.map((i) => i.path)).toEqual(["win.text", "dialogues[0].nodes[0].text", "lose.text"]);
  });
});

describe("text written after the cut", () => {
  it("stays short: replacements and the last text pass carry no place and no summary", () => {
    for (const [name, spec] of sampleGames()) {
      const s = written(spec);
      for (const p of ["text.goal", "win.text", "lose.text", "quests[0].desc", "quests[0].stages[0].text", "dialogues[0].nodes[0].text"]) expect(wordCount(fallback(s, p)), `${name} ${p}: ${fallback(s, p)}`).toBeLessThanOrEqual(12);
      const n = (x: GameSpec) => plainTextIssues(x).filter((i) => i.code === "text.over_limit").length;
      const before = n(s);
      finalText(s, structuredClone(s));
      expect(n(s), name).toBeLessThanOrEqual(before);
    }
  });
});
