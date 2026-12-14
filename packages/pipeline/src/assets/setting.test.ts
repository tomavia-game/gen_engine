import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { OPEN_FIXTURES, REGIONAL_FIXTURES } from "@gen/spec/fixtures";
import type { AssetManifest, GameSpec } from "@gen/spec";
import { allNeeds, resolveNeeds } from "./offline";
import { settingOf } from "./setting";
import { themeArtBiome } from "./slots";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../..");
const manifest = JSON.parse(readFileSync(path.join(root, "library/manifest.json"), "utf8")) as AssetManifest;
const byId = new Map(manifest.assets.map((a) => [a.id, a]));
const city = OPEN_FIXTURES.open_saltmarrow as GameSpec;
const vale = OPEN_FIXTURES.open_sundered_vale as GameSpec;

/** The city fixture moved to another setting: its words and its districts' biomes replaced. */
function reset(spec: GameSpec, words: string, biomes: string[]): GameSpec {
  const s = structuredClone(spec);
  s.meta = { ...s.meta, title: "Test World", tagline: words, synopsis: words, tone: "plain" };
  s.player = { ...s.player, look: { ...s.player.look, tags: "traveller in a plain coat" } };
  s.regions = s.regions.map((r, i) => ({ ...r, biome: biomes[i % biomes.length] as typeof r.biome }));
  return s;
}
const picks = (spec: GameSpec) => {
  const { needs } = allNeeds(spec);
  const res = resolveNeeds(manifest, needs);
  return { needs, asset: (key: string) => byId.get(res.get(key)!.slot.asset)! };
};

describe("the setting of an open world", () => {
  it("reads the reference games", () => {
    expect(settingOf(city)).toBe("modern");
    for (const spec of Object.values(REGIONAL_FIXTURES) as GameSpec[]) expect(["modern", "frontier", "scifi"]).not.toContain(settingOf(spec));
  });

  it("reads words and biomes, and says nothing on a tie", () => {
    expect(settingOf(reset(city, "Ride between frontier towns and bring in outlaws for the sheriff.", ["desert", "village", "farm"]))).toBe("frontier");
    expect(settingOf(reset(city, "Serve the crown and defend the kingdom.", ["castle", "village", "city"]))).toBe("medieval");
    expect(settingOf(reset(city, "Keep the colony alive on a far planet.", ["space_station", "lab", "alien"]))).toBe("scifi");
    expect(settingOf(reset(city, "Cross the frozen north.", ["snow", "mountain"]))).toBe("snow");
    expect(settingOf(reset(city, "Walk the land.", ["forest", "meadow"]))).toBeUndefined();
    // One desert alone is a frontier and a wasteland at once.
    expect(settingOf(reset(city, "Walk the land.", ["desert"]))).toBeUndefined();
  });

  it("a frontier world played as a city game gets its own places, people and rides", () => {
    const spec = reset(city, "Ride between frontier towns and bring in outlaws for the sheriff.", ["desert", "village"]);
    const { needs, asset } = picks(spec);
    const pois = needs.filter((n) => n.key.startsWith("poi:") && !n.key.startsWith("poi:landmark"));
    expect(pois.length).toBeGreaterThan(3);
    const themed = pois.filter((n) => asset(n.key).roles.includes("frontier"));
    // Every kind of place the frontier set has is drawn from it, wherever the district lies.
    expect(themed.length / pois.length).toBeGreaterThan(0.8);
    for (const n of pois) expect(asset(n.key).roles, n.key).not.toContain("modern");
    const peds = needs.filter((n) => n.key.startsWith("ped:"));
    expect(peds.length).toBeGreaterThan(0);
    for (const n of peds) expect(asset(n.key).roles, n.key).toContain("frontier");
  });

  it("a medieval capital does not get the modern old town's places", () => {
    const { needs, asset } = picks(reset(city, "Serve the crown and defend the kingdom.", ["city", "castle", "village"]));
    const pois = needs.filter((n) => n.key.startsWith("poi:") && !n.key.startsWith("poi:landmark"));
    for (const n of pois) expect(asset(n.key).roles, n.key).not.toContain("modern");
    expect(pois.filter((n) => asset(n.key).roles.includes("medieval")).length / pois.length).toBeGreaterThan(0.8);
  });

  it("the modern city keeps modern places and people", () => {
    const { needs, asset } = picks(city);
    for (const n of needs.filter((x) => x.key.startsWith("ped:"))) expect(asset(n.key).roles, n.key).toContain("modern");
    const other = ["medieval", "frontier", "scifi", "wasteland", "snow", "tropical", "haunted"];
    for (const n of needs.filter((x) => x.key.startsWith("poi:"))) expect(asset(n.key).roles.filter((r) => other.includes(r)), n.key).toEqual([]);
  });

  it("every point of interest of the reference games is the right kind of place", () => {
    for (const spec of [city, vale]) {
      const { needs, asset } = picks(spec);
      for (const n of needs.filter((x) => x.key.startsWith("poi:") && !x.key.startsWith("poi:landmark"))) expect(asset(n.key).roles, n.key).toContain(n.key.split(":")[1]);
    }
  });

  it("a wood the game calls haunted draws the dark forest set", () => {
    const side = Object.values(REGIONAL_FIXTURES)[0] as GameSpec;
    const spooky = structuredClone(side);
    spooky.meta = { ...spooky.meta, title: "The Haunted Wood" };
    expect(themeArtBiome(spooky, "forest")).toBe("haunted");
    expect(themeArtBiome(side, "forest")).toBeUndefined();
    expect(themeArtBiome(spooky, "meadow")).toBeUndefined();
  });
});
