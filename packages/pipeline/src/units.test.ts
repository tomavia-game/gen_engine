import { describe, expect, it } from "vitest";
import { FIXTURES } from "@gen/spec/fixtures";
import { CostMeter, imageCost, textCost } from "./providers/cost";
import { parseRef, resolveRouting } from "./providers/router";
import { findProtectedNames } from "@gen/design";
import { inventName, renameProtected, scrubText } from "./protected";
import { applyAnswers, axesFromChoice, choiceFromIntake, questionsFromIntake, type IntakeState } from "./authoring/axes";
import { pick, validate, S } from "./schema/builder";
import { IdTable } from "./compile/ids";
import { slug, clip } from "./util/text";

const side = FIXTURES.side_emberwake!;
const top = FIXTURES.top_lanternfox!;

describe("cost", () => {
  it("prices text calls per model, with cache discounts for Claude", () => {
    const u = { tokensIn: 1_000_000, tokensOut: 1_000_000, cachedIn: 0, cacheWrite: 0, images: 0 };
    expect(textCost("anthropic:claude-opus-5-5", u)).toBeCloseTo(24);
    expect(textCost("anthropic:claude-haiku-5-5", u)).toBeCloseTo(0.6);
    expect(textCost("openai:gpt-6.2-sol", u)).toBeCloseTo(12);
    expect(textCost("openai:gpt-6.2-astra", u)).toBeCloseTo(48);
    const cached = { ...u, tokensOut: 0, cachedIn: 900_000, cacheWrite: 0 };
    expect(textCost("anthropic:claude-sonnet-5-5", cached)).toBeCloseTo(0.1 * 2 + 0.9 * 0.1);
    // Unknown models are priced at their tier's dearest known rate.
    expect(textCost("openai:mystery", u, "small")).toBeCloseTo(0.6);
  });
  it("prices images by tokens, falling back to the measured per-image cost", () => {
    expect(imageCost("gpt-image-2.6-sunburst", { tokensIn: 200, tokensOut: 1450, imageTokensOut: 1450, cachedIn: 0, cacheWrite: 0, images: 1 })).toBeCloseTo(0.0445, 3);
    expect(imageCost("gpt-image-2.6-sunburst", { tokensIn: 0, tokensOut: 0, cachedIn: 0, cacheWrite: 0, images: 2 })).toBeCloseTo(0.09);
  });
  it("aggregates calls into JobCost with notes", () => {
    const m = new CostMeter();
    m.record({ label: "brief", model: "openai:gpt-6.2-astra", kind: "text", usage: { tokensIn: 10_000, tokensOut: 2_000, cachedIn: 0, cacheWrite: 0, images: 0 }, ms: 1, ok: true });
    m.record({ label: "titlecard", model: "gpt-image-2.6-sunburst", kind: "image", usage: { tokensIn: 100, tokensOut: 1450, imageTokensOut: 1450, cachedIn: 0, cacheWrite: 0, images: 1 }, ms: 1, ok: true });
    m.note("fallback");
    const c = m.total();
    expect(c.tokensIn).toBe(10_000);
    expect(c.tokensOut).toBe(2_000);
    expect(c.images).toBe(1);
    expect(c.usd).toBeCloseTo(0.08 + 0.08 + 0.0005 + 0.0435, 3);
    expect(c.notes).toEqual(["fallback"]);
  });
});

describe("model routing", () => {
  it("defaults to Claude tiers when a key is present", () => {
    const r = resolveRouting({ ANTHROPIC_API_KEY: "k" });
    expect(r.roles.top).toEqual({ provider: "anthropic", model: "claude-opus-5-5" });
    expect(r.roles.mid.model).toBe("claude-sonnet-5-5");
    expect(r.roles.small.model).toBe("claude-haiku-5-5");
    expect(r.notes).toEqual([]);
  });
  it("falls back to OpenAI stand-ins without a Claude key and says so", () => {
    const r = resolveRouting({});
    expect(r.roles.top).toEqual({ provider: "openai", model: "gpt-6.2-astra" });
    expect(r.roles.small.model).toBe("gpt-6-luna");
    expect(r.notes.length).toBe(3);
  });
  it("honours overrides", () => {
    const r = resolveRouting({ MODEL_MID: "openai:gpt-6-luna" });
    expect(r.roles.mid).toEqual({ provider: "openai", model: "gpt-6-luna" });
    expect(parseRef("claude-opus-5-5")).toEqual({ provider: "anthropic", model: "claude-opus-5-5" });
  });
  it("reads SubQ refs", () => {
    expect(parseRef("subq:subq-savant-1.4")).toEqual({ provider: "subq", model: "subq-savant-1.4" });
    expect(parseRef("subq-savant-latest")).toEqual({ provider: "subq", model: "subq-savant-latest" });
  });
  it("the savant preset puts every text role on Savant, over MODEL_* overrides, and says so", () => {
    const r = resolveRouting({ ANTHROPIC_API_KEY: "k", MODEL_TOP: "openai:gpt-6.2-astra", MODEL_PRESET: "savant" });
    for (const role of ["small", "mid", "top"] as const) expect(r.roles[role]).toEqual({ provider: "subq", model: "subq-savant-1.4" });
    expect(r.notes).toHaveLength(1);
    expect(r.notes[0]).toContain("savant");
  });
  it("screenshot checks never go to SubQ, which takes no inline images", () => {
    const preset = resolveRouting({ ANTHROPIC_API_KEY: "k", MODEL_PRESET: "savant" });
    expect(preset.vision.small).toEqual({ provider: "anthropic", model: "claude-haiku-5-5" });
    const explicit = resolveRouting({ MODEL_SMALL: "subq:subq-savant-1.4" });
    expect(explicit.roles.small.provider).toBe("subq");
    expect(explicit.vision.small).toEqual({ provider: "openai", model: "gpt-6-luna" });
  });
  it("an unknown preset changes nothing", () => {
    expect(resolveRouting({ ANTHROPIC_API_KEY: "k", MODEL_PRESET: "nope" }).roles.top.provider).toBe("anthropic");
  });
});

