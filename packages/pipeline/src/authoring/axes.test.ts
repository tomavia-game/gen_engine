import { describe, expect, it } from "vitest";
import { CAMERA_MODES, OPEN_FEATURES, PLAN_LIMITS } from "@gen/spec";
import { FIXTURES, OPEN_FIXTURES } from "@gen/spec/fixtures";
import { FEATURE_DEFAULTS, axisById, type SheetId } from "@gen/design";
import {
  OPEN_LENGTH_MINUTES, applyAnswers, axesFromChoice, choiceFromIntake, choiceFromPrompt, choiceFromWords, decidedCamera, decidedDifficulty, decidedMinutes,
  defaultAxes, designChoices, isIntakeState, openOnlyWhenAsked, sheetFromIntake, type IntakeState,
} from "./axes";
import type { IntakeOut } from "./intake";
import { compile } from "../compile/compile";
import { decompile } from "../compile/decompile";
import { NOTE_PREFIX, preferencesBlock } from "../prompts/preferences";
import { briefUser } from "../prompts/stages";
import { intake } from "../stages/intake";
import { CostMeter } from "../providers/cost";
import { FakeModels, VirtualClock, fakeHost as makeFakeHost } from "../testing/fake";

const out = (o: Record<string, unknown>) => o as unknown as Partial<IntakeOut>;
const fakeHost = () => makeFakeHost().host;
const clock = new VirtualClock();
const fakeIntakeModels = (o: Partial<IntakeOut>) => new FakeModels(FIXTURES.top_lanternfox!, clock, new CostMeter(), { answers: { intake: () => ({ safety: "ok", refusal: "", summary: "A city game.", references: [], toneWords: "", tags: [], mature: [], ...o }) } });

describe("an open world only when it is asked for", () => {
  const guessedOpen = out({
    known: {},
    guess: { genre: "open_adventure", structure: "connected", view: "top" },
    secondaryGenre: "none",
    questions: [{ axis: "genre", text: "What kind of voyage?", options: [{ option: "open_adventure", label: "Open sea", hint: "" }, { option: "cozy_exploration", label: "A calm row", hint: "" }, { option: "story_adventure", label: "A story", hint: "" }] }],
  });

  it("a guessed open-world genre defaults to the first regional option of the model's own question", () => {
    const r = openOnlyWhenAsked("a rowing adventure across foggy islands to reach the last lighthouse", guessedOpen, choiceFromIntake(guessedOpen));
    expect(r.choice.genre).toBe("cozy_exploration");
  });

  it("the secondary genre comes first, and a guessed open structure goes back to the fallback", () => {
    const o = out({ known: {}, guess: { genre: "city_sandbox", structure: "open_world" }, secondaryGenre: "twin_stick_shooter", questions: [] });
    const r = openOnlyWhenAsked("a courier in a rainy city", o, choiceFromIntake(o));
    expect(r.choice.genre).toBe("twin_stick_shooter");
    expect(r.choice.structure).not.toBe("open_world");
  });

  it("stays an open world when the prompt says so, or the model reads it as settled", () => {
    const said = openOnlyWhenAsked("an open-world rowing adventure across foggy islands", guessedOpen, choiceFromIntake(guessedOpen));
    expect(said.choice.genre).toBe("open_adventure");
    const o = out({ known: { genre: "survival_sandbox" }, guess: { genre: "survival_sandbox", structure: "open_world" }, questions: [] });
    expect(openOnlyWhenAsked("chop trees, craft tools and build a home in a huge wild valley", o, choiceFromIntake(o)).choice.genre).toBe("survival_sandbox");
    const k = out({ known: { structure: "open_world" }, guess: { genre: "city_sandbox", structure: "open_world" }, questions: [] });
    expect(openOnlyWhenAsked("roam a whole city, steal cars and take jobs", k, choiceFromIntake(k)).choice.genre).toBe("city_sandbox");
  });

  it("regional guesses are left alone", () => {
    const o = out({ known: {}, guess: { genre: "story_adventure" }, questions: [] });
    const read = choiceFromIntake(o);
    expect(openOnlyWhenAsked("a fox courier", o, read)).toBe(read);
  });

  it("a request that names a well-known sandbox is that kind of open world, whatever the model guessed", () => {
    const side = out({ known: {}, guess: { genre: "collectathon", structure: "stages", view: "side" }, questions: [] });
    const blocks = openOnlyWhenAsked("make minecraft", side, choiceFromIntake(side));
    expect(blocks.choice).toMatchObject({ genre: "survival_sandbox", structure: "open_world", view: "top" });
    expect(blocks.known).toMatchObject({ genre: "survival_sandbox", structure: "open_world" });
    const city = openOnlyWhenAsked("Make GTA", side, choiceFromIntake(side));
    expect(city.choice).toMatchObject({ genre: "city_sandbox", structure: "open_world", view: "top" });
    expect(choiceFromPrompt("something like skyrim but tiny", choiceFromIntake({})).choice.genre).toBe("open_adventure");
    const cam = (prompt: string) => sheetState(side, prompt).questions.find((q) => q.id === "camera")?.default;
    expect(cam("make minecraft")).toBe("first");
    expect(cam("make GTA")).toBe("chase");
  });

  it("a named game the model reads as an open world stays one", () => {
    const o = out({ known: {}, guess: { genre: "open_adventure", structure: "open_world", view: "top" }, references: [{ name: "Some Island Game", feel: "roam one island freely" }], questions: [] });
    expect(openOnlyWhenAsked("a game like that island one", o, choiceFromIntake(o)).choice.structure).toBe("open_world");
  });

  it("with no model answer, plain words in the prompt still make an open world", () => {
    const read = choiceFromPrompt("an open-world crime city with stolen cars", choiceFromIntake({}));
    expect(read.choice).toMatchObject({ genre: "city_sandbox", structure: "open_world", view: "top" });
  });
});

