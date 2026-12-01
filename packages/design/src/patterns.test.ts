import { describe, expect, it } from "vitest";
import { GENRES } from "./genre_ids";
import { findProtectedNames } from "./names";
import { PATTERN_CARDS, cardForPrompt, isOpenWorldCard, selectPatternCards } from "./patterns";
import { isVocabId, tablesWith } from "./vocab_check";

const SNAKE = /\b[a-z]+(?:_[a-z0-9]+)+\b/g;

describe("pattern cards", () => {
  it("has seventy to a hundred and five cards with unique ids", () => {
    expect(PATTERN_CARDS.length).toBeGreaterThanOrEqual(70);
    expect(PATTERN_CARDS.length).toBeLessThanOrEqual(105);
    const ids = PATTERN_CARDS.map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id).toMatch(/^[a-z][a-z0-9_]*$/);
  });

  it("is fully filled in", () => {
    for (const c of PATTERN_CARDS) {
      expect(c.title.length, c.id).toBeGreaterThan(5);
      expect(c.learnedFrom.length, c.id).toBeGreaterThan(0);
      expect(c.genres.length, c.id).toBeGreaterThan(0);
      expect(c.tags.length, c.id).toBeGreaterThan(0);
      expect(c.principle.length, c.id).toBeGreaterThan(120);
      expect(c.apply.length, c.id).toBeGreaterThan(200);
      expect(c.avoid.length, c.id).toBeGreaterThan(30);
      expect(c.ids.length, `${c.id} names no vocabulary`).toBeGreaterThan(2);
      for (const g of c.genres) expect(GENRES, c.id).toContain(g);
    }
  });

  it("every id exists in the vocabulary and suits the card's view", () => {
    const bad: string[] = [];
    for (const c of PATTERN_CARDS) {
      const view = c.view === "any" ? undefined : c.view;
      // Open-world cards may name open-world vocabulary that is not enabled yet (see open.ts).
      for (const id of c.ids) {
        if (!isVocabId(id, view, isOpenWorldCard(c))) bad.push(`${c.id}: ${id} (${tablesWith(id).join(",") || "unknown"}) for view ${c.view}`);
      }
    }
    expect(bad).toEqual([]);
  });

  it("no snake_case vocabulary id in apply is left out of ids", () => {
    for (const c of PATTERN_CARDS) {
      const plain = c.apply.replace(/`[^`]*`/g, " ");
      for (const m of plain.matchAll(SNAKE)) {
        expect(isVocabId(m[0]), `${c.id}: un-ticked vocab id ${m[0]}`).toBe(false);
      }
    }
  });

  it("teaches principles, never names: prompt-facing text has no protected names", () => {
    for (const c of PATTERN_CARDS) {
      const text = [c.title, c.principle, c.apply, c.avoid].join("\n");
      expect(findProtectedNames(text), c.id).toEqual([]);
      expect(findProtectedNames(cardForPrompt(c)), c.id).toEqual([]);
    }
  });

  it("covers every genre with several cards", () => {
    for (const g of GENRES) {
      const n = PATTERN_CARDS.filter((c) => c.genres.includes(g)).length;
      expect(n, g).toBeGreaterThanOrEqual(5);
    }
  });
});

describe("selectPatternCards", () => {
  it("never returns cards for the other view", () => {
    const side = selectPatternCards({ view: "side", genres: ["top_down_adventure"], tags: ["dungeon"] }, 20);
    expect(side.every((c) => c.view !== "top")).toBe(true);
    const top = selectPatternCards({ view: "top", genres: ["action_platformer"], tags: ["platforming"] }, 20);
    expect(top.every((c) => c.view !== "side")).toBe(true);
  });

  it("finds boss cards for a boss rush", () => {
    const got = selectPatternCards({ view: "top", genres: ["boss_rush"], tags: ["boss"] }, 6);
    expect(got).toHaveLength(6);
    expect(got.map((c) => c.id)).toContain("boss_rush_variety");
    expect(got.filter((c) => c.tags.includes("boss")).length).toBeGreaterThanOrEqual(3);
  });

  it("finds run structure for a roguelite", () => {
    const ids = selectPatternCards({ view: "top", genres: ["roguelite_chambers"], tags: ["roguelite", "draft"] }, 6).map((c) => c.id);
    expect(ids).toContain("chamber_run_rhythm");
    expect(ids).toContain("draft_for_synergy");
  });

  it("finds survivor pacing for a survivor arena", () => {
    const ids = selectPatternCards({ view: "top", genres: ["survivor_arena"], tags: ["survivor", "waves"] }, 5).map((c) => c.id);
    expect(ids).toContain("survivor_power_curve");
    expect(ids).toContain("wave_escalation_script");
  });

  it("finds movement and gating for a side metroidvania", () => {
    const got = selectPatternCards({ view: "side", genres: ["metroidvania_lite"], tags: ["gating", "backtracking"] }, 8);
    const ids = got.map((c) => c.id);
    expect(ids).toContain("see_the_gate_before_the_key");
    expect(got.some((c) => c.tags.includes("abilities") || c.tags.includes("movement"))).toBe(true);
  });

  it("finds errands and dialogue for a cosy story", () => {
    const ids = selectPatternCards({ view: "top", genres: ["cozy_exploration", "story_adventure"], tags: ["quests", "dialogue"] }, 8).map((c) => c.id);
    expect(ids).toContain("errand_with_a_story");
    expect(ids).toContain("voice_in_few_words");
  });

  it("spreads picks across primary tags and is deterministic", () => {
    const q = { view: "side" as const, genres: ["action_platformer"], tags: [] };
    const a = selectPatternCards(q, 10);
    expect(a.map((c) => c.id)).toEqual(selectPatternCards(q, 10).map((c) => c.id));
    const counts = new Map<string, number>();
    for (const c of a) counts.set(c.tags[0]!, (counts.get(c.tags[0]!) ?? 0) + 1);
    expect(Math.max(...counts.values())).toBeLessThanOrEqual(3);
  });

  it("keeps open-world cards out of other games and finds them for open worlds", () => {
    for (const g of ["top_down_adventure", "dungeon_crawler", "story_adventure", "survivor_arena"]) {
      const got = selectPatternCards({ view: "top", genres: [g], tags: ["open_world", "missions", "vehicles", "crafting"] }, 30);
      expect(got.filter(isOpenWorldCard).map((c) => c.id), g).toEqual([]);
    }
    const city = selectPatternCards({ view: "top", genres: ["city_sandbox"], tags: ["open_world", "wanted"] }, 6).map((c) => c.id);
    expect(city).toContain("first_mission_next_door");
    expect(city).toContain("heat_with_a_way_out");
    const survival = selectPatternCards({ view: "top", genres: ["survival_sandbox"], tags: ["open_world", "crafting"] }, 6).map((c) => c.id);
    expect(survival).toContain("tool_tier_is_the_key");
    expect(survival).toContain("home_is_the_anchor");
  });

  it("prompt text omits source games", () => {
    const c = PATTERN_CARDS[0]!;
    for (const g of c.learnedFrom) expect(cardForPrompt(c)).not.toContain(g);
  });
});
