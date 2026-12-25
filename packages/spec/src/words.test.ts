import { describe, expect, it } from "vitest";
import { bossInSentence, bossIsPerson, personInSentence, placeInSentence, plural } from "./words";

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
    for (const many of ["Tin Star Badges", "Grenades", "Sling Pebbles", "Pesos", "Climbing Gloves"]) expect(plural(many)).toBe(many);
    expect(plural("Tusk Walrus")).toBe("Tusk Walruses");
    expect(plural("Spit Mantis")).toBe("Spit Mantises");
    expect(plural("Canvas")).toBe("Canvases");
  });
});

describe("names from the study (#92)", () => {
  it("leaves a boss who is a person without an article", () => {
    expect(bossInSentence("Victor Krall", { person: true })).toBe("Victor Krall");
    expect(bossIsPerson({ id: "victor_krall", name: "Victor Krall" }, [{ id: "victor_krall", name: "Victor Krall" }])).toBe(true);
    expect(bossIsPerson({ id: "brass_owl", name: "Brass Owl" }, [{ id: "maren", name: "Maren" }])).toBe(false);
    expect(bossInSentence("Governor Calder")).toBe("Governor Calder");
    expect(bossInSentence("Brass Owl")).toBe("the Brass Owl");
    expect(bossInSentence("Ink Warden")).toBe("the Ink Warden");
  });

  it("gives descriptive places and an office's places an article", () => {
    expect(placeInSentence("Clock Face")).toBe("the Clock Face");
    expect(placeInSentence("Warden's Vault")).toBe("the Warden's Vault");
    expect(placeInSentence("Governor's Spire")).toBe("the Governor's Spire");
    expect(placeInSentence("Gutting Floor")).toBe("the Gutting Floor");
    expect(placeInSentence("Krall Cannery")).toBe("Krall Cannery");
    expect(placeInSentence("Bram's Dock")).toBe("Bram's Dock");
  });

  it("plurals a name ending in a label by its noun", () => {
    expect(plural("Relay Mast A", ["Relay Mast A", "Relay Mast B", "Relay Mast C"])).toBe("Relay Masts");
    expect(plural("Pump 2", ["Pump 1", "Pump 2"])).toBe("Pumps");
    expect(plural("Letter for Fen")).toBe("Letters for Fen");
  });
});

describe("the reader's word cases (code review B6)", () => {
  it("a lettered name pluralises by its noun only with siblings; alone it is pluralised as written", () => {
    expect(plural("Vitamin C")).toBe("Vitamin Cs");
    expect(plural("Plan B")).toBe("Plan Bs");
    expect(plural("Exhibit A")).toBe("Exhibit As");
    expect(plural("Exhibit A", ["Exhibit A", "Lost Page"])).toBe("Exhibit As");
    expect(plural("Relay Mast A", ["Relay Mast B"])).toBe("Relay Masts");
  });

  it("a descriptive title keeps its article even when a character carries it; a personal name does not", () => {
    const npcs = [{ id: "hollow_king", name: "Hollow King" }, { id: "victor_krall", name: "Victor Krall" }, { id: "orrin", name: "Madame Orrin" }];
    expect(bossIsPerson({ id: "hollow_king", name: "Hollow King" }, npcs)).toBe(false);
    expect(bossInSentence("Hollow King", { person: bossIsPerson({ id: "hollow_king", name: "Hollow King" }, npcs) })).toBe("the Hollow King");
    expect(bossIsPerson({ id: "victor_krall", name: "Victor Krall" }, npcs)).toBe(true);
    expect(bossIsPerson({ id: "orrin", name: "Madame Orrin" }, npcs)).toBe(true);
  });

  it("Hold is a proper name after a proper word, a place with an adjective", () => {
    expect(placeInSentence("Frostfang Hold")).toBe("Frostfang Hold");
    expect(placeInSentence("Iron Hold")).toBe("Iron Hold");
    expect(placeInSentence("Frozen Hold")).toBe("the Frozen Hold");
  });
});

