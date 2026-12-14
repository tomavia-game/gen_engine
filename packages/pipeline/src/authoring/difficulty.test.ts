/**
 * Difficulty on the design sheet, always (feedback round, stream G, deliverable 6): every sheet asks it
 * up front in the Play group, defaulting to intake's reading of the prompt, and the creator's answer is
 * what compile writes to spec.meta.difficulty (the level the playtests prove).
 */
import { describe, expect, it, vi } from "vitest";
import { FIXTURES } from "@gen/spec/fixtures";
import type { GameSpec, HumanReport, IntakeOutput } from "@gen/spec";
import { DIFFICULTY_SHEET } from "@gen/design";
import { designChoices, difficultyFromPrompt, choiceFromIntake, type IntakeState } from "./axes";
import { preferenceLines } from "../prompts/preferences";
import { intake } from "../stages/intake";
import { runPipelineDetailed } from "../run";
import { finishHuman } from "../finish";
import { CostMeter } from "../providers/cost";
import { FakeModels, VirtualClock, fakeHost, fakeIntake } from "../testing/fake";

const SHEET_OPTIONS = DIFFICULTY_SHEET.map((d) => [d.id, d.label]);

async function sheetFor(prompt: string, over: Record<string, unknown> = {}, spec: GameSpec = FIXTURES.side_emberwake!): Promise<IntakeOutput> {
  const clock = new VirtualClock();
  const meter = new CostMeter();
  const view = spec.meta.view;
  const models = new FakeModels(spec, clock, meter, { answers: { intake: () => fakeIntake(view, over) } });
  return intake(prompt, fakeHost().host, { models, meter, clock });
}

const difficultyOf = (r: IntakeOutput) => r.questions.find((q) => q.id === "difficulty");

describe("the difficulty question is always on the sheet", () => {
  const base = fakeIntake("side");
  const cases: { name: string; prompt: string; over: Record<string, unknown>; want: string }[] = [
    { name: "nothing said: standard", prompt: "a test game", over: {}, want: "standard" },
    { name: "the model reads it as settled", prompt: "a fox in a forest", over: { known: { ...base.known, difficulty: "tough" } }, want: "tough" },
    { name: "the model's guess", prompt: "a fox in a forest", over: { guess: { ...base.guess, difficulty: "relaxed" } }, want: "relaxed" },
    { name: "plain words: hard", prompt: "a really hard platformer with brutal bosses", over: {}, want: "tough" },
    { name: "plain words: for my kid", prompt: "a game for my kid about a friendly dragon", over: {}, want: "relaxed" },
    { name: "plain words: relaxing", prompt: "a relaxing walk through a lantern festival", over: {}, want: "relaxed" },
    // A cosy genre's guidance rule used to skip the question.
    { name: "a cosy genre", prompt: "a cosy village", over: { known: { ...base.known, genre: "cozy_exploration", view: "top" }, guess: { ...base.guess, genre: "cozy_exploration", view: "top", difficulty: "relaxed" } }, want: "relaxed" },
    // Recipes whose rule skipped or ranked it: survivor arena, roguelite, stealth.
    { name: "a horde survival game", prompt: "survive the horde", over: { known: { ...base.known, genre: "survivor_arena", view: "top" } }, want: "standard" },
    { name: "an open city", prompt: "an open world crime city with stolen cars", over: { known: { ...base.known, genre: "city_sandbox", structure: "open_world", view: "top" } }, want: "standard" },
  ];
  for (const c of cases) {
    it(`${c.name}: up front in Play, three plain levels, default ${c.want}`, async () => {
      const r = await sheetFor(c.prompt, c.over);
      expect(r.ok).toBe(true);
      const d = difficultyOf(r)!;
      expect(d, c.name).toBeTruthy();
      expect(r.questions.filter((q) => q.id === "difficulty")).toHaveLength(1);
      expect(d).toMatchObject({ kind: "one", group: "Play", default: c.want, help: "Sets how forgiving fights and timers are. The game is playtested with this setting before you get it." });
      expect(d.advanced).toBeUndefined();
      expect(d.options.map((o) => [o.id, o.label])).toEqual(SHEET_OPTIONS);
      for (const o of d.options) expect(o.hint).toMatch(/^For /);
      expect((r.state as IntakeState).choice.difficulty).toBe(c.want);
    });
  }

  it("keeps the sheet's own wording even when the model wrote a difficulty question", async () => {
    const r = await sheetFor("a jumping game", {
      questions: [{ axis: "difficulty", text: "How spicy?", options: [{ option: "relaxed", label: "Mild", hint: "" }, { option: "tough", label: "Hot", hint: "" }] }],
    });
    const d = difficultyOf(r)!;
    expect(d.text).toBe("How challenging should it be?");
    expect(d.options.map((o) => o.label)).toEqual(["Relaxed", "Balanced", "Tough"]);
  });

  it("plain words back the model only when it did not read the difficulty as settled", () => {
    const read = choiceFromIntake(fakeIntake("side", { known: { ...fakeIntake("side").known, difficulty: "relaxed" } }) as Parameters<typeof choiceFromIntake>[0]);
    expect(difficultyFromPrompt("a brutal game", read)).toBe(read);
    const guess = choiceFromIntake(fakeIntake("side") as Parameters<typeof choiceFromIntake>[0]);
    expect(difficultyFromPrompt("a brutal game", guess).choice.difficulty).toBe("tough");
    expect(difficultyFromPrompt("a hard-boiled detective story", guess)).toBe(guess);
    expect(difficultyFromPrompt("an easy game with brutal bosses", guess)).toBe(guess);
  });
});

