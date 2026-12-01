import { describe, expect, it } from "vitest";
import { GENRES } from "./genre_ids";
import { findProtectedNames } from "./names";
import { ONBOARDING_AXES, QUESTION_GUIDANCE, impliedBy, pickOnboardingQuestions } from "./onboarding";
import { PALETTE_IDS } from "./palettes";
import { PATTERN_TAGS } from "./patterns";
import { inTable } from "./vocab_check";

describe("onboarding axes", () => {
  it("covers the nine axes with valid fallbacks and unique option ids", () => {
    expect(ONBOARDING_AXES.map((a) => a.id).sort()).toEqual(
      ["combat", "difficulty", "genre", "length", "narrative", "progression", "structure", "tone", "view"],
    );
    for (const a of ONBOARDING_AXES) {
      const ids = a.options.map((o) => o.id);
      expect(new Set(ids).size, a.id).toBe(ids.length);
      expect(ids, a.id).toContain(a.fallback);
      expect(a.impact).toBeGreaterThanOrEqual(1);
      expect(a.impact).toBeLessThanOrEqual(5);
    }
    expect(ONBOARDING_AXES.find((a) => a.id === "genre")!.options.map((o) => o.id)).toEqual([...GENRES]);
  });

  it("implications use real vocabulary, palettes and tags", () => {
    const bad: string[] = [];
    for (const a of ONBOARDING_AXES) {
      for (const o of a.options) {
        const im = o.implies;
        const where = `${a.id}.${o.id}`;
        for (const w of im.weapons ?? []) if (!inTable("weaponKinds", w)) bad.push(`${where} weapon ${w}`);
        if (im.aim && !inTable("aimModes", im.aim)) bad.push(`${where} aim ${im.aim}`);
        for (const t of im.treatment ?? []) if (!inTable("treatments", t)) bad.push(`${where} treatment ${t}`);
        for (const t of im.uiTheme ?? []) if (!inTable("uiThemes", t)) bad.push(`${where} ui ${t}`);
        for (const t of im.sfxKit ?? []) if (!inTable("sfxKits", t)) bad.push(`${where} sfx ${t}`);
        for (const t of im.music ?? []) if (!inTable("musicMoods", t)) bad.push(`${where} music ${t}`);
        for (const p of im.palettes ?? []) if (!PALETTE_IDS.includes(p)) bad.push(`${where} palette ${p}`);
        for (const t of im.tags ?? []) if (!PATTERN_TAGS.includes(t)) bad.push(`${where} tag ${t}`);
        for (const g of im.genres ?? []) if (!(GENRES as readonly string[]).includes(g)) bad.push(`${where} genre ${g}`);
        if (findProtectedNames(o.label + " " + o.desc).length) bad.push(`${where} protected name`);
      }
    }
    expect(bad).toEqual([]);
  });

  it("guidance never asks and skips the same axis", () => {
    for (const r of QUESTION_GUIDANCE) {
      for (const a of r.ask) expect(r.skip, r.when).not.toContain(a);
      expect(r.ask.length).toBeGreaterThanOrEqual(2);
    }
  });

  it("asks about genre first when nothing is known", () => {
    const qs = pickOnboardingQuestions({});
    expect(qs).toHaveLength(3);
    expect(qs[0]!.id).toBe("genre");
  });

  it("never asks what a known genre settles", () => {
    const survivor = pickOnboardingQuestions({ genre: "survivor_arena" }).map((a) => a.id);
    expect(survivor).not.toContain("genre");
    expect(survivor).not.toContain("combat");
    expect(survivor).not.toContain("structure");
    expect(survivor[0]).toBe("tone");

    const platformer = pickOnboardingQuestions({ genre: "action_platformer", tone: "heroic" }).map((a) => a.id);
    expect(platformer).not.toContain("view");
    expect(platformer).not.toContain("tone");
    expect(platformer[0]).toBe("combat");

    const story = pickOnboardingQuestions({ genre: "story_adventure" }, 2).map((a) => a.id);
    expect(story).toHaveLength(2);
    expect(story).not.toContain("narrative");
  });

  it("merges implications", () => {
    const im = impliedBy({ genre: "top_down_adventure", combat: "ranged", tone: "spooky" });
    expect(im.view).toBe("top");
    expect(im.aim).toBe("twin_stick");
    expect(im.uiTheme).toEqual(["spooky"]);
    expect(im.tags).toContain("dungeon");
    expect(im.tags).toContain("lighting");
  });
});