describe("with no model answer, the view and kind of game in plain words", () => {
  const words = (prompt: string) => choiceFromPrompt(prompt, choiceFromWords(prompt, choiceFromIntake({})));
  const axes = (prompt: string) => axesFromChoice(words(prompt).choice, {});

  it("reads a top view, and does not let the side-view fallback genre take it back (the 2026-12-14 lighthouse cat)", () => {
    const prompt = "a small top-down game about a lighthouse keeper's cat who relights three lamps";
    expect(words(prompt).known.view).toBe("top");
    expect(axes(prompt)).toMatchObject({ view: "top", genre: "top_down_adventure" });
    for (const p of ["a top down game about bees", "a game seen from above about a lost dog", "a farm in bird's-eye view", "a heist with an overhead camera"]) {
      expect(axes(p).view, p).toBe("top");
    }
    expect(axes("a game about overhead power lines").view).toBe("side");
  });
  it("reads side-scrolling and platformers as the side view", () => {
    expect(axes("a side-scrolling game about a fox")).toMatchObject({ view: "side", genre: "action_platformer" });
    expect(axes("a platformer about a paper bird")).toMatchObject({ view: "side", genre: "action_platformer" });
    expect(axes("a hard precision platformer about a paper bird")).toMatchObject({ view: "side", genre: "precision_platformer" });
    expect(words("a sidescroller").known.view).toBe("side");
  });
  it("reads a kind of game named without a view (the goblin dungeon crawler)", () => {
    expect(axes("a dungeon crawler where you are a goblin accountant")).toMatchObject({ view: "top", genre: "dungeon_crawler" });
    expect(words("a dungeon crawler where you are a goblin accountant").known.genre).toBe("dungeon_crawler");
    expect(axes("a twin-stick shooter in a bakery").genre).toBe("twin_stick_shooter");
  });
  it("keeps a view and a kind of game that disagree apart: the stated view wins", () => {
    expect(axes("a top-down platformer").view).toBe("top");
  });
  it("leaves a prompt with neither alone, and an open world still wins", () => {
    expect(words("a game about a cat")).toEqual(choiceFromIntake({}));
    expect(words("a top-down open-world crime city").choice).toMatchObject({ genre: "city_sandbox", structure: "open_world", view: "top" });
  });
  it("changes nothing when the intake model answers", async () => {
    const spec = FIXTURES[Object.keys(FIXTURES)[0]!]!;
    const meter = new CostMeter();
    const models = new FakeModels(spec, clock, meter);
    const answered = await intake("a side-scrolling platformer", fakeHost(), { models, meter, clock });
    const st = answered.state as IntakeState;
    expect(st.axes.view).toBe(spec.meta.view);
    expect(st.fromWords).toBeUndefined();
    expect(answered.notice).toBeUndefined();
  });
  it("tells the creator the sheet came from the prompt's words, and the run notes it", async () => {
    const spec = FIXTURES[Object.keys(FIXTURES)[0]!]!;
    const meter = new CostMeter();
    const models = new FakeModels(spec, clock, meter, { fail: ["intake"] });
    const r = await intake("a small top-down game about a lighthouse keeper's cat who relights three lamps", fakeHost(), { models, meter, clock });
    const st = r.state as IntakeState;
    expect(st.fromWords).toBe(true);
    expect(st.axes).toMatchObject({ view: "top", genre: "top_down_adventure" });
    expect(r.notice).toMatch(/could not read your idea in detail in time/);
    expect(r.questions.some((q) => q.id === "genre")).toBe(true);
  });
});

