import { describe, expect, it } from "vitest";
import { bossInSentence, personInSentence, placeInSentence, plural } from "./words";

describe("names inside sentences", () => {
  it("gives descriptive boss titles an article and leaves personal names alone", () => {
    const cases: Record<string, string> = {
      "Crab King": "the Crab King",
      "Fog Mother": "the Fog Mother",
      "Chest Warden": "the Chest Warden",
      "Stopped Heart": "the Stopped Heart",
      "The Rime Warden": "the Rime Warden",
      Skimwick: "Skimwick",
      "Madame Orrin": "Madame Orrin",
      "King Morrow": "King Morrow",
      "Big Bertha": "Big Bertha",
      "Gorm the Unbroken": "Gorm the Unbroken",
      "Vexa, Queen of Ash": "Vexa, Queen of Ash",
      "Mara's Shadow": "Mara's Shadow",
    };
    for (const [name, want] of Object.entries(cases)) expect(bossInSentence(name), name).toBe(want);
  });

  it("gives plural and descriptive places an article and leaves proper places alone", () => {
    const cases: Record<string, string> = {
      "Fog Shallows": "the Fog Shallows",
      "Coin Halls": "the Coin Halls",
      "Gem Vaults": "the Gem Vaults",
      "Icefall Cliffs": "the Icefall Cliffs",
      "Cinder Yards": "the Cinder Yards",
      "Last Lighthouse": "the Last Lighthouse",
      "Drowned Pier": "the Drowned Pier",
      "Old Quarter": "the Old Quarter",
      "Ember Spire": "the Ember Spire",
      "Iron Forest": "the Iron Forest",
      "Isle of Storms": "the Isle of Storms",
      "The Pinewood": "the Pinewood",
      "Gull Rock": "Gull Rock",
      "Beacon Summit": "Beacon Summit",
      "Kindle Peak": "Kindle Peak",
      "Lowmarsh Village": "Lowmarsh Village",
      "Harbor Row": "Harbor Row",
      "Clock Plaza": "Clock Plaza",
      Ledgerton: "Ledgerton",
      "Bram's Dock": "Bram's Dock",
      "Dragon's Hoard": "Dragon's Hoard",
      "Mount Kessel": "Mount Kessel",
      "Port Jarvis": "Port Jarvis",
      "Saint Agnes": "Saint Agnes",
      "Palm Heights": "Palm Heights",
      "Cedar Falls": "Cedar Falls",
      "Stonebarrow Hills": "the Stonebarrow Hills",
    };
    for (const [name, want] of Object.entries(cases)) expect(placeInSentence(name), name).toBe(want);
  });

  it("only lowers a leading The for people", () => {
    expect(personInSentence("The Miller")).toBe("the Miller");
    expect(personInSentence("Old Bram")).toBe("Old Bram");
  });
});

describe("plural", () => {
  it("keeps invariant nouns and handles irregular and -y nouns", () => {
    expect(plural("Raw Fish")).toBe("Raw Fish");
    expect(plural("Grey Wolf")).toBe("Grey Wolves");
    expect(plural("Berry")).toBe("Berries");
    expect(plural("Letter for Fen")).toBe("Letters for Fen");
    expect(plural("Ember Boots")).toBe("Ember Boots");
    expect(plural("Torch")).toBe("Torches");
  });
});
