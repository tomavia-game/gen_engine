import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { FEATURE_DEFAULTS, GENRES, OPEN_GENRES } from "@gen/design";
import { FIXTURES } from "@gen/spec/fixtures";
import { CostMeter } from "../providers/cost";
import { gamePlanOf } from "../plan";
import { intake } from "../stages/intake";
import { FakeModels, VirtualClock, fakeHost } from "../testing/fake";
import { axesFromChoice, choiceFromIntake, designChoices, openKindOf, sheetFromIntake, type AxisChoice, type IntakeState } from "./axes";

const ROOT = path.resolve(__dirname, "../../../..");
const study = JSON.parse(readFileSync(path.join(ROOT, "docs/study/2026-12-23/data/savanna-lens/config.json"), "utf8")) as { prompt: string; answers: Record<string, string> };
const COZY = { view: "top", genre: "cozy_exploration", combat: "none", structure: "open_world", progression: "collection", narrative: "some", tone: "cozy", length: "standard", difficulty: "relaxed" } as AxisChoice;

function stateOf(choice: AxisChoice, known: Partial<AxisChoice> = {}): IntakeState {
  const { questions, questionAxis } = sheetFromIntake({}, known, choice);
  return { v: 3, axes: axesFromChoice(choice, {}), choice, known, summary: "", questions, questionAxis };
}
const defaultsOf = (s: IntakeState) => Object.fromEntries(s.questions.map((q) => [q.id, q.default]));

describe("an open world whose kind intake did not name (#339)", () => {
  const regional = GENRES.filter((g) => !Object.hasOwn(OPEN_GENRES, g));

  it("is never read as a city unless the prompt has city words, whatever regional kind came with it", () => {
    for (const genre of regional) {
      const read = choiceFromIntake({ known: { structure: "open_world", genre }, guess: { ...COZY, genre } } as never);
      expect(openKindOf(study.prompt, "", read).choice.genre, genre).toBe("open_adventure");
      expect(openKindOf(study.prompt, "city_sandbox", read).choice.genre, genre).toBe("open_adventure");
      expect(openKindOf("An open world city run by gangs", "", read).choice.genre, genre).toBe("city_sandbox");
      expect(openKindOf("An open world where I gather wood and build a cabin", "", read).choice.genre, genre).toBe("survival_sandbox");
      expect(stateOf({ ...COZY, genre }).questions.find((q) => q.id === "genre")!.default, genre).toBe("open_adventure");
    }
  });

  it("keeps the study's sheet: untouched, sent back as shown, and as answered", () => {
    const s = stateOf(COZY);
    for (const answers of [{}, defaultsOf(s), study.answers] as Record<string, string>[]) {
      const c = designChoices(s, answers);
      expect(c.axes.genre).toBe("open_adventure");
      expect(c.camera).toBe("chase");
      expect(c.features).toContain("animals");
      expect(c.dropped).toBeUndefined();
    }
  });
});

describe("intake on the study's prompt (#338, #339)", () => {
  it("offers an adventure with animals ticked, and says what a photograph is", async () => {
    const { length: _length, ...known } = COZY;
    const models = new FakeModels(FIXTURES.top_lanternfox!, new VirtualClock(), new CostMeter(), { answers: { intake: () => ({ safety: "ok", refusal: "", summary: "A safari.", references: [], toneWords: "", tags: [], mature: [], secondaryGenre: "none", known, guess: COZY, questions: [] }) } });
    const r = await intake(study.prompt, fakeHost().host, { models });
    const st = r.state as IntakeState;
    expect(st.choice.genre).toBe("open_adventure");
    expect(r.questions.find((q) => q.id === "genre")!.default).toBe("open_adventure");
    expect(r.questions.find((q) => q.id === "features")!.default).toContain("animals");
    expect(r.notice).toContain("no camera");
  });
});

describe("one answer never drops another silently (#339)", () => {
  it("another kind of open world keeps the camera and the animals that were sent", () => {
    const s = stateOf({ ...COZY, genre: "open_adventure" });
    for (const genre of ["city_sandbox", "survival_sandbox"]) {
      const shown = designChoices(s, { ...defaultsOf(s), genre });
      expect(shown.camera, genre).toBe("chase");
      expect(shown.features, genre).toContain("animals");
      const own = genre === "city_sandbox" ? FEATURE_DEFAULTS.city : FEATURE_DEFAULTS.survival;
      expect(shown.features, genre).toEqual(expect.arrayContaining(own));
      const picked = designChoices(s, { genre, camera: "first", features: "animals,secrets" });
      expect(picked.camera).toBe("first");
      expect(picked.features).toEqual(["animals", "secrets"]);
    }
  });

  it("what the new kind cannot have is said", () => {
    const s = stateOf({ ...COZY, genre: "open_adventure" });
    const c = designChoices(s, { genre: "survival_sandbox", features: "animals,rooftops" });
    expect(c.features).toEqual(["animals"]);
    expect(c.dropped).toEqual(["This kind of open world cannot have everything you ticked. Left out: rooftops to climb."]);
  });

  it("a regional game says it does not use the camera that was chosen", () => {
    const s = stateOf({ ...COZY, genre: "twin_stick_shooter", structure: "stages" });
    const c = designChoices(s, { camera: "first", features: "secrets" });
    if (s.questions.some((q) => q.id === "camera")) expect(c.dropped).toEqual(["The kind of game you picked is not an open world, so it does not use the camera, the extra systems you chose."]);
    expect(designChoices(s, defaultsOf(s)).dropped).toBeUndefined();
  });
});

describe("the plan of a game without fighting (#339)", () => {
  it("has no line about guns, police, gangs or stealing, in any kind of open world", () => {
    const brief = { title: "T", tagline: "", loop: "", fantasy: "", regions: [], cast: [], beats: [], minutes: 30 };
    for (const open of ["city", "survival", "core", "both"] as const) {
      const plan = (combat: string) => gamePlanOf({ brief } as never, { open, axes: { ...axesFromChoice({ ...COZY, combat }, {}) }, notes: [] }).systems.join("\n");
      expect(plan("none"), open).not.toMatch(/gun|police|gang|steal|rob\b|bount|fight|guard|armour|danger/i);
      expect(plan("none").length).toBeGreaterThan(40);
    }
    expect(gamePlanOf({ brief } as never, { open: "city", axes: axesFromChoice({ ...COZY, combat: "close" }, {}), notes: [] }).systems.join("\n")).toMatch(/Police/);
  });
});
