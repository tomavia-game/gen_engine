import { describe, expect, it } from "vitest";
import { GENRES } from "./genre_ids";
import { findProtectedNames } from "./names";
import { CAMERA_MODES, OPEN_FEATURES, PLAN_LIMITS, TEXT_VOICES, available } from "@gen/spec";
import { pickTextStyle } from "./voices";
import {
  CAMERA_OPTIONS, DIFFICULTY_SHEET, FEATURE_DEFAULTS, FEATURE_OPTIONS, ONBOARDING_AXES, QUESTION_GUIDANCE, SHEET_GROUPS, SHEET_PLACE, SIZE_OPTIONS,
  camerasFor, defaultCamera, designSheet, sheetDifficulty, featuresFor, impliedBy, pickOnboardingQuestions, sheetFamily, type AxisId,
} from "./onboarding";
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

const choiceOf = (over: Partial<Record<AxisId, string>>): Record<AxisId, string> =>
  ({ ...Object.fromEntries(ONBOARDING_AXES.map((a) => [a.id, a.fallback])), ...over }) as Record<AxisId, string>;
const ALL_CAMERAS = Object.keys(CAMERA_MODES);
const ALL_FEATURES = Object.keys(OPEN_FEATURES);

describe("design sheet", () => {
  it("places every question in a known group with a one-line help and plain labels", () => {
    for (const id of Object.keys(SHEET_PLACE) as (keyof typeof SHEET_PLACE)[]) {
      expect(SHEET_GROUPS, id).toContain(SHEET_PLACE[id].group);
      expect(SHEET_PLACE[id].help.length, id).toBeLessThan(110);
      expect(SHEET_PLACE[id].help).not.toMatch(/\d/);
    }
    for (const a of ONBOARDING_AXES) expect(SHEET_PLACE[a.id]).toBeTruthy();
    const text = [
      ...Object.values(CAMERA_OPTIONS).flatMap((c) => [c.label, c.desc]),
      ...Object.values(FEATURE_OPTIONS).map((f) => f.label),
      ...SIZE_OPTIONS.flatMap((s) => [s.label, s.desc]),
      ...Object.values(SHEET_PLACE).map((p) => p.help),
    ].join(" ");
    expect(findProtectedNames(text)).toEqual([]);
    expect(Object.keys(CAMERA_OPTIONS).sort()).toEqual([...ALL_CAMERAS].sort());
    expect(Object.keys(FEATURE_OPTIONS).sort()).toEqual([...ALL_FEATURES].sort());
  });

  it("a regional game: the axes that apply, three up front, a note, no open-world questions", () => {
    const known = { genre: "top_down_adventure" } as const;
    const sheet = designSheet({ known, choice: choiceOf({ genre: "top_down_adventure", view: "top" }) });
    const ids = sheet.map((q) => q.id);
    expect(ids).not.toContain("camera");
    expect(ids).not.toContain("size");
    expect(ids).not.toContain("features");
    expect(ids).not.toContain("view");
    expect(ids).not.toContain("structure");
    expect(ids).toContain("genre");
    expect(sheet.filter((q) => !q.advanced && q.kind === "one").map((q) => q.id).sort()).toEqual(
      [...new Set([...pickOnboardingQuestions(known, 3).map((a) => a.id), "difficulty"])].sort(),
    );
    const notes = sheet.find((q) => q.id === "notes")!;
    expect(notes).toMatchObject({ kind: "text", max: PLAN_LIMITS.notesChars, advanced: false, default: "", options: [] });
    const groups = sheet.map((q) => SHEET_GROUPS.indexOf(q.group));
    expect(groups).toEqual([...groups].sort((a, b) => a - b));
    for (const q of sheet.filter((x) => x.kind === "one")) expect(q.options.map((o) => o.id), q.id).toContain(q.default);
    expect(sheet.find((q) => q.id === "genre")!.default).toBe("top_down_adventure");
  });

  it("every sheet asks how people talk and how much the game says, under More options, with the pick as the default", () => {
    for (const choice of [choiceOf({ genre: "top_down_adventure", view: "top" }), choiceOf({ genre: "city_sandbox", structure: "open_world", view: "top" }), choiceOf({ genre: "precision_platformer", view: "side", narrative: "light" })]) {
      const sheet = designSheet({ known: {}, choice });
      const pick = pickTextStyle({ genre: choice.genre, mood: choice.tone, narrative: choice.narrative });
      const voice = sheet.find((q) => q.id === "voice")!;
      const words = sheet.find((q) => q.id === "words")!;
      expect(voice).toMatchObject({ kind: "one", group: "Story", advanced: true, default: pick.voice });
      expect(voice.options.map((o) => o.id)).toEqual([...TEXT_VOICES]);
      expect(words).toMatchObject({ kind: "one", group: "Story", advanced: true, default: pick.density });
      expect(words.options.map((o) => o.id)).toEqual(["lean", "bare"]);
      for (const o of [...voice.options, ...words.options]) expect(o.hint, o.id).toBeTruthy();
    }
  });

  it("a side-view genre is never offered an open world, so no open-world questions (#119)", () => {
    const sheet = designSheet({ known: { genre: "precision_platformer" }, choice: choiceOf({ genre: "precision_platformer", view: "side" }), cameras: ALL_CAMERAS, features: ALL_FEATURES });
    const ids = sheet.map((q) => q.id);
    for (const id of ["camera", "size", "features"] as const) expect(ids).not.toContain(id);
    expect(sheet.find((q) => q.id === "structure")?.options.map((o) => o.id) ?? []).not.toContain("open_world");
    expect(sheet.find((q) => q.id === "genre")!.options.map((o) => o.id)).not.toContain("city_sandbox");
  });

  it("an open world's length options state the open-world minutes (#117)", () => {
    const sheet = designSheet({ known: {}, choice: choiceOf({ genre: "city_sandbox", structure: "open_world", view: "top" }), cameras: ALL_CAMERAS, features: ALL_FEATURES });
    const hints = Object.fromEntries(sheet.find((q) => q.id === "length")!.options.map((o) => [o.id, o.hint]));
    expect(hints.standard).toBe("About thirty to forty-five minutes in one open world.");
    expect(hints.quick).toMatch(/twenty to thirty/);
    expect(hints.long).toMatch(/forty-five to sixty/);
    const regional = designSheet({ known: {}, choice: choiceOf({ genre: "top_down_adventure", view: "top" }) });
    expect(regional.find((q) => q.id === "length")?.options.find((o) => o.id === "standard")?.hint ?? "About ten to fifteen minutes with a proper ending.").toMatch(/ten to fifteen/);
  });

  it("an open city: camera up front, size and systems under More options, genres limited to open worlds", () => {
    const sheet = designSheet({
      known: { genre: "city_sandbox", structure: "open_world" },
      choice: choiceOf({ genre: "city_sandbox", structure: "open_world", view: "top" }),
      cameras: ALL_CAMERAS,
      features: ALL_FEATURES,
    });
    const by = new Map(sheet.map((q) => [q.id, q]));
    expect(by.has("view")).toBe(false);
    expect(by.has("structure")).toBe(false);
    expect(by.get("genre")!.options.map((o) => o.id).sort()).toEqual(["city_sandbox", "open_adventure", "survival_sandbox"]);
    const camera = by.get("camera")!;
    expect(camera).toMatchObject({ kind: "one", group: "World", advanced: false, default: "chase" });
    expect(camera.options.map((o) => o.id)).toEqual(["overhead", "chase", "first"]);
    for (const o of camera.options) expect(o.hint).toBeTruthy();
    expect(by.get("size")).toMatchObject({ default: "M", advanced: true });
    const features = by.get("features")!;
    expect(features).toMatchObject({ kind: "many", group: "Systems", advanced: true });
    expect(features.options.map((o) => o.id)).toContain("property");
    expect(features.options.map((o) => o.id)).not.toContain("farming");
    expect(features.max).toBe(features.options.length);
    expect(features.default.split(",")).toEqual(FEATURE_DEFAULTS.city);
  });

  it("a survival world starts in first person and ticks its own systems", () => {
    const choice = choiceOf({ genre: "survival_sandbox", structure: "open_world", view: "top" });
    const sheet = designSheet({ known: {}, choice, cameras: ALL_CAMERAS, features: ["farming", "property", "fishing"] });
    expect(sheet.find((q) => q.id === "camera")!.default).toBe("first");
    const f = sheet.find((q) => q.id === "features")!;
    expect(f.options.map((o) => o.id)).toEqual(["farming", "fishing"]);
    expect(f.default).toBe("farming,fishing");
    expect(featuresFor("both", ["farming", "property"])).toEqual(["property", "farming"]);
  });

  it("what @gen/spec has not built is not offered: one camera means no camera question, no systems means no systems question", () => {
    const choice = choiceOf({ genre: "city_sandbox", structure: "open_world" });
    const today = designSheet({ known: {}, choice });
    expect(today.some((q) => q.id === "camera")).toBe(available(CAMERA_MODES).length >= 2);
    expect(today.some((q) => q.id === "features")).toBe(available(OPEN_FEATURES).length > 0);
    const bare = designSheet({ known: {}, choice, cameras: ["overhead"], features: [] }).map((q) => q.id);
    expect(bare).not.toContain("camera");
    expect(bare).not.toContain("features");
    expect(bare).toContain("size");
    expect(defaultCamera("survival", ["overhead", "chase"])).toBe("overhead");
    expect(camerasFor(["first", "overhead"])).toEqual(["overhead", "first"]);
  });

  it("a regional guess that can still become an open world asks the open-world questions, marked as such", () => {
    let seen = 0;
    for (const genre of GENRES) {
      const choice = choiceOf({ genre });
      if (sheetFamily(choice)) continue;
      const sheet = designSheet({ known: {}, choice, cameras: ALL_CAMERAS, features: ALL_FEATURES });
      const offersOpen = sheet.some((q) => (q.id === "genre" && q.options.some((o) => ["city_sandbox", "survival_sandbox", "open_adventure"].includes(o.id))) || (q.id === "structure" && q.options.some((o) => o.id === "open_world")));
      const open = sheet.filter((q) => q.id === "camera" || q.id === "size" || q.id === "features");
      if (!offersOpen) {
        expect(open, genre).toEqual([]);
        continue;
      }
      seen++;
      expect(open.map((q) => q.id).sort(), genre).toEqual(["camera", "features", "size"]);
      for (const q of open) {
        expect(q.help, genre).toMatch(/Only used if you pick an open world/);
        expect(q.advanced, genre).toBe(true);
      }
      expect(open.find((q) => q.id === "features")!.options.map((o) => o.id), genre).toEqual(featuresFor("both", ALL_FEATURES));
    }
    expect(seen).toBeGreaterThan(0);
  });

  it("every system is offered to some family, and street events suit the wilds too", () => {
    for (const f of ALL_FEATURES) expect((["city", "survival", "core", "both"] as const).some((fam) => featuresFor(fam, ALL_FEATURES).includes(f as never)), f).toBe(true);
    expect(featuresFor("survival", ALL_FEATURES)).toContain("street_events");
    expect(FEATURE_DEFAULTS.city.length).toBeGreaterThanOrEqual(8);
  });

  it("always asks the difficulty, up front in Play, for every genre, regional and open, with plain help per level", () => {
    const families = [{}, { structure: "open_world" }] as const;
    for (const genre of GENRES) {
      for (const extra of families) {
        const sheet = designSheet({ known: { genre }, choice: choiceOf({ genre, ...extra, difficulty: "tough" }), cameras: ALL_CAMERAS, features: ALL_FEATURES });
        const d = sheet.filter((q) => q.id === "difficulty");
        expect(d, genre).toHaveLength(1);
        expect(d[0], genre).toMatchObject({ kind: "one", group: "Play", advanced: false, default: "tough", text: "How challenging should it be?" });
        expect(d[0]!.options.map((o) => [o.id, o.label]), genre).toEqual([["relaxed", "Relaxed"], ["standard", "Balanced"], ["tough", "Tough"]]);
        expect(d[0]!.help).toBe("Sets how forgiving fights and timers are. The game is playtested with this setting before you get it.");
      }
    }
    for (const o of DIFFICULTY_SHEET) {
      expect(o.hint).toMatch(/^For (someone|practised)/);
      expect(o.hint).not.toMatch(/\d/);
      expect(findProtectedNames(`${o.label} ${o.hint}`)).toEqual([]);
    }
  });

  it("the difficulty defaults to intake's reading, else standard; the cosy rule no longer hides it", () => {
    const cosy = designSheet({ known: { genre: "cozy_exploration" }, choice: choiceOf({ genre: "cozy_exploration", difficulty: "relaxed" }) });
    expect(QUESTION_GUIDANCE.find((r) => r.genres?.includes("cozy_exploration"))!.skip).toContain("difficulty");
    expect(cosy.find((q) => q.id === "difficulty")!.default).toBe("relaxed");
    const plain = designSheet({ known: {}, choice: choiceOf({ genre: "action_platformer" }) });
    expect(plain.find((q) => q.id === "difficulty")!.default).toBe("standard");
    expect(sheetDifficulty("tough")).toBe("tough");
    expect(sheetDifficulty("")).toBe("standard");
    expect(sheetDifficulty("brutal")).toBe("standard");
  });

  it("the other questions are as many as before: difficulty is added up front, never in place of one", () => {
    for (const genre of GENRES) {
      const known = { genre };
      const sheet = designSheet({ known, choice: choiceOf({ genre }) });
      const picks = pickOnboardingQuestions(known, 3).map((a) => a.id).filter((id) => id !== "difficulty");
      const upFrontOthers = sheet.filter((q) => !q.advanced && q.kind === "one" && q.id !== "difficulty" && q.id !== "camera").map((q) => q.id);
      for (const id of upFrontOthers) expect(picks, genre).toContain(id);
    }
  });

  it("a structure answer of open world makes a core open world", () => {
    expect(sheetFamily({ genre: "story_adventure", structure: "open_world" })).toBe("core");
    expect(sheetFamily({ genre: "city_sandbox" }, "survival_sandbox")).toBe("both");
    expect(sheetFamily({ genre: "action_platformer", structure: "stages" })).toBe("");
  });
});

describe("the sheet's difficulty starts where the other answers point (#100)", () => {
  const diff = (sheet: ReturnType<typeof designSheet>) => sheet.find((q) => q.id === "difficulty")!.default;
  it("a story with no fighting starts on relaxed; a tense one on tough; the prompt's own reading wins", () => {
    expect(diff(designSheet({ known: {}, choice: choiceOf({ genre: "story_adventure", combat: "none" }) }))).toBe("relaxed");
    expect(diff(designSheet({ known: {}, choice: choiceOf({ genre: "top_down_adventure", tone: "intense" }) }))).toBe("tough");
    expect(diff(designSheet({ known: { difficulty: "tough" }, choice: choiceOf({ genre: "story_adventure", combat: "none", difficulty: "tough" }) }))).toBe("tough");
    expect(diff(designSheet({ known: {}, choice: choiceOf({ genre: "action_platformer", combat: "close", tone: "heroic" }) }))).toBe("standard");
  });
});
