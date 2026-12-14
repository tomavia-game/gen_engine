import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { endsCutOff, parseSpec, type GameSpec } from "@gen/spec";
import { dropStale, refreshText } from "./stale";
import { goalTemplate, questTitleTemplate, trimToSentences } from "./templates";
import { clip } from "../util/text";

/** A stored game of the study of 2026-12-14. */
const study = (slug: string): GameSpec => {
  const url = new URL(`../../../../docs/study/2026-12-14/bundles/${slug}.json`, import.meta.url);
  return parseSpec(JSON.parse(readFileSync(fileURLToPath(url), "utf8")).spec);
};
/** Pearls in the Snow (hotel-heron): the game whose lines were cut at "Mr." (#65). */
const hotel = () => study("hotel-heron");

describe("sentences with titles (#65)", () => {
  it("dropStale removes a whole sentence, not the part after Mr.", () => {
    const win = "You accused Mr. Finch. He hid the Pearl Necklace in the ice. Mrs. Hale can finally sleep, and the hotel is safe.";
    expect(dropStale(win, ["Pearl Necklace"])).toBe("You accused Mr. Finch. Mrs. Hale can finally sleep, and the hotel is safe.");
    expect(dropStale("You named Mr. Finch. Case closed.", ["Storm Lantern"])).toBe("You named Mr. Finch. Case closed.");
  });

  it("trimToSentences keeps a title with its name", () => {
    expect(trimToSentences("You named Mr. Finch. Case closed. The pearls are home and the guests can go.", 40)).toBe("You named Mr. Finch. Case closed.");
  });

  it("clip never leaves a quest title ending in a title", () => {
    const t = clip("Find the Ledger Page at the Room of Mr. Finch", 44);
    expect(t).not.toMatch(/\b(Mr|Mrs|Dr|of|the)\.?$/);
    expect(endsCutOff(t)).toBe(false);
  });

  it("the hotel's goal and quest title from templates have an object and no cut", () => {
    const s = hotel();
    const goal = goalTemplate(s);
    expect(goal).not.toBe("Decide what to do.");
    expect(endsCutOff(goal)).toBe(false);
    const title = questTitleTemplate(s, 0);
    expect(title).toBe("Find the Ledger Page");
    expect(endsCutOff(title)).toBe(false);
  });
});

describe("clipped model strings (#93)", () => {
  it("clip ends on a sentence or a whole phrase, never a dangling word", () => {
    // Study strings: the intake summary (200), meta.tone (80), the plan pitch (400) all go through clip.
    // The study's tones were cut at 80 mid-phrase; with their (unknown) endings restored, clip ends at the clause before.
    const tones: [string, string][] = [
      ["Gritty 1930s harbour noir: foggy, violent, hard-boiled revenge with blunt fists and bad jokes", "Gritty 1930s harbour noir: foggy, violent"],
      ["Quiet, secretive and tense: dim brass rooms, soft ticking, sudden mechanical snaps", "Quiet, secretive and tense: dim brass rooms, soft ticking"],
      ["Rainy, neon-lit and tense, with a hopeful heart: small kindnesses against a cold city", "Rainy, neon-lit and tense, with a hopeful heart"],
      ["Cold, quiet and suspenseful, with polite guests, crackling fires and sharp tongues", "Cold, quiet and suspenseful, with polite guests"],
    ];
    for (const [tone, want] of tones) expect(clip(tone, 80)).toBe(want);
    expect(endsCutOff(clip("Soft ticking, sudden mechanical shocks and a brave little mouse", 30))).toBe(false);
    const pitch = "Hold the ice station through the storm. Find the lost signal while Dag Rusk, the ship's quartermaster, works to be the only one who leaves alive.";
    expect(clip(pitch, 120)).toBe("Hold the ice station through the storm.");
    expect(clip("Give it to Sal (his crew fights beside you in the Cannery, he takes half the money)", 80, { clause: true })).toBe("Give it to Sal (his crew fights beside you in the Cannery)");
  });
});

describe("briefing after a rebuilt main quest (#118)", () => {
  it("intro lines never repeat the goal or each other (Tick Tock Climb: one defeat stage)", () => {
    const s = study("clockwork-mouse");
    refreshText(s, structuredClone(s), { restructured: true });
    const norm = (t: string) => t.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
    const lines = [s.text.goal, ...s.text.intro].map(norm);
    expect(new Set(lines).size).toBe(lines.length);
    expect(s.text.intro.length).toBeGreaterThan(0);
  });

  it("drops an intro line that only repeats the goal", () => {
    const s = study("clockwork-mouse");
    s.text.intro = [s.text.goal, s.text.goal];
    refreshText(s, structuredClone(s));
    expect(s.text.intro).not.toContain(s.text.goal);
    expect(s.text.intro.length).toBe(1);
  });
});
