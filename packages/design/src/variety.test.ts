import { describe, expect, it } from "vitest";
import { dealVariety, varietyBlock } from "./variety";

const seeds = Array.from({ length: 200 }, (_, i) => `job_${i}|7`);

describe("the hand dealt to a game", () => {
  it("is the same every time for one job", () => {
    for (const s of seeds.slice(0, 10)) expect(varietyBlock(s)).toBe(varietyBlock(s));
  });

  it("spreads names, openings and title habits over many jobs", () => {
    const hands = seeds.map(dealVariety);
    const share = (pick: (h: (typeof hands)[number]) => string[]) => {
      const count = new Map<string, number>();
      for (const h of hands) for (const x of pick(h)) count.set(x, (count.get(x) ?? 0) + 1);
      return Math.max(...count.values()) / hands.length;
    };
    expect(share((h) => h.given)).toBeLessThan(0.25);
    expect(share((h) => [h.opening])).toBeLessThan(0.25);
    expect(share((h) => [h.title])).toBeLessThan(0.35);
    for (const h of hands) expect(new Set(h.given).size).toBeGreaterThanOrEqual(10);
  });

  it("deals the opponent a manner of their own, and not the same one to every game", () => {
    const hands = seeds.map(dealVariety);
    const count = new Map<string, number>();
    for (const h of hands) {
      expect(h.manners).not.toContain(h.opponentManner);
      count.set(h.opponentManner, (count.get(h.opponentManner) ?? 0) + 1);
    }
    expect(count.size).toBeGreaterThanOrEqual(8);
    expect(Math.max(...count.values())).toBeLessThan(seeds.length / 4);
  });
});