describe("the answer decides spec.meta.difficulty", () => {
  vi.setConfig({ testTimeout: 120_000 });

  it("the answer is decided and the prompts keep the axis's own words", async () => {
    const r = await sheetFor("a test game");
    const state = r.state as IntakeState;
    const c = designChoices(state, { difficulty: "tough" });
    expect(c.axes.difficulty).toBe("tough");
    expect(c.axes.decided).toContain("difficulty");
    const lines = preferenceLines(c);
    expect(lines).toContain("How challenging should it be? -> Bring it on (Hard fights and tricky jumps for practised hands.)");
    expect(lines.join("\n")).not.toContain("For practised players");
    expect(designChoices(state, {}).axes.difficulty).toBe("standard");
  });

  async function built(prompt: string, answers: Record<string, string>) {
    const clock = new VirtualClock();
    const meter = new CostMeter();
    const spec = FIXTURES.side_emberwake!;
    const models = new FakeModels(spec, clock, meter);
    const h = fakeHost();
    const i = await intake(prompt, h.host, { models, meter, clock });
    const r = await runPipelineDetailed({ jobId: "j", gameId: "g", prompt, answers, intake: i.state, seed: 7 }, h.host, { models, meter, clock, stopAfter: "static" });
    return r.output.bundle.spec;
  }

  it("through the fixture pipeline: each answer reaches the compiled spec", async () => {
    expect((await built("a test game", { difficulty: "tough" })).meta.difficulty).toBe("tough");
    expect((await built("a test game", { difficulty: "relaxed" })).meta.difficulty).toBe("relaxed");
    // No answer: the default, which is intake's reading of the prompt.
    expect((await built("a really hard platformer", {})).meta.difficulty).toBe("tough");
  });
});

describe("the bundle carries what the playtests found", () => {
  const human: HumanReport = {
    version: 1, difficulty: "standard", profile: "average", seeds: 3, bosses: [], regions: [], stages: {}, tightJumps: 0, minutes: 12,
    verdict: "ok", line: "Playtested for a balanced game: our test player (average skill), a simulated player that reacts later than a bot, makes mistakes and has a limited number of tries, beat the boss on the second try.", ms: 10,
  };
  const report = (h?: HumanReport) => ({ ok: true, issues: [], playtests: [], balance: { hp: 1.1 }, checklist: [], ms: 0, ...(h ? { human: h } : {}) });

  // The finished bundle's human record (finish.ts finishHuman; the unused gameBundle() helper is gone, code review 5 h12).
  it("copies report.human into the bundle when the human stage ran", () => {
    expect(finishHuman(report(human), undefined, false)).toEqual({ human });
  });

  it("leaves the bundle as before when it did not", () => {
    expect(finishHuman(report(), undefined, false)).toEqual({});
  });
});
