import { describe, expect, it } from "vitest";
import { MIN_SENTENCE_SHARE, clipText, endsCutOff, firstSentence, splitSentences } from "./sentences";

describe("splitSentences", () => {
  it("does not end a sentence at a title (hotel-heron, #65)", () => {
    expect(splitSentences("You accused Mr. Finch. Mrs. Hale can sleep.")).toEqual(["You accused Mr. Finch.", "Mrs. Hale can sleep."]);
    expect(splitSentences("You accused Mr. Finch. He swapped the pearls. Mrs. Hale can finally sleep, and the hotel is safe.")).toEqual([
      "You accused Mr. Finch.", "He swapped the pearls.", "Mrs. Hale can finally sleep, and the hotel is safe.",
    ]);
    expect(splitSentences("You named Mr. Finch. Case closed.")).toEqual(["You named Mr. Finch.", "Case closed."]);
    expect(splitSentences("Ask Dr. Pell and Capt. Holt. Then see Sgt. Ray at St. Mary's.")).toEqual(["Ask Dr. Pell and Capt. Holt.", "Then see Sgt. Ray at St. Mary's."]);
  });

  it("keeps initials, decimals, ellipses before lower case and soft abbreviations together", () => {
    expect(splitSentences("Find J. Finch in the lobby. Go now.")).toEqual(["Find J. Finch in the lobby.", "Go now."]);
    expect(splitSentences("It weighs 2.5 stone. Lift it.")).toEqual(["It weighs 2.5 stone.", "Lift it."]);
    expect(splitSentences("Wait... the door is open. Run!")).toEqual(["Wait... the door is open.", "Run!"]);
    expect(splitSentences("Go to Room No. 5 now. Knock twice.")).toEqual(["Go to Room No. 5 now.", "Knock twice."]);
    expect(splitSentences("Bring keys, rope, etc. Then climb.")).toEqual(["Bring keys, rope, etc.", "Then climb."]);
    expect(splitSentences("Use a tool, e.g. a pick. Dig.")).toEqual(["Use a tool, e.g. a pick.", "Dig."]);
    expect(splitSentences("Who is it? \"Me!\" She left.")).toEqual(["Who is it?", "\"Me!\"", "She left."]);
  });

  it("firstSentence keeps a title with its name", () => {
    expect(firstSentence("Show it to Mr. Finch in the Guest Wing. He knows.")).toBe("Show it to Mr. Finch in the Guest Wing.");
  });
});

describe("clipText (#65, #93)", () => {
  it("never ends a clipped quest title on a title or a preposition", () => {
    const t = clipText("Find the Ledger Page at the Room of Mr. Finch", 44);
    expect(t).toBe("Find the Ledger Page at the Room");
    expect(endsCutOff(t)).toBe(false);
  });

  it("keeps whole sentences that fit", () => {
    expect(clipText("You named Mr. Finch. Case closed. The pearls are home.", 34)).toBe("You named Mr. Finch. Case closed.");
  });

  it("does not leave a dangling article, preposition or conjunction (study strings)", () => {
    const tone = "Rainy, hard-boiled revenge with blunt jokes, small kindnesses against a grey city";
    expect(clipText(tone, 72)).toBe("Rainy, hard-boiled revenge with blunt jokes");
    const summary = "A courier in a rain-soaked boxing city runs parcels across rooftops, ducks the Governor's patrols and ends up breaking into the Governor's spire to restore the city's lights";
    const s = clipText(summary, 160);
    expect(s.length).toBeLessThanOrEqual(160);
    expect(endsCutOff(s)).toBe(false);
    expect(s).not.toMatch(/\bthe$/);
  });

  it("cuts a choice label at its first clause and closes or drops an open bracket", () => {
    const label = "Give it to Sal (his crew fights beside you in the Cannery, he takes half the money)";
    expect(clipText(label, 74)).toBe("Give it to Sal (his crew fights beside you in the Cannery)");
    expect(clipText(label, 74, { clause: true })).toBe("Give it to Sal (his crew fights beside you in the Cannery)");
    expect(clipText("Accuse Mr. Finch (the pearls go back to Mrs. Hale and the case closes tonight)", 30)).toBe("Accuse Mr. Finch");
    expect(clipText("Take the boat to the old mill, then row to the far shore and wait", 45, { clause: true })).toBe("Take the boat to the old mill");
  });

  it("never cuts mid-word and leaves short text alone", () => {
    expect(clipText("Short line.", 40)).toBe("Short line.");
    expect(clipText("Relight the Great Beacon above the harbour", 30)).toBe("Relight the Great Beacon");
  });

  it("endsCutOff spots the study's cut lines", () => {
    expect(endsCutOff("small kindnesses against a")).toBe(true);
    expect(endsCutOff("Find the Ledger Page at the Room of Mr.")).toBe(true);
    expect(endsCutOff("works to be the only one who")).toBe(true);
    expect(endsCutOff("Defeat the Brass Owl.")).toBe(false);
    expect(endsCutOff("Who goes there?")).toBe(false);
    expect(endsCutOff("The cold closes in.")).toBe(false);
    expect(endsCutOff("The cold closes in")).toBe(true);
  });
});

