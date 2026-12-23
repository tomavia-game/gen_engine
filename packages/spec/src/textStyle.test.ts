import { describe, expect, it } from "vitest";
import { FIXTURES } from "./fixtures";
import { parseSpec } from "./spec";
import { MESSAGE_POLICY, TEXT_DENSITIES, TEXT_KINDS, TEXT_LIMITS, TEXT_TELLS, TextStyle, overLimit, textStyleOf, textTells, wordCount, writtenTextStyle } from "./textStyle";

const tells = (text: string, names: string[] = []) => textTells(text, names).map((h) => h.tell);

describe("text style", () => {
  it("is optional on a spec and a stored game reads as the lean default", () => {
    for (const spec of Object.values(FIXTURES)) {
      const parsed = parseSpec(JSON.parse(JSON.stringify(spec)));
      expect(parsed.meta.text).toBeUndefined();
      expect(textStyleOf(parsed)).toEqual({ voice: "plain", density: "lean" });
      expect(writtenTextStyle(parsed)).toBeNull();
    }
  });

  it("accepts only the closed sets", () => {
    expect(TextStyle.safeParse({ voice: "gruff", density: "bare" }).success).toBe(true);
    expect(TextStyle.safeParse({ voice: "poetic", density: "lean" }).success).toBe(false);
    expect(TextStyle.safeParse({ voice: "plain", density: "huge" }).success).toBe(false);
  });

  it("has a limit for every kind of text and a policy for every density", () => {
    for (const d of ["lean", "bare"] as const) for (const k of TEXT_KINDS) expect(TEXT_LIMITS[d].byKind[k].words).toBeGreaterThanOrEqual(0);
    for (const k of TEXT_KINDS) expect(TEXT_LIMITS.bare.byKind[k].words).toBeLessThanOrEqual(TEXT_LIMITS.lean.byKind[k].words);
    for (const d of TEXT_DENSITIES) expect(MESSAGE_POLICY[d].toasts).toBeGreaterThan(0);
    expect(MESSAGE_POLICY.bare.perMinute).toBeLessThan(MESSAGE_POLICY.lean.perMinute);
    expect(MESSAGE_POLICY.full.perMinute).toBe(Infinity);
  });

  it("counts words and reads a limit", () => {
    expect(wordCount("Steal the Ranch Horse.")).toBe(4);
    expect(wordCount("  ")).toBe(0);
    expect(overLimit("Steal the Ranch Horse.", { words: 4, sentences: 1 })).toBeNull();
    expect(overLimit("Steal the Ranch Horse now.", { words: 4, sentences: 1 })).toBe("words");
    expect(overLimit("Steal it. Run.", { words: 9, sentences: 1 })).toBe("sentences");
  });
});

describe("tells of machine writing", () => {
  it("finds each tell", () => {
    expect(tells("You must find the Brass Key.")).toContain("must");
    expect(tells("Remember to save at the campfire.")).toContain("must");
    expect(tells("Ancient whispers fill the hall.")).toContain("stock");
    expect(tells("Adventure awaits in the valley.")).toContain("stock");
    expect(tells("You feel the air grow cold.")).toContain("feeling");
    expect(tells("Ride, rob and outrun the posse.")).toContain("triad");
    expect(tells("Follow the marker on your map.")).toContain("screen");
    expect(tells("Press the button to open it.")).toContain("screen");
    expect(tells("Wagon Fire: Destroy 3 Supply Wagons.")).toContain("label");
    expect(tells("I have jobs. First, steal the horse.")).toContain("label");
    expect(tells("The bridge is out — again.")).toContain("dash");
    expect(tells("This is not just a horse.")).toContain("contrast");
    expect(tells("It is very dangerous, of course.")).toContain("hedge");
    expect(tells("Greetings, traveler.")).toContain("address");
    expect(tells("Run! Now!")).toContain("exclaim");
  });

  it("passes plain short lines", () => {
    for (const line of [
      "Steal the Ranch Horse.",
      "I need that horse back.",
      "The stable hands won't stop you.",
      "Vane holds the bridge.",
      "Lose the posse.",
      "Heals 2 hearts.",
      "Rosa pays on delivery.",
    ]) expect(tells(line)).toEqual([]);
  });

  it("does not read the game's own names as tells", () => {
    expect(tells("Take the Ancient Lantern to Echo Pass.", ["Ancient Lantern", "Echo Pass"])).toEqual([]);
    expect(tells("Take the Ancient Lantern to Echo Pass.")).toContain("stock");
  });

  it("names every tell", () => {
    expect(new Set(TEXT_TELLS).size).toBe(TEXT_TELLS.length);
  });
});
