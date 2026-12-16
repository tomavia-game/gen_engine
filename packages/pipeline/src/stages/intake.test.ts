import { describe, expect, it } from "vitest";
import { FIXTURES } from "@gen/spec/fixtures";
import { isOpenGenre } from "@gen/design";
import { FROM_WORDS_NOTICE, intake } from "./intake";
import { SAVANT_INTAKE_MS, SLIM_INTAKE_SYSTEM, slimIntake, slimIntakeSchema } from "./intake-savant";
import { intakeSchema } from "../authoring/intake";
import { INTAKE_SYSTEM } from "../prompts/stages";
import { CostMeter } from "../providers/cost";
import { FakeModels, VirtualClock, fakeHost } from "../testing/fake";

const OASIS = "A survival game in a desert. My caravan is gone and I have found a small oasis. Gather palm wood, clay and stone, craft tools, dig a well and plant date palms and melons, tame a camel to carry more, build mud-brick walls against sandstorms and night jackals, and finally cross the dunes to light the old signal tower.";
const BOSSES = "Just boss fights, one after another. I am a tiny line cook with a ladle and a pot lid shield fighting giant kitchen monsters: the Dough Golem, the Kettle Hydra and at last the Grand Soufflé.";

/** Intake whose model gives no answer (a timeout): the plain-words reading decides. */
async function noAnswer(prompt: string, env: Record<string, string> = {}) {
  const clock = new VirtualClock();
  const meter = new CostMeter();
  const models = new FakeModels(FIXTURES.side_emberwake!, clock, meter, { answers: { intake: () => { throw new Error("timed out"); } } });
  const r = await intake(prompt, fakeHost({ env }).host, { models, meter, clock });
  const genre = r.questions.find((q) => q.id === "genre")!;
  return { r, genre, ids: genre.options.map((o) => o.id) };
}

describe("intake with no answer from the model (#233)", () => {
  it("reads a described survival open world as one, says the choices come from plain words, and still offers regional kinds", async () => {
    const { r, genre, ids } = await noAnswer(OASIS);
    expect(r.ok).toBe(true);
    expect(r.notice).toBe(FROM_WORDS_NOTICE);
    expect(genre.default).toBe("survival_sandbox");
    expect(ids).toEqual(expect.arrayContaining(["survival_sandbox", "city_sandbox", "open_adventure"]));
    expect(ids.some((g) => !isOpenGenre(g))).toBe(true);
    // The kind of game is not hidden under "More options" on a sheet that is a guess.
    expect(genre.advanced).toBeFalsy();
  });

  it("offers the open-world kinds beside a regional guess", async () => {
    const { r, genre, ids } = await noAnswer(BOSSES);
    expect(r.notice).toBe(FROM_WORDS_NOTICE);
    expect(isOpenGenre(genre.default!)).toBe(false);
    expect(ids).toEqual(expect.arrayContaining(["survival_sandbox", "city_sandbox", "open_adventure"]));
  });

  it("does not offer open worlds beside a regional guess when they are switched off", async () => {
    const { ids } = await noAnswer(BOSSES, { PIPELINE_OPEN_WORLD: "0" });
    expect(ids.some(isOpenGenre)).toBe(false);
  });
});

describe("the short-form intake for SubQ Savant", () => {
  it("is used only when intake's model is on SubQ", () => {
    expect(slimIntake({ MODEL_PRESET: "savant", SUBQ_API_KEY: "k", OPENAI_API_KEY: "k" })).toBe(true);
    expect(slimIntake({ OPENAI_API_KEY: "k" })).toBe(false);
    expect(slimIntake({ ANTHROPIC_API_KEY: "k", OPENAI_API_KEY: "k" })).toBe(false);
  });

  it("asks for a subset of the full answer under the same names, and fits the request", () => {
    const full = intakeSchema().json as { properties: Record<string, unknown> };
    const slim = slimIntakeSchema().json as { properties: Record<string, { properties?: Record<string, unknown> }> };
    for (const k of Object.keys(slim.properties)) expect(full.properties, k).toHaveProperty(k);
    expect(Object.keys(slim.properties)).not.toContain("questions");
    expect(JSON.stringify(slim.properties.guess)).toBe(JSON.stringify((full.properties as typeof slim.properties).guess));
    expect(SLIM_INTAKE_SYSTEM.startsWith(INTAKE_SYSTEM)).toBe(true);
    expect(SAVANT_INTAKE_MS).toBeLessThanOrEqual(26_000);
  });
});
