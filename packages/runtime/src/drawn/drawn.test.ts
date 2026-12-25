import { describe, expect, it } from "vitest";
import type { ArtFamily, GameSpec, ResolvedAssets } from "@gen/spec";
import { FIXTURES } from "@gen/spec/fixtures";
import { paletteById } from "@gen/design";
import { placeLook } from "../assets/biomes";
import { areaLook, areaPalette } from "./look";
import { drawnSlots } from "./slots";
import { litWindows } from "./windows";
import { makeLibrary } from "./library";

const FAMILIES: ArtFamily[] = ["grit", "ink", "minimal"];
const plain = FIXTURES.top_lanternfox!;
const as = (family: ArtFamily, art: object = {}): GameSpec => ({ ...plain, look: { ...plain.look, art: { family, ...art } } }) as GameSpec;
const painted: ResolvedAssets = { base: "/library/", slots: { player: { asset: "hero" }, "terrain:village:floor": { asset: "floor" } }, assets: {} } as unknown as ResolvedAssets;
const place = { biome: plain.regions[0]!.biome, palette: plain.regions[0]!.palette, lighting: plain.regions[0]!.lighting, layout: plain.regions[0]!.layout };

describe("a game without a drawn family", () => {
  it("keeps its colours, its pictures and its library", () => {
    for (const spec of [plain, as("storybook")]) {
      expect(areaLook(spec, place)).toBe(placeLook(place));
      expect(areaPalette(spec, place)).toBe(paletteById(place.palette));
      expect(drawnSlots(spec, painted)).toBe(painted);
      expect(makeLibrary(spec, painted).constructor.name).toBe("AssetLibrary");
    }
    expect(litWindows(null)).toBe("");
  });
});

describe("a game drawn by code", () => {
  for (const family of FAMILIES) it(`${family}: takes nothing from the painted library`, () => {
    const spec = as(family), slots = drawnSlots(spec, painted);
    expect(slots.assets).toEqual({});
    for (const s of Object.values(slots.slots)) {
      expect(s.asset).toBe("");
      expect(s.url === "" || s.url!.startsWith("data:image/svg+xml")).toBe(true);
    }
    const lib = makeLibrary(spec, painted);
    expect(lib.constructor.name).toBe("DrawnLibrary");
    expect(lib.resolved.slots).toEqual({});
    expect(lib.choose("player")!.id).toMatch(/^drawn:/);
    expect(lib.has("terrain:village:floor")).toBe(true);
  });

  it("two games of one family differ by their own colours", () => {
    const a = areaLook(as("grit", { ground: "#6a5a44" }), place), b = areaLook(as("grit", { ground: "#3f5a6e" }), place);
    expect(a.floor).not.toBe(b.floor);
    expect(a.wall).not.toBe(b.wall);
  });
});