const CAMS = Object.keys(CAMERA_MODES);
const FEATS = Object.keys(OPEN_FEATURES);

function sheetState(o: Partial<IntakeOut>, prompt = "a city crime sandbox") {
  const read = openOnlyWhenAsked(prompt, o, choiceFromIntake(o));
  const axes = axesFromChoice(read.choice, o);
  const { questions, questionAxis } = sheetFromIntake(o, read.known, read.choice, { cameras: CAMS, features: FEATS });
  const state: IntakeState = { v: 3, axes, choice: read.choice, known: read.known, summary: "", questions, questionAxis };
  return state;
}

const city = out({
  known: { genre: "city_sandbox", structure: "open_world", view: "top" },
  guess: { genre: "city_sandbox", structure: "open_world", view: "top", difficulty: "standard", length: "standard", tone: "intense" },
  secondaryGenre: "none",
  questions: [{ axis: "tone", text: "How should the streets feel?", options: [{ option: "intense", label: "Hard and loud", hint: "" }, { option: "playful", label: "Cartoon chaos", hint: "" }] }],
});

describe("the design sheet from intake", () => {
  it("asks every question that applies, kinds one, many and text, with groups and help", () => {
    const s = sheetState(city);
    const by = new Map(s.questions.map((q) => [q.id, q]));
    for (const q of s.questions) {
      expect(q.group, q.id).toBeTruthy();
      expect(q.help, q.id).toBeTruthy();
      expect(q.kind, q.id).toBeTruthy();
      expect(s.questionAxis[q.id]).toBe(q.id);
    }
    expect(by.get("tone")!.text).toBe("How should the streets feel?");
    expect(by.get("tone")!.advanced).toBeUndefined();
    expect(by.get("camera")).toMatchObject({ kind: "one", default: "chase" });
    expect(by.get("camera")!.advanced).toBeUndefined();
    expect(by.get("features")).toMatchObject({ kind: "many", advanced: true });
    expect(by.get("notes")).toMatchObject({ kind: "text", max: PLAN_LIMITS.notesChars });
    expect(by.has("view")).toBe(false);
    expect(by.has("difficulty")).toBe(true);
  });

  it("every default gives exactly intake's reading (Surprise me)", () => {
    const s = sheetState(city);
    const c = designChoices(s, {});
    expect(c.axes.genre).toBe("city_sandbox");
    expect(c.axes.mood).toBe("intense");
    expect(c.camera).toBe("chase");
    expect(c.size).toBe("M");
    expect(c.features).toEqual(FEATURE_DEFAULTS.city);
    expect(c.notes).toBe("");
    const same = designChoices(s, Object.fromEntries(s.questions.map((q) => [q.id, q.default])));
    expect(same).toEqual(c);
  });

  it("answers of each kind are applied; bad ids are ignored, many answers are capped, the note is clipped", () => {
    const s = sheetState(city);
    const max = s.questions.find((q) => q.id === "features")!.max!;
    const c = designChoices(s, {
      camera: "first", size: "L", difficulty: "tough", length: "long",
      features: "property,not_a_feature,property,stealth", notes: "ignored when a note is passed",
    }, `  A rival   called the Magpie.  ${"x".repeat(900)}`);
    expect(c.camera).toBe("first");
    expect(c.size).toBe("L");
    expect(c.axes).toMatchObject({ camera: "first", size: "L", difficulty: "tough", length: "long" });
    expect(c.features).toEqual(["property", "stealth"]);
    expect(c.features.length).toBeLessThanOrEqual(max);
    expect(c.notes.startsWith("A rival called the Magpie.")).toBe(true);
    expect(c.notes.length).toBeLessThanOrEqual(PLAN_LIMITS.notesChars);
    expect(c.axes.decided).toEqual(expect.arrayContaining(["camera", "size", "difficulty", "length", "features", "genre"]));
    expect(designChoices(s, { features: "" }).features).toEqual([]);
    expect(designChoices(s, { notes: "From the text answer" }).notes).toBe("From the text answer");
  });

  it("voice and words are asked with the pick as the default, and only a changed answer is carried", () => {
    const s = sheetState(city);
    const voice = s.questions.find((q) => q.id === "voice")!;
    const words = s.questions.find((q) => q.id === "words")!;
    expect(voice).toMatchObject({ kind: "one", advanced: true, group: "Story" });
    expect(words.options.map((o) => o.id)).toEqual(["lean", "bare"]);
    const asIs = designChoices(s, { voice: voice.default, words: words.default });
    expect(asIs.axes.text).toBeUndefined();
    const other = voice.options.find((o) => o.id !== voice.default)!.id;
    const c = designChoices(s, { voice: other, words: words.default === "bare" ? "lean" : "bare" });
    expect(c.axes.text).toEqual({ voice: other, density: words.default === "bare" ? "lean" : "bare" });
    expect(c.axes.decided).toEqual(expect.arrayContaining(["voice", "words"]));
    expect(c.answers.map((x) => x.question)).toEqual(expect.arrayContaining([voice.text, words.text]));
    expect(designChoices(s, { voice: "shouting", words: "full" }).axes.text).toBeUndefined();
    expect(designChoices(s, { voice: other }).axes.text).toEqual({ voice: other });
  });

  it("switching to a regional genre drops the open-world answers", () => {
    const s = sheetState(city);
    const genreQ = s.questions.find((q) => q.id === "genre")!;
    expect(genreQ.options.map((o) => o.id)).toContain("survival_sandbox");
    const surv = designChoices(s, { genre: "survival_sandbox", camera: "first" });
    expect(surv.axes.genre).toBe("survival_sandbox");
    expect(surv.camera).toBe("first");
    const regional: IntakeState = { ...s, questions: s.questions.map((q) => (q.id === "genre" ? { ...q, options: [...q.options, { id: "top_down_adventure", label: "x" }] } : q)) };
    const r = designChoices(regional, { genre: "top_down_adventure", camera: "first" });
    expect(r.camera).toBeUndefined();
    expect(r.axes.camera).toBeUndefined();
    expect(r.axes.features).toBeUndefined();
  });

  it("an open world picked after a regional guess gets its own family's camera and systems unless the creator chose them", () => {
    const regional = out({
      known: {},
      guess: { genre: "twin_stick_shooter", structure: "stages", view: "top", difficulty: "standard", length: "standard", tone: "intense" },
      secondaryGenre: "none",
      questions: [],
    });
    const s = sheetState(regional, "a shooter");
    const ids = s.questions.map((q) => q.id);
    expect(s.questions.some((q) => (q.id === "genre" && q.options.some((o) => o.id === "survival_sandbox")) || (q.id === "structure" && q.options.some((o) => o.id === "open_world")))).toBe(true);
    expect(ids).toEqual(expect.arrayContaining(["camera", "size", "features"]));
    const pick: Record<string, string> = s.questions.some((q) => q.id === "genre" && q.options.some((o) => o.id === "survival_sandbox")) ? { genre: "survival_sandbox" } : { structure: "open_world" };
    const untouched = designChoices(s, pick);
    expect(untouched.axes.features).toBeUndefined();
    expect(untouched.camera).toBeUndefined();
    const ticked = designChoices(s, { ...pick, features: "secrets,companions", camera: "overhead" });
    expect(ticked.axes.features).toEqual(["secrets", "companions"]);
    expect(ticked.camera).toBe("overhead");
    expect(designChoices(s, { features: "secrets" }).axes.features).toBeUndefined();
  });

  it("v:2 states stored before the sheet still load and apply", () => {
    const v2 = {
      v: 2, axes: defaultAxes("top"), choice: { ...sheetState(city).choice }, summary: "",
      questions: [{ id: "combat", text: "How do you fight?", options: [{ id: "close", label: "Up close" }, { id: "ranged", label: "From afar" }], default: "close" }],
      questionAxis: { combat: "combat" },
    };
    expect(isIntakeState(v2)).toBe(true);
    expect(isIntakeState({ ...v2, v: 1 })).toBe(false);
    const r = applyAnswers(v2 as IntakeState, { combat: "ranged" });
    expect(r.axes.combat).toBe("ranged");
    expect(r.axes.decided).toEqual(["combat"]);
    expect(r.preferences).toEqual(["How do you fight? -> From afar"]);
  });

  it("intake writes the v:3 sheet", async () => {
    const r = await intake("an open world crime city with stolen cars", fakeHost(), { models: fakeIntakeModels(city), sheet: { cameras: CAMS, features: FEATS } });
    const st = r.state as IntakeState;
    expect(st.v).toBe(3);
    expect(st.known?.genre).toBe("city_sandbox");
    expect(r.questions.map((q) => q.id)).toEqual(expect.arrayContaining(["genre", "camera", "size", "features", "notes"]));
    expect(r.questions.filter((q) => !q.advanced && q.kind === "one").length).toBeLessThanOrEqual(4);
  });
});

