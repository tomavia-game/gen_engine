/** A region named for a kind of land is drawn as that land (round C #234). */
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { parseSpec } from "@gen/spec";
import { FIXTURES } from "@gen/spec/fixtures";
import { compile } from "./compile";
import { decompile } from "./decompile";
import { namedLand, settleNamedLand } from "./placebiome";

describe("a region named for land", () => {
  it("the last word decides: dunes are desert, a temple among dunes stays a temple", () => {
    expect(namedLand("Signal Tower Dunes")).toBe("desert");
    expect(namedLand("Dune Temple")).toBe("");
    expect(namedLand("The Salt Marsh")).toBe("swamp");
    expect(namedLand("Lantern Row")).toBe("");
  });

  it("rain on dunes becomes dust; a biome that already agrees is left alone", () => {
    expect(settleNamedLand("Signal Tower Dunes", "ruins", "rain")).toEqual({ biome: "desert", weather: "dust", changed: true });
    expect(settleNamedLand("Signal Tower Dunes", "desert", "dust")).toEqual({ biome: "desert", weather: "dust", changed: false });
  });

  it("round C's Sunward Dunes compiles its second place as desert, not as overgrown ruins", () => {
    const file = path.join(__dirname, "../../../../docs/study/2026-12-16/data/oasis-keepers/bundle.json");
    const stored = parseSpec((JSON.parse(readFileSync(file, "utf8")) as { spec: unknown }).spec);
    expect(stored.regions.find((r) => r.id === "signal_tower_dunes")!.biome).toBe("ruins");
    const d = decompile(stored);
    const spec = compile({ seed: stored.meta.seed, axes: d.axes, brief: d.brief, skeleton: d.skeleton, narrative: d.narrative, encounters: d.encounters, tables: d.tables }).spec;
    const dunes = spec.regions.find((r) => r.id === "signal_tower_dunes")!;
    expect(dunes.biome).toBe("desert");
    expect(["rain", "snow"]).not.toContain(dunes.weather);
  });

  it("no fixture region is named for another land than its biome, so their compiled specs do not move", () => {
    for (const s of Object.values(FIXTURES)) for (const r of s.regions) expect(settleNamedLand(r.name, r.biome, r.weather).changed, r.name).toBe(false);
  });
});
