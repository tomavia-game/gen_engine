import { describe, expect, it } from "vitest";
import * as vocab from "@gen/spec";
import { ENTRY_WORDS, REFERENCE_BLOCK_CAP, REFERENCE_HEADER, SECTION_TITLES, offeredCombinations, referenceBlock, referenceBlockParts, withReferenceBlock, type ReferenceStage } from "./block";
import { reuseNote } from "./reuse";
import { samplePack } from "./fixture";

const STAGES: ReferenceStage[] = ["skeleton", "encounters", "open"];

/** Every word the block may contain: its fixed sentences, its entry words, and every vocabulary id. */
function allowed(): Set<string> {
  const words = new Set<string>();
  const add = (text: string) => (text.match(/[A-Za-z_]+/g) ?? []).forEach((w) => words.add(w));
  add(REFERENCE_HEADER);
  Object.values(SECTION_TITLES).forEach(add);
  ENTRY_WORDS.forEach(add);
  ["S", "M", "L"].forEach(add);
  for (const v of Object.values(vocab)) {
    if (v && typeof v === "object" && !Array.isArray(v) && Object.values(v).every((e) => e && typeof e === "object" && "desc" in (e as object))) Object.keys(v).forEach((k) => words.add(k));
  }
  return words;
}

describe("the Proven in similar games block", () => {
  it("is empty without a pack, for every stage", () => {
    for (const s of STAGES) {
      expect(referenceBlock(null, s)).toBe("");
      expect(referenceBlock(undefined, s)).toBe("");
    }
    expect(offeredCombinations(null, STAGES)).toBe(0);
  });

  it("is empty for a stage the pack has nothing for", () => {
    const pack = samplePack({ enemies: [], bosses: [], regions: [], open: undefined });
    for (const s of STAGES) expect(referenceBlock(pack, s)).toBe("");
  });

  it("adds nothing to a context when empty, not even a blank line", () => {
    expect(withReferenceBlock("cards", "")).toBe("cards");
    expect(withReferenceBlock(undefined, "")).toBeUndefined();
    expect(withReferenceBlock("", "")).toBe("");
    expect(withReferenceBlock("cards", "block")).toBe("cards\n\nblock");
    expect(withReferenceBlock(undefined, "block")).toBe("block");
  });

  it("offers each stage its own combinations, with the rules said in the block", () => {
    const pack = samplePack();
    const skeleton = referenceBlock(pack, "skeleton");
    expect(skeleton).toContain("- brute 4/2/4/3");
    expect(skeleton).toContain("- flyer 1/4/2/4 flying");
    expect(skeleton).toContain("- hover 4 flying");
    expect(skeleton).toContain("- side_linear forest M 3: intro, teach, gauntlet, rest, boss");
    const enc = referenceBlock(pack, "encounters");
    expect(enc).toContain("- side_linear, forest: brute 2, flyer 1.3; waves 3");
    expect(enc).toContain("- hover: until 60: fan 3/2 fire; until 0: ring 4/3, slam 4/2");
    const open = referenceBlock(pack, "open");
    expect(open).toContain("- downtown 4 3 4 coast");
    expect(open).toContain("- car 3/3/3");
    expect(open).toContain("- tier 0 2 inputs anywhere; tier 1 3 inputs station");
    expect(open).toContain("- story: talk, reach, defeat");
    // Only missions the bot proved as written.
    expect(open).not.toContain("drive, escape");
    for (const s of STAGES) {
      const b = referenceBlock(pack, s);
      expect(b.startsWith(REFERENCE_HEADER)).toBe(true);
      expect(b).toContain("verified by playtests");
      expect(b).toContain("The creator's request and choices always win over them.");
      expect(b).toContain("Use one only where it fits this game");
      expect(b).toContain("Every name, character, place, line of dialogue and story beat must be new.");
      expect(b.length).toBeLessThanOrEqual(REFERENCE_BLOCK_CAP);
    }
    expect(offeredCombinations(pack, ["skeleton", "encounters"])).toBe(6);
  });

  it("prints only vocabulary ids, numbers and its own sentences: no look tags, asset ids, URLs or balance numbers", () => {
    const pack = samplePack();
    const words = allowed();
    for (const s of STAGES) {
      const b = referenceBlock(pack, s);
      const stray = (b.match(/[A-Za-z_]+/g) ?? []).filter((w) => !words.has(w));
      expect(stray, s).toEqual([]);
      for (const bad of ["Zorblat", "golem", "lib_golem", "lib_ground", "ref:g1", "https", "1.35", "74", "41", "40", "g1", "g2", "earth", "workbench"]) expect(b, `${s}: ${bad}`).not.toContain(bad);
    }
  });

  it("drops a value that is not a vocabulary id instead of printing it", () => {
    const pack = samplePack({ enemies: [{ archetype: "Zorblat" as never, toughness: 3, speed: 3, power: 3, aggression: 3, element: "none", flying: false, from: "g1" }] });
    expect(referenceBlock(pack, "skeleton")).not.toContain("Zorblat");
  });

  it("stays under the cap with a long pack and is the same every time", () => {
    const many = Array.from({ length: 40 }, (_, i) => ({ ...samplePack().regions[0]!, difficulty: (i % 10) + 1 }));
    const pack = samplePack({ regions: many });
    const a = referenceBlockParts(pack, "skeleton");
    expect(a.text.length).toBeLessThanOrEqual(REFERENCE_BLOCK_CAP);
    expect(referenceBlockParts(pack, "skeleton")).toEqual(a);
  });
});

describe("the reuse note", () => {
  it("is undefined with no pack", () => {
    expect(reuseNote(null, { art: 3, sprites: 1, games: ["g1"], combinations: 4 })).toBeUndefined();
  });

  it("says only what is true, in plain words", () => {
    const pack = samplePack();
    const full = reuseNote(pack, { art: 5, sprites: 1, games: ["g1"], combinations: 6 })!;
    expect(full.lines).toEqual([
      "Looked at 2 published games like this one.",
      "Used art that already worked there for 5 characters and objects.",
      "Reused 1 sprite made for an earlier game instead of drawing a new one.",
      "Showed the designer set-ups that playtests had proven there. The story, names and dialogue are new.",
    ]);
    expect(full).toMatchObject({ games: 2, art: 5, sprites: 1, combinations: 6 });
    const none = reuseNote(pack, { art: 0, sprites: 0, games: [], combinations: 0 })!;
    expect(none.lines).toEqual(["Looked at 2 published games like this one.", "Nothing from them fitted this game, so everything was made new."]);
    for (const l of [...full.lines, ...none.lines]) expect(l).not.toMatch(/—|\.\.\./);
  });
});
