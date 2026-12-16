/** Region banners that repeat the region's name (#145), on the shipped round A bundles. */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { parseSpec, type GameSpec } from "@gen/spec";
import { FIXTURES } from "@gen/spec/fixtures";
import { stripBannerNames } from "./banners";

const bundle = (slug: string): GameSpec => {
  const j = JSON.parse(readFileSync(fileURLToPath(new URL(`../../../../docs/study/2026-12-14/bundles/${slug}.json`, import.meta.url)), "utf8"));
  return parseSpec(j.spec ?? j);
};

describe("region banners (#145)", () => {
  it("a banner that opens with the region's name keeps only what follows", () => {
    for (const slug of ["drowned-archive", "clockwork-mouse"]) {
      const s = bundle(slug);
      const echoed = s.regions.filter((r) => r.intro.toLowerCase().startsWith(`${r.name.toLowerCase()}:`));
      expect(echoed.length, slug).toBeGreaterThan(0);
      stripBannerNames(s, () => {});
      for (const r of s.regions) expect(r.intro.toLowerCase().startsWith(`${r.name.toLowerCase()}:`), r.id).toBe(false);
      for (const r of s.regions.filter((x) => echoed.some((e) => e.id === x.id))) expect(r.intro.length).toBeGreaterThan(0);
    }
  });

  it("leaves the reference games' banners as they are", () => {
    for (const fx of Object.values(FIXTURES)) {
      const s = structuredClone(fx);
      const log: string[] = [];
      stripBannerNames(s, (m) => log.push(m));
      expect(log).toEqual([]);
    }
  });
});
