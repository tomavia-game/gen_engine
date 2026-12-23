/**
 * The plain-words reading of a prompt (used when the intake model gives no answer) against the
 * study rounds' real prompts (scripts/study/rounds): every prompt written as an open world is read
 * as one, of the right family where the family is plain, and no regional prompt is.
 */
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { isOpenGenre, openFamilyFor } from "@gen/design";
import { applyAnswers, choiceFromIntake, choiceFromPrompt, choiceFromWords, engagingDefaults, openFamilyFromWords, sheetFromIntake } from "./axes";

const ROUNDS = path.resolve(__dirname, "../../../../scripts/study/rounds");
const prompts = new Map<string, string>();
for (const round of readdirSync(ROUNDS)) {
  for (const f of readdirSync(path.join(ROUNDS, round)).filter((x) => x.endsWith(".json"))) {
    const d = JSON.parse(readFileSync(path.join(ROUNDS, round, f), "utf8")) as { prompt?: string };
    const name = f.replace(/^\d+-/, "").replace(/\.json$/, "");
    if (d.prompt && !prompts.has(name)) prompts.set(name, d.prompt);
  }
}

const words = (prompt: string) => {
  const read = choiceFromPrompt(prompt, choiceFromWords(prompt, choiceFromIntake({})));
  return { ...read, choice: engagingDefaults(read.choice, read.known, prompt) };
};

/** What each round prompt was written as (its `kind` line in the round files). */
const OPEN: Record<string, string> = {
  "ringside-couriers": "city_sandbox",
  "cannery-row": "city_sandbox",
  "ice-shelf": "survival_sandbox",
  "sky-shepherd": "open_adventure",
  "dry-gulch": "city_sandbox",
  "oasis-keepers": "survival_sandbox",
  "last-ferry": "survival_sandbox",
  "moon-rover": "city_sandbox",
  "engine-nine": "city_sandbox",
  "palm-castaway": "survival_sandbox",
  "savanna-lens": "open_adventure",
};
/** Racing games (cars, boats): a kind the engine does not make, handled by its own notice (stages/unsupported.ts), not read here. */
const OTHER = ["redline-canyon", "lagoon-cup"];
const REGIONAL = ["clockwork-mouse", "drowned-archive", "pumpkin-watch", "hotel-heron", "tide-knight", "kitchen-titans", "paper-fox", "sunken-library", "hive-wardens", "flooded-mine",
  "ramen-run", "white-cell", "rooftop-post", "museum-night", "ronin-bridge", "derelict-nine", "pharaoh-tiles"];

describe("the plain-words reading on the study rounds' prompts", () => {
  it("covers every round prompt", () => {
    expect([...prompts.keys()].sort()).toEqual([...Object.keys(OPEN), ...OTHER, ...REGIONAL].sort());
  });

  for (const [name, genre] of Object.entries(OPEN)) {
    it(`reads ${name} as an open world`, () => {
      const { choice } = words(prompts.get(name)!);
      expect(choice.structure).toBe("open_world");
      expect(isOpenGenre(choice.genre)).toBe(true);
      expect(choice.genre).toBe(genre);
    });
  }

  for (const name of REGIONAL) {
    it(`does not read ${name} as an open world`, () => {
      const p = prompts.get(name)!;
      expect(openFamilyFromWords(p)).toBeUndefined();
      const { choice } = words(p);
      expect(choice.structure).not.toBe("open_world");
      expect(isOpenGenre(choice.genre)).toBe(false);
    });
  }

  it("reads the survival and city open worlds people describe without naming them, and not an arena of survivors", () => {
    expect(openFamilyFromWords(prompts.get("oasis-keepers")!)).toBe("survival_sandbox");
    expect(openFamilyFromWords(prompts.get("ice-shelf")!)).toBe("survival_sandbox");
    expect(openFamilyFromWords("A frontier town to ride through. Steal horses, take jobs from the saloon keeper and dodge the sheriff.")).toBe("city_sandbox");
    expect(openFamilyFromWords(prompts.get("pumpkin-watch")!)).toBeUndefined();
    expect(openFamilyFromWords("Build a tower and craft potions in a small platformer.")).toBeUndefined();
  });

  it("reads \"just boss fights, one after another\" as a boss rush (round C, kitchen-titans)", () => {
    expect(words(prompts.get("kitchen-titans")!).choice.genre).toBe("boss_rush");
    expect(words("A platformer with a boss fight at the end").choice.genre).toBe("action_platformer");
  });

  it("keeps a described open world a guess: the default, not settled, so the sheet asks", () => {
    const read = words(prompts.get("oasis-keepers")!);
    expect(read.known.structure).toBeUndefined();
    expect(read.known.genre).toBeUndefined();
    expect(words("An open-world survival game with crafting").known.structure).toBe("open_world");
  });
});

describe("a from-words sheet always offers the other family of games", () => {
  const genreIds = (prompt: string, offerOpen: boolean) => {
    const { known, choice } = words(prompt);
    const sheet = sheetFromIntake({}, known, choice, { offerOpen });
    return { ...sheet, known, choice, ids: sheet.questions.find((q) => q.id === "genre")!.options.map((o) => o.id) };
  };

  it("offers the open-world kinds beside a regional guess, and picking one makes an open world", () => {
    const s = genreIds(prompts.get("kitchen-titans")!, true);
    expect(isOpenGenre(s.choice.genre)).toBe(false);
    expect(s.ids).toEqual(expect.arrayContaining(["city_sandbox", "survival_sandbox", "open_adventure"]));
    expect(s.ids[0]).toBe(s.choice.genre);
    // Without the option (the model answered) the sheet is as before: no open-world kind beside a side-view guess.
    expect(genreIds(prompts.get("clockwork-mouse")!, false).ids.some(isOpenGenre)).toBe(false);
    const state = { v: 3 as const, axes: {} as never, choice: s.choice, known: s.known, summary: "", questions: s.questions, questionAxis: s.questionAxis };
    const picked = applyAnswers(state, { genre: "survival_sandbox" });
    // The genre decides the family: an open-world genre is an open world whatever the layout axis says (stages/open.ts).
    expect(picked.axes.genre).toBe("survival_sandbox");
    expect(openFamilyFor(picked.axes.genre, picked.axes.secondaryGenre)).toBe("survival");
  });

  it("offers regional kinds beside a guessed open world, and picking one makes a regional game", () => {
    const s = genreIds(prompts.get("oasis-keepers")!, true);
    expect(s.choice.genre).toBe("survival_sandbox");
    expect(s.ids.some((g) => !isOpenGenre(g))).toBe(true);
    const regional = s.ids.find((g) => !isOpenGenre(g))!;
    const state = { v: 3 as const, axes: {} as never, choice: s.choice, known: s.known, summary: "", questions: s.questions, questionAxis: s.questionAxis };
    const picked = applyAnswers(state, { genre: regional });
    expect(picked.axes.genre).toBe(regional);
    expect(picked.axes.structure).not.toBe("open_world");
    expect(openFamilyFor(picked.axes.genre, picked.axes.secondaryGenre)).toBeFalsy();
  });
});
