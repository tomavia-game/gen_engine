import { describe, expect, it } from "vitest";
import { parseSpec, type GameSpec } from "@gen/spec";
import { REGIONAL_FIXTURES } from "@gen/spec/fixtures";
import { fingerprint, isFingerprint, sameness, samenessOf } from "./fingerprint";

const { side_emberwake: sideEmberwake, top_lanternfox: topLanternfox } = REGIONAL_FIXTURES as Record<"side_emberwake" | "top_lanternfox", GameSpec>;

const again = (over: (s: GameSpec) => void): GameSpec => {
  const s = JSON.parse(JSON.stringify(sideEmberwake)) as GameSpec;
  over(s);
  return parseSpec(s);
};
const flip = again((s) => {
  s.signature = { name: "Turn", rule: "Press to walk on the ceiling.", lesson: "", power: "gravity_flip", use: "tap", limit: "meter", strength: 3, price: "none", twists: [], finale: "escape" };
});

describe("the fingerprint of a game", () => {
  it("says a game is the same as itself and less like another", () => {
    const a = fingerprint(sideEmberwake);
    expect(sameness(a, a)).toBe(1);
    expect(sameness(a, fingerprint(topLanternfox))).toBeLessThan(0.8);
    expect(sameness(a, fingerprint(topLanternfox))).toBe(sameness(fingerprint(topLanternfox), a));
  });

  it("reads names and words nowhere", () => {
    const renamed = again((s) => {
      s.meta.title = "Another name";
      s.bosses.forEach((b) => (b.name = "Someone else"));
      s.regions.forEach((r) => (r.name = "Elsewhere"));
    });
    expect(fingerprint(renamed)).toEqual(fingerprint(sideEmberwake));
  });

  it("counts a power as the largest difference", () => {
    const plain = fingerprint(sideEmberwake);
    expect(sameness(plain, fingerprint(flip))).toBeLessThan(0.85);
    const time = fingerprint(again((s) => (s.signature = { ...flip.signature!, power: "time_stop" })));
    const other = fingerprint(again((s) => (s.signature = { ...flip.signature!, limit: "charges" })));
    expect(sameness(fingerprint(flip), other)).toBeGreaterThan(sameness(fingerprint(flip), time));
  });

  it("measures a set and names its closest pair", () => {
    const set = samenessOf([fingerprint(sideEmberwake), fingerprint(topLanternfox), fingerprint(sideEmberwake)]);
    expect(set.games).toBe(3);
    expect(set.closest[0]).toMatchObject({ a: 0, b: 2, sameness: 1 });
    expect(set.mean).toBeLessThan(1);
    expect(samenessOf([])).toMatchObject({ games: 0, mean: 0, nearest: 0 });
  });

  it("knows its own records", () => {
    expect(isFingerprint(JSON.parse(JSON.stringify(fingerprint(flip))))).toBe(true);
    expect(isFingerprint({ v: 1 })).toBe(false);
  });
});