describe("protected names", () => {
  it("scrubs names case-insensitively across separators", () => {
    const out = scrubText("A plumber like mario-ish? No: like MARIO and Donkey  Kong.");
    expect(out).not.toMatch(/mario|donkey/i);
    expect(out).toContain(inventName("Mario"));
    expect(scrubText("marionette")).toBe("marionette");
  });
  it("renames every player-facing hit consistently and leaves ids alone", () => {
    const spec = JSON.parse(JSON.stringify(side));
    spec.meta.title = "Mario's Beacon";
    spec.npcs[0].name = "Mario";
    spec.npcs[0].bible.voice = "Talks like Mario.";
    spec.text.intro[0] = "Mario climbs.";
    spec.npcs[0].id = "old_tamsin";
    const { spec: out, renamed } = renameProtected(spec);
    const to = inventName("Mario");
    expect(to).not.toMatch(/mario/i);
    expect(out.meta.title).toBe(`${to}'s Beacon`);
    expect(out.npcs[0]!.name).toBe(to);
    expect(out.npcs[0]!.bible.voice).toBe(`Talks like ${to}.`);
    expect(out.text.intro[0]).toBe(`${to} climbs.`);
    expect(out.npcs[0]!.id).toBe("old_tamsin");
    expect(renamed.length).toBe(4);
  });
  it("renames an ordinary-phrase title wherever it stands, with its plain stand-in (#107)", () => {
    const spec = JSON.parse(JSON.stringify(side));
    spec.bosses[0].name = "Harvest Moon Stag";
    spec.text.intro[0] = "The Harvest Moon Stag waits in the barley, under the harvest moon.";
    spec.meta.title = "Far Cry Primal";
    spec.npcs[0].name = "Story of Seasons Pioneers";
    spec.text.intro[1] = "Sail the Sea of Stars Odyssey.";
    const { spec: out } = renameProtected(spec);
    expect(out.bosses[0]!.name).toBe("Autumn Moon Stag");
    expect(out.text.intro[0]).toBe("The Autumn Moon Stag waits in the barley, under the harvest moon.");
    expect(out.meta.title).toBe("Long Shout Primal");
    expect(out.npcs[0]!.name).toBe("Tale of Seasons Pioneers");
    expect(out.text.intro[1]).toBe("Sail the Sea of Lights Odyssey.");
    // A distinctive name still gets invented syllables; the verify finder agrees nothing protected is left.
    expect(scrubText("Mario Moon")).toBe(`${inventName("Mario")} Moon`);
    const left = [out.meta.title, out.bosses[0]!.name, out.text.intro[0], out.text.intro[1], out.npcs[0]!.name].flatMap((t) => findProtectedNames(t));
    expect(left).toEqual([]);
  });

  it("two listed names that overlap or touch leave no word of either (found order used to keep a fragment)", () => {
    // "Alder Brock" and "Brock Shell" both listed; the text runs them together.
    const find = () => ["Alder Brock", "Brock Shell"];
    for (const order of [find, () => find().reverse()]) {
      const out = scrubText("a green Alder Brock shell on a stick, and an alder brock", order);
      expect(out.toLowerCase()).not.toMatch(/alder|brock|shell/);
      expect(out).toMatch(/^a green .+ on a stick, and an? .+$/);
    }
    // A longer listed name that contains a shorter one is replaced whole.
    expect(scrubText("the Master Sword of Dawn glows", () => ["Master Sword", "Master Sword of Dawn"])).not.toMatch(/Master|Sword|Dawn/);
  });
  it("invents stable, pronounceable names", () => {
    expect(inventName("Donkey Kong")).toBe(inventName("Donkey Kong"));
    expect(inventName("Donkey Kong").split(" ")).toHaveLength(2);
    expect(inventName("Zelda")).toMatch(/^[A-Z][a-z]+$/);
  });
});

