import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { OPEN_FIXTURES, REGIONAL_FIXTURES } from "@gen/spec/fixtures";
import { parseSpec, type AssetManifest, type GameSpec } from "@gen/spec";
import { allNeeds, resolveNeeds } from "./offline";
import { namesStation, settingOf } from "./setting";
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

  it("on a tie, only a setting the game's words name outright wins over its biomes (review A2)", () => {
    // Exactly these districts, not the fixture's cycled through them, so the votes are the ones written here.
    const exact = (words: string, biomes: string[]) => {
      const s = reset(city, words, biomes);
      return { ...s, regions: s.regions.slice(0, biomes.length) };
    };
    const streets = ["downtown", "harbor"]; // modern 2 + 1
    // A stray hint of the future in a present-day city game leaves the city modern.
    for (const words of [
      "Run parcels under neon signs and keep the gangs off your back.",
      "Deliver parcels across town and fight for a brighter future.",
      "Find a parking space before the shop shuts.",
      "Clean up the harbour and save the planet one bag at a time.",
      "Neon-lit streets, a better future and a space to call your own.",
    ]) expect(settingOf(exact( words, streets)), words).toBe("modern");
    // A single modern district is not outvoted by a hint either.
    expect(settingOf(exact( "Ride the neon streets of a city that never sleeps.", ["downtown", "forest"]))).toBe("modern");
    // A setting named outright still breaks the tie: the station game of #146 and a plainly futuristic one.
    expect(settingOf(exact( "Ride hover-bikes across a neon ring station and deliver medicine.", streets))).toBe("scifi");
    expect(settingOf(exact( "Ride hover-bikes across a neon ring station and deliver medicine.", ["city", "harbor", "downtown", "factory", "lab"]))).toBe("scifi");
    expect(settingOf(exact( "Ride hover-bikes through a megacity and deliver medicine.", streets))).toBe("scifi");
    // A named setting that only ties a named other one still says nothing.
    expect(settingOf(exact( "Outlaws hold up the police.", ["forest"]))).toBeUndefined();
  });

  it("Rain Courier, the study game of #146, is still science fiction", () => {
    const rain = parseSpec(JSON.parse(readFileSync(path.join(root, "docs/study/2026-12-14/data/ringside-couriers/bundle.json"), "utf8")).spec);
    expect(settingOf(rain)).toBe("scifi");
  });

  it("names a station only for a place in orbit or a ship in space (review A3)", () => {
    const yes = [
      "Ride hover-bikes across a neon ring station, deliver medicine and break into the Governor's Spire.",
      "Ride hover-bikes through a rainy ring station, smuggle Med Cases past security.",
      "A rain-soaked orbital ring station",
      "Patrol the space station's lower decks.",
      "Life on an orbital habitat",
      "Mine ice on the asteroid colony.",
      "Live aboard the starship Meridian.",
      "Survive on board an old colony spaceship.",
      "Wake on a generation ship.",
      "Run cargo from the spaceport.",
    ];
    const no = [
      "Ride into the Lone Star station and meet the sheriff.",
      "Dock at the Evening Star dock.",
      "Sail into Half Moon port.",
      "Clean up the streets of Star City.",
      "Call in an orbital strike on the cartel.",
      "A kid with a toy spaceship sits on the steps.",
      "Build the first Mars colony.",
      "Defend the lunar colony.",
      "Raid the witches' moon base in the old wood.",
      "Take the bus to the ring road station.",
      "Unload at the ring docks before the tide turns.",
      "A harbour city built on a ring by the sea, with a ring dock and a ring port.",
      "Run from the police station to the train station.",
      "Tune in to the radio station.",
      "Grab a mars bar at the petrol station.",
      "Take the boxing ring by storm.",
    ];
    for (const t of yes) expect(namesStation(t), t).toBe(true);
    for (const t of no) expect(namesStation(t), t).toBe(false);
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
