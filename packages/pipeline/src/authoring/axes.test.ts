import { describe, expect, it } from "vitest";
import { choiceFromIntake, choiceFromPrompt, openOnlyWhenAsked } from "./axes";
import type { IntakeOut } from "./intake";

const out = (o: Record<string, unknown>) => o as unknown as Partial<IntakeOut>;

describe("an open world only when it is asked for", () => {
  const guessedOpen = out({
    known: {},
    guess: { genre: "open_adventure", structure: "connected", view: "top" },
    secondaryGenre: "none",
    questions: [{ axis: "genre", text: "What kind of voyage?", options: [{ option: "open_adventure", label: "Open sea", hint: "" }, { option: "cozy_exploration", label: "A calm row", hint: "" }, { option: "story_adventure", label: "A story", hint: "" }] }],
  });

  it("a guessed open-world genre defaults to the first regional option of the model's own question", () => {
    const r = openOnlyWhenAsked("a rowing adventure across foggy islands to reach the last lighthouse", guessedOpen, choiceFromIntake(guessedOpen));
    expect(r.choice.genre).toBe("cozy_exploration");
  });

  it("the secondary genre comes first, and a guessed open structure goes back to the fallback", () => {
    const o = out({ known: {}, guess: { genre: "city_sandbox", structure: "open_world" }, secondaryGenre: "twin_stick_shooter", questions: [] });
    const r = openOnlyWhenAsked("a courier in a rainy city", o, choiceFromIntake(o));
    expect(r.choice.genre).toBe("twin_stick_shooter");
    expect(r.choice.structure).not.toBe("open_world");
  });

  it("stays an open world when the prompt says so, or the model reads it as settled", () => {
    const said = openOnlyWhenAsked("an open-world rowing adventure across foggy islands", guessedOpen, choiceFromIntake(guessedOpen));
    expect(said.choice.genre).toBe("open_adventure");
    const o = out({ known: { genre: "survival_sandbox" }, guess: { genre: "survival_sandbox", structure: "open_world" }, questions: [] });
    expect(openOnlyWhenAsked("chop trees, craft tools and build a home in a huge wild valley", o, choiceFromIntake(o)).choice.genre).toBe("survival_sandbox");
    const k = out({ known: { structure: "open_world" }, guess: { genre: "city_sandbox", structure: "open_world" }, questions: [] });
    expect(openOnlyWhenAsked("roam a whole city, steal cars and take jobs", k, choiceFromIntake(k)).choice.genre).toBe("city_sandbox");
  });

  it("regional guesses are left alone", () => {
    const o = out({ known: {}, guess: { genre: "story_adventure" }, questions: [] });
    const read = choiceFromIntake(o);
    expect(openOnlyWhenAsked("a fox courier", o, read)).toBe(read);
  });

  it("with no model answer, plain words in the prompt still make an open world", () => {
    const read = choiceFromPrompt("an open-world crime city with stolen cars", choiceFromIntake({}));
    expect(read.choice).toMatchObject({ genre: "city_sandbox", structure: "open_world", view: "top" });
  });
});