describe("intake axes and answers", () => {
  const out = {
    known: { view: "top", genre: "", combat: "", structure: "", progression: "", narrative: "", tone: "", length: "", difficulty: "" },
    guess: { view: "top", genre: "cozy_exploration", combat: "none", structure: "town_and_dungeons", progression: "story", narrative: "rich", tone: "cozy", length: "standard", difficulty: "relaxed" },
    toneWords: "warm and sleepy", tags: ["cozy"], secondaryGenre: "none", references: [],
    questions: [
      { axis: "genre", text: "What kind of night is it for the cat?", options: [
        { option: "cozy_exploration", label: "A sleepy wander", hint: "No danger" },
        { option: "story_adventure", label: "A small mystery", hint: "Characters and a choice" },
        { option: "not_a_genre", label: "Bogus", hint: "" },
      ] },
    ],
  } as never;
  it("uses design's axes, keeps tailored wording and fills gaps from design", () => {
    const { known, choice } = choiceFromIntake(out);
    expect(known).toEqual({ view: "top" });
    expect(choice.genre).toBe("cozy_exploration");
    const { questions, questionAxis } = questionsFromIntake(out, known, choice);
    expect(questions.length).toBeGreaterThanOrEqual(2);
    expect(questions.length).toBeLessThanOrEqual(3);
    const g = questions.find((q) => questionAxis[q.id] === "genre")!;
    expect(g.text).toBe("What kind of night is it for the cat?");
    expect(g.options.map((o) => o.id)).toEqual(["cozy_exploration", "story_adventure"]);
    expect(g.default).toBe("cozy_exploration");
    expect(questions.some((q) => questionAxis[q.id] === "view")).toBe(false);
  });
  it("applies answers and their design implications", () => {
    const { known, choice } = choiceFromIntake(out);
    const axes = axesFromChoice(choice, out);
    const { questions, questionAxis } = questionsFromIntake(out, known, choice);
    const state: IntakeState = { v: 2, axes, choice, summary: "", questions, questionAxis };
    const kept = applyAnswers(state, {});
    expect(kept.axes.genre).toBe("cozy_exploration");
    expect(kept.axes.tone).toBe("warm and sleepy");
    const combatQ = questions.find((q) => questionAxis[q.id] === "combat");
    if (combatQ) {
      const r = applyAnswers(state, { [combatQ.id]: "ranged" });
      expect(r.axes.combat).toBe("ranged");
      expect(r.axes.implies.weapons).toContain("ranged_shot");
    }
    const r2 = applyAnswers(state, { genre: "story_adventure" });
    expect(r2.axes.genre).toBe("story_adventure");
    expect(r2.preferences.join(" ")).toContain("A small mystery");
  });
});

describe("schema builder and helpers", () => {
  const sch = S.obj({ a: S.str(), b: S.arr(S.obj({ k: S.en(["x", "y"]), n: S.int() })), c: S.bool() });
  it("builds strict schemas", () => {
    expect(sch.json.required).toEqual(["a", "b", "c"]);
    expect(sch.json.additionalProperties).toBe(false);
    expect(sch.json.properties!.b!.items!.additionalProperties).toBe(false);
    expect(JSON.stringify(sch.json)).not.toMatch(/minimum|maxLength|anyOf|oneOf/);
    expect(pick(sch.json, ["c", "zz"]).required).toEqual(["c"]);
  });
  it("validates shapes for the instructed-JSON fallback", () => {
    expect(validate({ a: "s", b: [{ k: "x", n: 1 }], c: true }, sch.json)).toEqual([]);
    expect(validate({ a: 1, b: [{ k: "z" }] }, sch.json)).toEqual(["$.a: expected string", '$.b[0].k: "z" is not one of x, y', "$.b[0].n: missing", "$.c: missing"]);
  });
  it("slugs, clips and resolves ids", () => {
    expect(slug("Sir Pim's Blade!")).toBe("sir_pims_blade");
    expect(slug("123 go")).toBe("x_123_go");
    expect(slug("x".repeat(80)).length).toBe(48);
    expect(clip("one two three four", 12)).toBe("one two");
    const t = new IdTable("enemy");
    t.add("frost_mite", "Frost Mite");
    t.add("Rime Boar", "Rime Boar");
    expect(t.resolve("Frost Mite")).toBe("frost_mite");
    expect(t.resolve("rime_boar")).toBe("rime_boar");
    expect(t.resolve("the frost mites")).toBe("frost_mite");
    expect(t.resolve("lava golem")).toBe("");
  });
});


describe("engaging defaults", () => {
  it("turns guessed peace into play unless the prompt asks for peace", async () => {
    const { engagingDefaults } = await import("./authoring/axes");
    const choice = { view: "top", genre: "cozy_exploration", combat: "none", structure: "stages", progression: "story", narrative: "some", tone: "cozy", length: "standard", difficulty: "relaxed" } as const;
    const marsh = engagingDefaults({ ...choice }, {}, "a fox courier delivers the last letters through a haunted marsh at night");
    expect(marsh.combat).toBe("close");
    expect(marsh.genre).toBe("story_adventure");
    expect(engagingDefaults({ ...choice }, {}, "a cozy game about tending a garden").combat).toBe("none");
    expect(engagingDefaults({ ...choice }, { combat: "none" }, "a fox courier").combat).toBe("none");
  });
});