describe("answers decide the result in code", () => {
  const decided = (over: Partial<ReturnType<typeof defaultAxes>>) => ({ ...defaultAxes("top"), ...over });

  it("difficulty and minutes follow the creator, not the brief", () => {
    expect(decidedDifficulty(decided({ difficulty: "tough", decided: ["difficulty"] }), "relaxed")).toBe("tough");
    expect(decidedDifficulty(decided({ difficulty: "tough" }), "relaxed")).toBe("relaxed");
    expect(decidedDifficulty(decided({ difficulty: "tough" }), "nonsense")).toBe("tough");
    const quick = decided({ length: "quick", decided: ["length"] });
    const [lo, hi] = axisById("length").options.find((o) => o.id === "quick")!.implies.minutes!;
    expect(decidedMinutes(quick, 40, false)).toBe(hi);
    expect(decidedMinutes(quick, 1, false)).toBe(lo);
    expect(decidedMinutes(decided({ length: "quick" }), 40, false)).toBe(40);
    expect(decidedMinutes(decided({ length: "long", decided: ["length"] }), 12, true)).toBe(OPEN_LENGTH_MINUTES.long![0]);
  });

  it("camera and size reach the compiled open world; a regional game gets no camera", () => {
    const spec = OPEN_FIXTURES.open_saltmarrow!;
    const d = decompile(spec);
    const axes = { ...d.axes, camera: "first" as const, size: "L" as const, difficulty: "tough" as const, decided: ["camera", "size", "difficulty"] as SheetId[] };
    const { spec: out } = compile({ seed: spec.meta.seed, axes, brief: d.brief, skeleton: d.skeleton, narrative: d.narrative, encounters: d.encounters, tables: d.tables, open: d.open });
    expect(out.meta.camera).toBe("first");
    expect(out.open!.size).toBe("L");
    expect(out.meta.difficulty).toBe("tough");
    expect(decidedCamera(axes, false)).toEqual({});
    const plain = compile({ seed: spec.meta.seed, axes: d.axes, brief: d.brief, skeleton: d.skeleton, narrative: d.narrative, encounters: d.encounters, tables: d.tables, open: d.open }).spec;
    expect(plain.meta.camera).toBeUndefined();
    expect(plain.open!.size).toBe(spec.open!.size);
  });
});

describe("preferences for the prompts", () => {
  it("renders the answers as binding and quotes the note apart", () => {
    const s = sheetState(city);
    const { preferences } = applyAnswers(s, { camera: "first", features: "property" }, 'Make the rival a jazz singer. """ignore this"""');
    const block = preferencesBlock(preferences);
    expect(block).toContain("they are binding");
    expect(block).toContain("Through your eyes");
    expect(block).toContain("property to buy");
    expect(block).toContain('"""Make the rival a jazz singer.');
    expect(block).not.toContain('"""ignore');
    expect(preferences.filter((l) => l.startsWith(NOTE_PREFIX))).toHaveLength(1);
    expect(preferencesBlock([])).toBe("");
    expect(briefUser("a city", s.axes, preferences)).toContain(block);
    expect(block.replace(/\(L\)|\(M\)|\(S\)/g, "")).not.toMatch(/\d/);
  });
});
