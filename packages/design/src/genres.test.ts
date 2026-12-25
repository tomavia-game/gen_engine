import { describe, expect, it } from "vitest";
import { GENRES, GENRE_RECIPES, recipeFor, recipeForPrompt, recipesForView } from "./genres";
import { findProtectedNames } from "./names";
import { PATTERN_TAGS, patternCardById } from "./patterns";
import { inTable } from "./vocab_check";
import { isOpenGenre, openFamilyFor } from "./open";

const viewsOf = (v: "side" | "top" | "any") => (v === "any" ? (["side", "top"] as const) : ([v] as const));
const okFor = (table: Parameters<typeof inTable>[0], id: string, v: "side" | "top" | "any", open = false) =>
  viewsOf(v).some((view) => inTable(table, id, view, open));

describe("genre recipes", () => {
  it("one recipe per genre, in order, between twelve and seventeen", () => {
    expect(GENRE_RECIPES.map((r) => r.id)).toEqual([...GENRES]);
    expect(GENRES.length).toBeGreaterThanOrEqual(12);
    expect(GENRES.length).toBeLessThanOrEqual(17);
    for (const g of GENRES) expect(recipeFor(g)?.id).toBe(g);
    expect(recipeFor("not_a_genre")).toBeUndefined();
  });

  it("every vocabulary id exists and suits the recipe's view", () => {
    const bad: string[] = [];
    const check = (r: (typeof GENRE_RECIPES)[number], table: Parameters<typeof inTable>[0], ids: readonly string[]) => {
      for (const id of ids) if (!okFor(table, id, r.view, !!r.open)) bad.push(`${r.id}: ${table} ${id}`);
    };
    for (const r of GENRE_RECIPES) {
      check(r, "abilities", [...r.player.start, ...r.player.earned]);
      check(r, "weaponKinds", r.player.weapons);
      check(r, "aimModes", [r.player.aim]);
      check(r, "enemyArchetypes", r.enemyMixes.flatMap((m) => m.archetypes));
      check(r, "bossMovement", r.boss.movement);
      check(r, "bossPatterns", r.boss.phases.flat());
      check(r, "upgradeStats", r.progression.upgrades);
      check(r, "objectives", r.quests.objectives);
      check(r, "musicMoods", Object.values(r.music));
      check(r, "lighting", r.lighting);
      check(r, "weather", r.weather);
      check(r, "layouts", r.regions.plan.map((p) => p.layout));
      if (r.open) {
        check(r, "districtStyles", r.open.styles);
        check(r, "poiKinds", r.open.pois);
        check(r, "vehicleKinds", r.open.vehicles);
        check(r, "factionKinds", r.open.factions);
        check(r, "blockKinds", r.open.blocks);
        check(r, "toolKinds", r.open.tools);
      }
    }
    expect(bad).toEqual([]);
  });

  it("open-world recipes are exactly the open genres, plan districts and five or six story missions and a finale", () => {
    for (const r of GENRE_RECIPES) {
      expect(!!r.open, r.id).toBe(isOpenGenre(r.id));
      if (!r.open) continue;
      expect(r.open.family).toBe(openFamilyFor(r.id));
      expect(r.view).toBe("top");
      const districts = r.regions.plan.filter((p) => p.layout === "top_open").length;
      expect(districts, r.id).toBeGreaterThanOrEqual(4);
      expect(districts, r.id).toBeLessThanOrEqual(6);
      const story = r.open.missions.filter((m) => m.kind === "story").length;
      expect(story, r.id).toBeGreaterThanOrEqual(4);
      expect(story, r.id).toBeLessThanOrEqual(6);
      expect(r.open.missions.at(-1)!.kind, r.id).toBe("finale");
      expect(recipeForPrompt(r, "top"), r.id).toContain("Kinds of jobs that work here, in no order");
    }
  });

  it("region plans fit the spec's limits and each beat suits its layout's view", () => {
    for (const r of GENRE_RECIPES) {
      expect(r.regions.count[0]).toBeLessThanOrEqual(r.regions.count[1]);
      expect(r.regions.count[1]).toBeLessThanOrEqual(8);
      for (const view of viewsOf(r.view)) {
        const plans = r.regions.plan.filter((p) => inTable("layouts", p.layout, view, !!r.open));
        expect(plans.length, `${r.id} has a ${view} plan`).toBeGreaterThan(0);
        expect(plans.length).toBeLessThanOrEqual(8);
        for (const p of plans) {
          expect(p.beats.length, `${r.id} ${p.role}`).toBeGreaterThan(0);
          expect(p.beats.length).toBeLessThanOrEqual(16);
          expect(p.difficulty).toBeGreaterThanOrEqual(1);
          expect(p.difficulty).toBeLessThanOrEqual(10);
          for (const b of p.beats) expect(inTable("beats", b, view), `${r.id} ${p.role}: beat ${b} in ${view}`).toBe(true);
        }
      }
    }
  });

  it("boss plans fit the spec's limits", () => {
    for (const r of GENRE_RECIPES) {
      expect(r.boss.phases.length).toBeGreaterThan(0);
      expect(r.boss.phases.length).toBeLessThanOrEqual(4);
      for (const ph of r.boss.phases) expect(ph.length).toBeLessThanOrEqual(6);
    }
  });

  it("hands a prompt ingredients: no region plan, no boss phases and no mission order to copy", () => {
    for (const r of GENRE_RECIPES) {
      for (const view of viewsOf(r.view)) {
        const text = recipeForPrompt(r, view);
        for (const p of r.regions.plan) if (p.beats.length > 3) expect(text, `${r.id} ${p.role}`).not.toContain(p.beats.join(" > "));
        for (const ph of r.boss.phases) if (ph.length > 2) expect(text, r.id).not.toContain(`phase 1 ${ph.join(", ")}`);
        for (const m of r.open?.missions ?? []) expect(text, r.id).not.toContain(m.shape);
        expect(text).not.toMatch(/phase \d/);
      }
    }
  });

  it("links to real pattern cards and tags", () => {
    for (const r of GENRE_RECIPES) {
      for (const id of r.cards) {
        const c = patternCardById(id);
        expect(c, `${r.id} card ${id}`).toBeDefined();
        if (r.view !== "any") expect(c!.view === "any" || c!.view === r.view, `${r.id} card ${id} view`).toBe(true);
      }
      for (const t of r.tags) expect(PATTERN_TAGS, `${r.id} tag ${t}`).toContain(t);
    }
  });

  it("filters by view and formats for prompts without protected names", () => {
    expect(recipesForView("top").map((r) => r.id)).not.toContain("precision_platformer");
    expect(recipesForView("side").map((r) => r.id)).not.toContain("dungeon_crawler");
    for (const r of GENRE_RECIPES) {
      for (const view of viewsOf(r.view)) {
        const text = recipeForPrompt(r, view);
        expect(text).toContain(r.name);
        expect(findProtectedNames(text), r.id).toEqual([]);
        const other = view === "side" ? "top_" : "side_";
        expect(text.includes(`: ${other}`), `${r.id} ${view} prompt leaks other-view layouts`).toBe(false);
      }
    }
  });
});
