import { describe, expect, it } from "vitest";
import { FeelSpec, SIDE_FEEL_MODEL_IDS, SIDE_FEEL_MODELS, TOP_FEEL_MODEL_IDS, TOP_FEEL_MODELS, flatFeelView, resolveSideFeel, resolveTopFeel, type FlatFeelModel } from "@gen/spec";
import { chooseFeel } from "./feel";
import { FLAT_FEEL_PICK, SIDE_FEEL_WORDS, TOP_FEEL_WORDS, chooseFlatFeel, type FlatFeelSignals } from "./feel2d";
import { GENRES } from "./genre_ids";
import { recipeFor } from "./genres";
import { PROTECTED_NAMES } from "./names";
import { HANDLING_AUTO, designSheet } from "./onboarding";
import { OPEN_GENRES } from "./open";

const side: FlatFeelSignals = { view: "side", text: "", arms: "", abilities: [], speed: 3, jump: 3, melee: 1, ranged: 1, layouts: ["side_linear"], bosses: 1, seed: 1 };
const top: FlatFeelSignals = { ...side, view: "top", layouts: ["top_town", "top_dungeon"] };
const s = (over: Partial<FlatFeelSignals>): FlatFeelSignals => ({ ...side, ...over });
const t = (over: Partial<FlatFeelSignals>): FlatFeelSignals => ({ ...top, ...over });

const CASES: [string, FlatFeelSignals, FlatFeelModel][] = [
  ["a spike gauntlet", s({ text: "A clockwork tower of spike traps. Precise jumps through each trial.", abilities: ["wall_jump"], ranged: 2, melee: 0 }), "side_crisp"],
  ["a dream in the clouds", s({ text: "A moon spirit floats through cloud gardens on a balloon. Gentle and cozy.", abilities: ["double_jump", "glide"], jump: 4 }), "side_floaty"],
  ["an iron giant", s({ text: "A golem in heavy armour marches on the stone fortress.", speed: 2, abilities: ["ground_pound"] }), "side_heavy"],
  ["an ice race", s({ text: "Skate the frozen river. Slide down the glacier slope at speed.", speed: 5, abilities: ["dash", "sprint"] }), "side_slick"],
  ["a sword brawl", s({ text: "A ninja with a blade fights rival duelists. Combo, slash, strike in the arena.", melee: 2, ranged: 0, bosses: 3, layouts: ["side_arena"] }), "side_punchy"],
  ["a trap maze", t({ text: "A robot solves a maze of traps in the vault. Precise puzzle rooms.", ranged: 2, melee: 0, layouts: ["top_dungeon", "top_dungeon"] }), "top_crisp"],
  ["a ghost on a lake", t({ text: "A ghost drifts over the frozen lake. Mist and wisps float past the boats.", abilities: ["swim"] }), "top_glide"],
  ["a war bear", t({ text: "An armoured bear, a giant brute of the siege, breaks the iron fortress.", speed: 2 }), "top_heavy"],
  ["an alley fight", t({ text: "A thief with a dagger brawls with street gangs and bandits in the alleys.", melee: 2, ranged: 0, abilities: ["dash"], bosses: 2 }), "top_scrappy"],
  ["a courier", t({ text: "A courier delivers letters along the road. A long journey on the trail.", abilities: ["sprint"], layouts: ["top_overworld", "top_overworld", "top_town"], speed: 4 }), "top_runner"],
];

