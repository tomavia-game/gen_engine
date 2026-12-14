import { describe, expect, it } from "vitest";
import { FIXTURES, OPEN_FIXTURES } from "@gen/spec/fixtures";
import { VOCAB_TABLES } from "./vocab_check";
import { CASE_SENSITIVE_NAMES, COMMON_PHRASE_NAMES, EXCLUDED_COMMON_WORDS, PROTECTED_NAMES, findProtectedNames, isNameClean } from "./names";

describe("protected names", () => {
  it("is a few hundred names without duplicates", () => {
    expect(PROTECTED_NAMES.length).toBeGreaterThanOrEqual(300);
    const all = [...PROTECTED_NAMES, ...CASE_SENSITIVE_NAMES].map((n) => n.toLowerCase());
    expect(new Set(all).size).toBe(all.length);
  });

  it("does not list excluded common words as names", () => {
    const listed = new Set([...PROTECTED_NAMES, ...CASE_SENSITIVE_NAMES].map((n) => n.toLowerCase()));
    for (const w of EXCLUDED_COMMON_WORDS) expect(listed.has(w.toLowerCase()), w).toBe(false);
  });

  it("catches obvious cases regardless of case, accents and punctuation", () => {
    expect(findProtectedNames("Mario jumps on a goomba")).toEqual(["Mario", "Goomba"]);
    expect(findProtectedNames("a POKÉMON trainer")).toContain("Pokemon");
    expect(findProtectedNames("Return to Hyrule, hero!")).toEqual(["Hyrule"]);
    expect(findProtectedNames("ms. pac man's revenge")).toContain("Pac-Man");
    expect(findProtectedNames("Zelda's lullaby")).toEqual(["Zelda"]);
    expect(findProtectedNames("The ghost of Sonic the Hedgehog")).toEqual(["Sonic the Hedgehog"]);
    expect(findProtectedNames("Welcome to Hallownest, little ghost")).toEqual(["Hallownest"]);
    expect(findProtectedNames("Play Portal 2 tonight")).toEqual(["Portal 2"]);
  });

  it("matches ambiguous titles only in title case", () => {
    expect(findProtectedNames("A game like Dead Cells")).toEqual(["Dead Cells"]);
    expect(findProtectedNames("dead cells drift in the tank")).toEqual([]);
    expect(findProtectedNames("There is a risk of rain tonight")).toEqual([]);
  });

  it("protects an ordinary-phrase title only where it stands as a name of its own (#107)", () => {
    expect(COMMON_PHRASE_NAMES["Harvest Moon"]).toBe("Autumn Moon");
    expect(findProtectedNames("Harvest Moon Stag")).toEqual([]);
    expect(findProtectedNames("Defeat the Harvest Moon Stag in the Barley Field.")).toEqual([]);
    expect(findProtectedNames("the harvest moon rises over the Great Harvest Moon Fair")).toEqual([]);
    expect(findProtectedNames("Harvest Moon")).toEqual(["Harvest Moon"]);
    expect(findProtectedNames("A farming game like Harvest Moon.")).toEqual(["Harvest Moon"]);
    expect(findProtectedNames("Run. Harvest Moon is the name of this place.")).toEqual(["Harvest Moon"]);
    // Distinctive names are still found inside longer names.
    expect(findProtectedNames("Mario Moon Stag")).toEqual(["Mario"]);
    expect(findProtectedNames("The Hyrule Barley Field")).toEqual(["Hyrule"]);
    for (const n of Object.keys(COMMON_PHRASE_NAMES)) expect(CASE_SENSITIVE_NAMES, n).toContain(n);
  });

  it("passes clean text and ordinary words", () => {
    const clean = [
      "Link the two levers to open the portal.",
      "Sonic booms shake the halo of light around the tower.",
      "A journey inside the limbo of the deep cave.",
      "The doom of the valley is near; marvel at the braid of rivers.",
      "Mariopolis is not a word, and neither is Zeldaesque.",
      "Shadow and peach trees by the toad pond.",
      "",
    ];
    for (const t of clean) expect(findProtectedNames(t), t).toEqual([]);
    expect(isNameClean("Sir Pim climbs the Frozen Stair.")).toBe(true);
  });

  it("does not flag the engine's own vocabulary descriptions", () => {
    for (const [table, entries] of Object.entries(VOCAB_TABLES)) {
      for (const [id, e] of Object.entries(entries)) expect(findProtectedNames(`${id} ${e.desc}`), `${table}.${id}`).toEqual([]);
    }
  });

  it("finds nothing in the reference fixtures' player-facing text", () => {
    for (const [name, spec] of Object.entries({ ...FIXTURES, ...OPEN_FIXTURES })) {
      const text = JSON.stringify([spec.meta, spec.text, spec.dialogues, spec.npcs.map((n) => n.name), spec.win, spec.lose]);
      expect(findProtectedNames(text), name).toEqual([]);
    }
  });
});
