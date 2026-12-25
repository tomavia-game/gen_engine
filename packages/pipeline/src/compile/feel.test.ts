import { describe, expect, it } from "vitest";
import { FEEL_MODEL_IDS, SIDE_FEEL_MODEL_IDS, TOP_FEEL_MODEL_IDS, feelFitsGame, flatFeelView, flatHandlingOf, handlingOf, type GameSpec } from "@gen/spec";
import { FIXTURES, OPEN_FIXTURES, REGIONAL_FIXTURES } from "@gen/spec/fixtures";
import { chooseFeel } from "@gen/design";
import { compile } from "./compile";
import { decompile } from "./decompile";
import { feelSignals, flatFeelSignals, settleFeel } from "./feel";
import { build } from "../stages/repair";
import { sectionsOf } from "../revise/run";
import { fakeHost } from "../testing/fake";
import { axesFromChoice, choiceFromIntake, designChoices, openOnlyWhenAsked, sheetFromIntake, type IntakeState } from "../authoring/axes";
import type { IntakeOut } from "../authoring/intake";

function sheetState(o: Partial<IntakeOut>, prompt: string): IntakeState {
  const read = openOnlyWhenAsked(prompt, o, choiceFromIntake(o));
  const { questions, questionAxis } = sheetFromIntake(o, read.known, read.choice, {});
  return { v: 3, axes: axesFromChoice(read.choice, o), choice: read.choice, known: read.known, summary: "", questions, questionAxis };
}

const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x));
const asNew = (spec: GameSpec, over: Record<string, unknown> = {}) => {
  const { feel: _stored, ...d } = decompile(spec);
  return compile({ seed: spec.meta.seed, ...d, ...over }).spec;
};
const asStored = (spec: GameSpec) => compile({ seed: spec.meta.seed, ...decompile(spec) }).spec;

