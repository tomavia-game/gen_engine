import { describe, expect, it } from "vitest";
import { PLAN_LIMITS, type Job, type OnboardingQuestion } from "@gen/spec";
import {
  carryAnswers, counter, defaultAnswers, isCardQuestion, layoutSheet, manyFull, minutesLabel, roundsLabel, roundsLeft, startRequest, toggleMany, viewLabel,
} from "./sheet";

const Q: OnboardingQuestion[] = [
  { id: "tone", kind: "one", group: "Story", help: "Look and mood.", text: "Feel?", options: [{ id: "a", label: "A" }, { id: "b", label: "B" }], default: "a" },
  { id: "genre", group: "World", text: "Kind?", options: [{ id: "x", label: "X" }, { id: "y", label: "Y" }], default: "x" },
  {
    id: "camera", kind: "one", group: "World", text: "Camera?", default: "chase",
    options: [{ id: "overhead", label: "Above", hint: "Wide." }, { id: "chase", label: "Behind", hint: "Close." }],
  },
  { id: "length", kind: "one", group: "Play", advanced: true, text: "Long?", options: [{ id: "s", label: "S" }, { id: "l", label: "L" }], default: "s" },
  { id: "features", kind: "many", max: 2, group: "Systems", advanced: true, text: "Systems?", options: [{ id: "p", label: "P" }, { id: "q", label: "Q" }, { id: "r", label: "R" }], default: "p" },
  { id: "notes", kind: "text", max: 600, group: "Story", text: "Anything else?", options: [], default: "" },
];

describe("design sheet layout", () => {
  it("groups up-front questions in sheet order, folds the advanced ones and keeps the note apart", () => {
    const l = layoutSheet(Q);
    expect(l.upFront.map((s) => [s.group, s.questions.map((q) => q.id)])).toEqual([
      ["World", ["genre", "camera"]],
      ["Story", ["tone"]],
    ]);
    expect(l.advanced.map((s) => s.group)).toEqual(["Play", "Systems"]);
    expect(l.note?.id).toBe("notes");
    // Old jobs: three plain questions, no groups, nothing folded.
    const old = layoutSheet([{ id: "mood", text: "Mood?", options: [{ id: "a", label: "A" }], default: "a" }]);
    expect(old.upFront).toEqual([{ group: "", questions: [expect.objectContaining({ id: "mood" })] }]);
    expect(old.advanced).toEqual([]);
    expect(old.note).toBeUndefined();
  });

  it("a notice leads the sheet with the genre choice under it (#8)", () => {
    const l = layoutSheet(Q, { notice: "We can't make tower defense yet. The closest we can make is a wave arena." });
    expect(l.lead?.id).toBe("genre");
    // Asked once: under the notice, not again in its group.
    expect(l.upFront.flatMap((s) => s.questions.map((q) => q.id))).not.toContain("genre");
    expect(l.upFront.map((s) => s.group)).toEqual(["World", "Story"]);
    // No notice, no lead: the genre stays in its group.
    expect(layoutSheet(Q).lead).toBeUndefined();
    expect(layoutSheet(Q, { notice: "  " }).lead).toBeUndefined();
  });

  it("the camera is shown as cards when every option has a description", () => {
    expect(isCardQuestion(Q[2]!)).toBe(true);
    expect(isCardQuestion(Q[0]!)).toBe(false);
  });

  it("defaults are every question's default, with an empty note (Surprise me)", () => {
    expect(defaultAnswers({ questions: Q })).toEqual({ tone: "a", genre: "x", camera: "chase", length: "s", features: "p", notes: "" });
  });

  it("many answers tick in option order and stop at the maximum", () => {
    const f = Q[4]!;
    expect(toggleMany(f, "p", "r")).toBe("p,r");
    expect(toggleMany(f, "r", "p")).toBe("p,r");
    expect(manyFull(f, "p,r")).toBe(true);
    expect(toggleMany(f, "p,r", "q")).toBe("p,r");
    expect(toggleMany(f, "p,r", "p")).toBe("r");
    expect(toggleMany(f, "", "q")).toBe("q");
  });

  it("counts characters for the note", () => {
    expect(counter("hello", 600)).toEqual({ label: "5/600", over: false });
    expect(counter("x".repeat(601), 600).over).toBe(true);
  });

  it("builds the start body: note in notes, not in answers; review and 18+ only when on", () => {
    const job: Pick<Job, "questions" | "mature"> = { questions: Q, mature: { themes: ["guns"], confirmed: false } };
    const answers = { ...defaultAnswers({ questions: Q }), notes: "typed here" };
    expect(startRequest(job, answers, { mature: true, notes: "  A crow.  ", review: true })).toEqual({
      answers: { tone: "a", genre: "x", camera: "chase", length: "s", features: "p" },
      mature: true,
      notes: "A crow.",
      review: true,
    });
    expect(startRequest({ questions: Q }, {}, { mature: true, notes: "", review: false })).toEqual({ answers: {} });
  });

  it("carries a retry's answers only where they still fit the fresh sheet", () => {
    expect(carryAnswers(Q, { tone: "b", genre: "zz", features: "q,zz,r", notes: "x", gone: "1" })).toEqual({ tone: "b", features: "q,r" });
  });
});

describe("plan review", () => {
  it("rounds left and their label", () => {
    expect(roundsLeft({})).toBe(PLAN_LIMITS.rounds);
    expect(roundsLeft({ planRound: PLAN_LIMITS.rounds + 2 })).toBe(0);
    expect(roundsLabel({ planRound: PLAN_LIMITS.rounds - 1 })).toBe("One change left.");
    expect(roundsLabel({ planRound: PLAN_LIMITS.rounds })).toMatch(/No changes left/);
    expect(roundsLabel({ planRound: 0 })).toMatch(/changes left\.$/);
  });

  it("labels the view, camera and minutes plainly", () => {
    expect(viewLabel({ view: "open", camera: "first" })).toBe("Open world, first person");
    expect(viewLabel({ view: "side" })).toBe("Side view");
    expect(minutesLabel(12.4)).toBe("About 12 minutes to play");
    expect(minutesLabel(1)).toBe("About 1 minute to play");
  });
});
