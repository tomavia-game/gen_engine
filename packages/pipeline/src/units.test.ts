import { describe, expect, it } from "vitest";
import { FIXTURES } from "@gen/spec/fixtures";
import type { Asset, AssetManifest } from "@gen/spec";
import { entitySlots, worldSlotNeeds } from "./assets/slots";
import { fallbackWorldSlots } from "./adapters/worldgen";
import { imageSize, localSearch } from "./adapters/assets";
import { CostMeter, imageCost, textCost } from "./providers/cost";
import { parseRef, resolveRouting } from "./providers/router";
import { inventName, renameProtected, scrubText } from "./protected";
import { applyAnswers, axesFromChoice, choiceFromIntake, questionsFromIntake, type IntakeState } from "./authoring/axes";
import { pick, validate, S } from "./schema/builder";
import { IdTable } from "./compile/ids";
import { slug, clip } from "./util/text";
import { AssetJob, applyToSpec } from "./assets/resolve";

const side = FIXTURES.side_emberwake!;
const top = FIXTURES.top_lanternfox!;

describe("slot enumeration", () => {
  it("lists entity slots for every visible thing", () => {
    const keys = entitySlots(side).map((s) => s.key);
    expect(keys).toContain("player");
    expect(keys).toContain("portrait:player");
    for (const e of side.enemies) expect(keys).toContain(`enemy:${e.id}`);
    expect(keys).toContain("boss:rime_warden");
    expect(keys).toContain("npc:old_tamsin");
    expect(keys).toContain("portrait:old_tamsin");
    expect(keys).toContain("item:beacon_key");
    expect(keys).toContain("weapon:watch_blade");
    expect(keys).toContain("proj:ember_shot");
    expect(keys).toContain("proj:icicle_imp");
    expect(keys).toContain("object:beacon");
    expect(keys).toContain("objtype:door:mountain");
    expect(keys).toContain("objtype:chest:forest");
    expect(new Set(keys).size).toBe(keys.length);
  });

  it("drops side-only object looks from top-down games", () => {
    const keys = entitySlots(top).map((s) => s.key);
    expect(keys.some((k) => k.startsWith("objtype:ladder"))).toBe(false);
    expect(keys).toContain("objtype:door:swamp");
  });

  it("ranks generation priority hero > final boss > signature enemies", () => {
    const needs = entitySlots(side).filter((n) => n.genPriority > 0).sort((a, b) => b.genPriority - a.genPriority);
    expect(needs[0]!.key).toBe("player");
    expect(needs[1]!.key).toBe("boss:rime_warden");
    expect(needs.slice(2).every((n) => n.kind === "enemy")).toBe(true);
    expect(needs.length).toBe(5);
  });

  it("derives world slots per biome when worldgen is not available", () => {
    const keys = fallbackWorldSlots(side);
    expect(keys).toContain("terrain:forest:ground");
    expect(keys).toContain("cap:snow");
    expect(keys).toContain("backdrop:mountain:far");
    expect(keys).toContain("prop:forest:tall");
    expect(keys).toContain("landmark:keepers_hut");
    const topKeys = fallbackWorldSlots(top);
    expect(topKeys).toContain("terrain:dungeon:wall");
    expect(topKeys.some((k) => k.startsWith("cap:"))).toBe(false);
    const needs = worldSlotNeeds(side).needs;
    expect(needs.find((n) => n.key === "prop:forest:tall")).toMatchObject({ kind: "prop", biome: "forest", role: "tall", world: true });
  });
});

describe("asset resolution helpers", () => {
  const asset = (id: string, kind: Asset["kind"], tags: string[], biomes: string[] = [], roles: string[] = []): Asset => ({
    id, kind, name: id.replace(/_/g, " "), tags, desc: tags.join(" "), biomes, file: `${id}.webp`, w: 64, h: 64, frames: {}, tiles: 1, facing: "right",
    hue: 30, hueShare: 0.5, colors: [], roles, source: { model: "", sheet: "", batch: "" },
  });
  const manifest: AssetManifest = {
    version: 1, style: "", generatedAt: "",
    assets: [
      asset("fox_courier", "character", ["fox", "cloak", "courier"]),
      asset("armored_knight", "character", ["knight", "armor", "plume"]),
      asset("pine_tree", "prop", ["pine", "tree"], ["forest"], ["tall"]),
      asset("oak_tree", "prop", ["oak", "tree"], ["forest"], ["tall"]),
      asset("cactus", "prop", ["cactus"], ["desert"], ["tall"]),
    ],
  };
  it("searches by words, kind, biome and role", () => {
    expect(localSearch(manifest, { text: "young fox courier in a teal cloak", kinds: ["character"] }, 2)[0]!.asset.id).toBe("fox_courier");
    const trees = localSearch(manifest, { text: "forest tall", kinds: ["prop"], biome: "forest", role: "tall" }, 5).map((h) => h.asset.id);
    expect(trees.sort()).toEqual(["oak_tree", "pine_tree"]);
  });
  it("rematch rotates to the next alternate", () => {
    const r = { base: "", slots: { "prop:forest:tall": { asset: "pine_tree", alts: ["oak_tree"] } }, assets: {} };
    expect(AssetJob.rematch(r, "prop:forest:tall")).toBe(true);
    expect(r.slots["prop:forest:tall"]).toEqual({ asset: "oak_tree", alts: ["pine_tree"] });
    expect(AssetJob.rematch(r, "missing")).toBe(false);
  });
  it("writes resolved assets into look refs", () => {
    const s = applyToSpec(side, { base: "", slots: { player: { asset: "armored_knight", hue: 40 }, titlecard: { asset: "gen:titlecard", url: "u" } }, assets: {} });
    expect(s.player.look).toMatchObject({ asset: "armored_knight", hue: 40 });
    expect(s.look.titleCard).toBe("gen:titlecard");
  });
  it("reads PNG and WebP sizes", () => {
    const png = new Uint8Array(33);
    png.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52, 0, 0, 6, 0, 0, 0, 4, 0]);
    expect(imageSize(png)).toEqual({ w: 1536, h: 1024 });
  });
});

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