describe("clipText keeps a fair share (code review B4)", () => {
  const line = "Listen. Take the Ember Key to the Warden at the North Gate before the bell tolls.";
  it("does not shrink an instruction to a short first sentence", () => {
    const t = clipText(line, 70);
    expect(t).toBe("Listen. Take the Ember Key to the Warden at the North Gate");
    expect(t.length).toBeGreaterThanOrEqual(70 * MIN_SENTENCE_SHARE);
    expect(endsCutOff(t)).toBe(false);
  });
  it("keeps whole sentences when they fill at least MIN_SENTENCE_SHARE of max", () => {
    const two = "Take the Ember Key to the Warden at the North Gate. Hurry before the bell tolls at dusk.";
    expect(clipText(two, 70)).toBe("Take the Ember Key to the Warden at the North Gate.");
  });
  it("with longest, keeps whichever result has more of the creator's words", () => {
    const notes = "Make it rain. The courier should feel small against the city, but brave and quick on the rooftops.";
    expect(clipText(notes, 60, { longest: true })).toBe("Make it rain. The courier should feel small against the city");
    expect(clipText("A long first sentence about the rainy city and its couriers. Short.", 64, { longest: true })).toBe("A long first sentence about the rainy city and its couriers.");
  });
});

describe("endsCutOff on finished sentences (code review B5)", () => {
  it("a full stop after a form of address, no, not, so or can is a whole sentence", () => {
    for (const t of ["Thank you, Captain.", "Yes, sir.", "I think so.", "The answer is no.", "I can.", "Do not.", "Thank you, my lady."]) expect(endsCutOff(t), t).toBe(false);
  });
  it("the #93 cuts and a title before the full stop are still cut off", () => {
    for (const t of ["small kindnesses against a", "works to be the only one who", "...breaking into the Governor's spire to restore the", "Find the Ledger Page at the Room of Mr.", "He went to the."]) expect(endsCutOff(t), t).toBe(true);
  });
});

describe("a capital before a full stop (code review B6)", () => {
  it("is a label after a capitalised word of a name, so the sentence ends there", () => {
    expect(splitSentences("Light Beacon A. Then return to Ode.")).toEqual(["Light Beacon A.", "Then return to Ode."]);
    expect(splitSentences("Smash Relay Mast B. The patrol is coming.")).toEqual(["Smash Relay Mast B.", "The patrol is coming."]);
  });
  it("is an initial at the start, after a verb that starts the sentence, a lower-case word, a title or another initial", () => {
    expect(splitSentences("J. Finch did it. Ask him.")).toEqual(["J. Finch did it.", "Ask him."]);
    expect(splitSentences("Find J. Finch in the lobby. Go now.")).toEqual(["Find J. Finch in the lobby.", "Go now."]);
    expect(splitSentences("Ask for J. R. Finch at the desk. Then go.")).toEqual(["Ask for J. R. Finch at the desk.", "Then go."]);
  });
});