describe("choosing a handling model for a side-view or top-view game", () => {
  it.each(CASES)("%s", (_name, sig, want) => {
    for (let seed = 1; seed <= 12; seed++) expect(chooseFeel({ ...sig, seed }).model).toBe(want);
  });

  it("gives the same answer for the same game, through the same entry as open worlds", () => {
    for (const [, sig] of CASES) {
      expect(chooseFeel(sig)).toEqual(chooseFeel({ ...sig }));
      expect(chooseFeel(sig)).toEqual(chooseFlatFeel(sig));
    }
  });

  it("only ever picks a model of the game's own view, with tiers inside the proven range", () => {
    for (let i = 0; i < 200; i++) {
      for (const base of [side, top]) {
        const f = chooseFeel({ ...base, text: `armoured knight fox ${i} hammer feather ghost blade courier ice`, arms: i % 2 ? "war hammer" : "toy wand", seed: i * 13 });
        expect(FeelSpec.safeParse(f).success).toBe(true);
        expect(flatFeelView(f.model)).toBe(base.view);
        for (const axis of [f.camera, f.impact]) if (axis) expect(flatFeelView(axis)).toBe(base.view);
        for (const tier of [f.weight, f.kick]) if (tier !== undefined) expect(tier >= FLAT_FEEL_PICK.tierMin && tier <= FLAT_FEEL_PICK.tierMax).toBe(true);
        expect((base.view === "side" ? resolveSideFeel : resolveTopFeel)(f as never)).not.toBeNull();
      }
    }
  });

  it("spreads games with no telling words over several models", () => {
    for (const base of [side, top]) {
      const seen = new Map<string, number>();
      const N = 80;
      for (let i = 0; i < N; i++) {
        const m = chooseFeel({ ...base, text: `Game number ${i} of the harbour`, seed: 100 + i * 7 }).model;
        seen.set(m, (seen.get(m) ?? 0) + 1);
      }
      expect(seen.size, base.view).toBeGreaterThanOrEqual(4);
      expect(Math.max(...seen.values()), base.view).toBeLessThan(N * 0.45);
    }
  });

  it("takes the creator's answer when it fits the view and ignores one that does not", () => {
    expect(chooseFeel(s({ ask: "side_heavy", text: "skate the frozen glacier" })).model).toBe("side_heavy");
    expect(flatFeelView(chooseFeel(s({ ask: "top_glide" })).model)).toBe("side");
    expect(chooseFeel(t({ ask: "top_glide", text: "armoured giant" })).model).toBe("top_glide");
  });

  it("a slow character never gets the sliding or running model and a fast one never the heavy one, unless the words ask", () => {
    for (let i = 0; i < 120; i++) {
      expect(chooseFeel(s({ speed: 1, text: `plain ${i}`, seed: i })).model).not.toBe("side_slick");
      expect(chooseFeel(s({ speed: 5, text: `plain ${i}`, seed: i })).model).not.toBe("side_heavy");
      expect(chooseFeel(t({ speed: 1, text: `plain ${i}`, seed: i })).model).not.toBe("top_runner");
      expect(chooseFeel(t({ speed: 5, text: `plain ${i}`, seed: i })).model).not.toBe("top_heavy");
    }
  });

  it("names, descriptions and word lists hold no protected name", () => {
    const words = [...Object.values(SIDE_FEEL_WORDS), ...Object.values(TOP_FEEL_WORDS)].map((r) => r.source).join(" ");
    const shown = [...Object.values(SIDE_FEEL_MODELS), ...Object.values(TOP_FEEL_MODELS)].map((m) => `${m.name} ${m.desc}`).join(" ");
    const ids = [...SIDE_FEEL_MODEL_IDS, ...TOP_FEEL_MODEL_IDS].join(" ");
    for (const name of PROTECTED_NAMES) {
      const re = new RegExp(`\\b${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i");
      expect(re.test(shown), name).toBe(false);
      expect(re.test(ids.replace(/_/g, " ")), name).toBe(false);
      if (/\s/.test(name)) expect(words.toLowerCase().includes(name.toLowerCase()), name).toBe(false);
    }
  });

  it("is offered on the sheet of a genre with one view, with that view's models only", () => {
    const base = { combat: "melee", structure: "linear", progression: "abilities", narrative: "light", tone: "whimsical", length: "standard", difficulty: "standard" };
    for (const [genre, view, ids] of [["precision_platformer", "side", SIDE_FEEL_MODEL_IDS], ["top_down_adventure", "top", TOP_FEEL_MODEL_IDS]] as const) {
      const q = designSheet({ known: { genre }, choice: { ...base, genre, view } }).find((x) => x.id === "handling")!;
      expect(q, genre).toMatchObject({ kind: "one", group: "Play", advanced: true, default: HANDLING_AUTO });
      expect(q.options.map((o) => o.id)).toEqual([HANDLING_AUTO, ...ids]);
      expect(q.help).not.toMatch(/open world/);
      for (const o of q.options) expect(o.hint).toBeTruthy();
    }
    const either = GENRES.find((g) => recipeFor(g)?.view === "any" && !Object.hasOwn(OPEN_GENRES, g))!;
    expect(designSheet({ known: { genre: either }, choice: { ...base, genre: either, view: "side" } }).some((x) => x.id === "handling")).toBe(false);
  });
});