describe("the handling model of a compiled game", () => {
  it("the fixtures, stored games, have none", () => {
    for (const [name, s] of Object.entries(FIXTURES)) expect(s.feel, name).toBeUndefined();
  });

  it("a new open world gets one, chosen from its own content, the same every time", () => {
    for (const [name, s] of Object.entries(OPEN_FIXTURES)) {
      const a = asNew(s), b = asNew(s);
      expect(a.feel, name).toBeDefined();
      expect(a.feel).toEqual(b.feel);
      expect(a.feel).toEqual(chooseFeel(feelSignals(a)));
      expect(handlingOf(a)).not.toBeNull();
    }
  });

  it("the two reference worlds, a city and a survival game, do not get the same model", () => {
    const city = asNew(OPEN_FIXTURES.open_saltmarrow!).feel!, vale = asNew(OPEN_FIXTURES.open_sundered_vale!).feel!;
    expect(city.model).not.toBe(vale.model);
  });

  it("a new side-view or top-view game gets one of its own view, chosen from its own content, the same every time", () => {
    for (const [name, s] of Object.entries(REGIONAL_FIXTURES)) {
      const a = asNew(s), b = asNew(s);
      expect(a.feel, name).toBeDefined();
      expect(a.feel).toEqual(b.feel);
      expect(a.feel).toEqual(chooseFeel(flatFeelSignals(a)));
      expect(flatFeelView(a.feel!.model), name).toBe(s.meta.view);
      expect(feelFitsGame(a), name).toBe(true);
      expect(flatHandlingOf(a), name).not.toBeNull();
      expect(handlingOf(a), name).toBeNull();
    }
  });

  it("a stored side-view or top-view game keeps none through a recompile and an edit, and one that holds a model keeps it", () => {
    for (const [name, s] of Object.entries(REGIONAL_FIXTURES)) {
      expect(asStored(s).feel, name).toBeUndefined();
      expect(sectionsOf(s).feel).toBeNull();
      const run = { seed: s.meta.seed, axes: decompile(s).axes };
      expect(build(run, sectionsOf(s)).spec.feel, name).toBeUndefined();
      const model = s.meta.view === "side" ? ("side_heavy" as const) : ("top_glide" as const);
      const held = { ...clone(s), feel: { model, weight: 4 } };
      expect(asStored(held).feel, name).toEqual(held.feel);
      expect(build(run, sectionsOf(held)).spec.feel, name).toEqual(held.feel);
    }
  });

  it("reads the abilities a side-view game hands out later, and never offers a model of another view", () => {
    const side = REGIONAL_FIXTURES.side_emberwake!;
    expect(flatFeelSignals(side).abilities).toEqual(expect.arrayContaining(["wall_jump", "dash"]));
    expect(flatFeelSignals(side, "top_glide").ask).toBeUndefined();
    expect(flatFeelSignals(side, "arcade").ask).toBeUndefined();
    for (const m of SIDE_FEEL_MODEL_IDS) expect(flatFeelSignals(side, m).ask).toBe(m);
    for (const m of TOP_FEEL_MODEL_IDS) expect(flatFeelSignals(REGIONAL_FIXTURES.top_lanternfox!, m).ask).toBe(m);
  });

  it("a stored game keeps what it has through a recompile: none stays none, a model stays", () => {
    for (const [name, s] of Object.entries(OPEN_FIXTURES)) {
      expect(asStored(s).feel, name).toBeUndefined();
      const held = { ...clone(s), feel: { model: "gunslinger" as const, camera: "heavy" as const, kick: 4 } };
      expect(asStored(held).feel, name).toEqual(held.feel);
      expect(sectionsOf(s).feel).toBeNull();
      expect(sectionsOf(held).feel).toEqual(held.feel);
      const run = { seed: s.meta.seed, axes: decompile(s).axes };
      expect(build(run, sectionsOf(s)).spec.feel, name).toBeUndefined();
      expect(build(run, sectionsOf(held)).spec.feel, name).toEqual(held.feel);
    }
  });

  it("takes the creator's choice from the design sheet", () => {
    const s = OPEN_FIXTURES.open_saltmarrow!;
    for (const m of FEEL_MODEL_IDS) {
      const d = decompile(s);
      expect(asNew(s, { axes: { ...d.axes, handling: m } }).feel!.model).toBe(m);
    }
  });

  it("can be switched off for a job", () => {
    const s = OPEN_FIXTURES.open_saltmarrow!;
    const { feel: _f, ...sections } = sectionsOf(s);
    const run = { seed: s.meta.seed, axes: decompile(s).axes };
    expect(build({ ...run, host: fakeHost({ env: { PIPELINE_FEEL: "0" } }).host }, sections).spec.feel).toBeUndefined();
    expect(build({ ...run, host: fakeHost({ env: {} }).host }, sections).spec.feel).toBeDefined();
    for (const r of Object.values(REGIONAL_FIXTURES)) {
      const { feel: _r, ...flat } = sectionsOf(r);
      const job = { seed: r.meta.seed, axes: decompile(r).axes };
      expect(build({ ...job, host: fakeHost({ env: { PIPELINE_FEEL: "0" } }).host }, flat).spec.feel).toBeUndefined();
      expect(build({ ...job, host: fakeHost({ env: {} }).host }, flat).spec.feel).toBeDefined();
    }
  });

  it("leaves everything else in the spec as it was", () => {
    for (const [name, s] of Object.entries(FIXTURES)) {
      const { feel: _a, ...withModel } = asNew(s);
      const { feel: _b, ...without } = asStored(s);
      expect(JSON.stringify(withModel) === JSON.stringify({ ...without, meta: withModel.meta }), name).toBe(true);
    }
  });

  it("settles no model that does not fit the game's view", () => {
    const side = clone(REGIONAL_FIXTURES.side_emberwake!);
    settleFeel(side, { model: "arcade" });
    expect(side.feel).toBeUndefined();
    settleFeel(side, { model: "top_glide" });
    expect(side.feel).toBeUndefined();
    settleFeel(side, { model: "side_slick" });
    expect(side.feel).toEqual({ model: "side_slick" });
    settleFeel(side, null);
    expect(side.feel).toBeUndefined();
  });

  it("reads the sheet's answer: a model is kept, choosing for the creator leaves it to compile, a model of another view is dropped", () => {
    const city = sheetState({
      known: { genre: "city_sandbox", structure: "open_world", view: "top" },
      guess: { genre: "city_sandbox", structure: "open_world", view: "top", difficulty: "standard", length: "standard", tone: "intense" },
      secondaryGenre: "none", questions: [],
    } as unknown as Partial<IntakeOut>, "a city crime sandbox");
    expect(city.questions.some((q) => q.id === "handling")).toBe(true);
    expect(designChoices(city, { handling: "gunslinger" }).axes.handling).toBe("gunslinger");
    expect(designChoices(city, { handling: "gunslinger" }).axes.decided).toContain("handling");
    expect(designChoices(city, {}).axes.handling).toBeUndefined();
    expect(designChoices(city, { handling: "auto" }).axes.handling).toBeUndefined();
    expect(designChoices(city, { handling: "not_a_model" }).axes.handling).toBeUndefined();
    const side = sheetState({
      known: { genre: "precision_platformer", view: "side" }, guess: { genre: "precision_platformer", view: "side" }, secondaryGenre: "none", questions: [],
    } as unknown as Partial<IntakeOut>, "a hard platformer");
    expect(designChoices(side, { handling: "gunslinger" }).axes.handling).toBeUndefined();
    expect(designChoices(side, { handling: "top_glide" }).axes.handling).toBeUndefined();
    expect(designChoices(side, { handling: "auto" }).axes.handling).toBeUndefined();
    expect(designChoices(side, { handling: "side_floaty" }).axes.handling).toBe("side_floaty");
    expect(designChoices(side, { handling: "side_floaty" }).axes.decided).toContain("handling");
  });
});
