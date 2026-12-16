/**
 * A region named for a kind of land is drawn as that land (round C #234).
 *
 * "Signal Tower Dunes" in a sandstorm game was given the biome `ruins` with rain at night, so the dunes were
 * green overgrown stonework in the rain. When the LAST word of a region's name is a plain word for one of the
 * engine's outdoor biomes and the written biome is another, the name wins; "Dune Temple" stays a temple,
 * because its last word names a building. Weather that cannot fall there (rain or snow on dunes) becomes dust.
 */
import type { Region } from "@gen/spec";

type Biome = Region["biome"];

const LAND: [RegExp, Biome][] = [
  [/^(dunes?|desert|sands|wastes)$/, "desert"],
  [/^(swamp|marsh|marshes|bog|fen|mire)$/, "swamp"],
  [/^(glacier|tundra|snowfields?|icefields?)$/, "snow"],
  [/^(beach|shore|strand)$/, "beach"],
  [/^(volcano|caldera)$/, "volcano"],
];

/** The biome a region's name states, or "" when its last word is not a word for land. */
export function namedLand(name: string): Biome | "" {
  const last = name.toLowerCase().split(/[^a-z]+/).filter(Boolean).pop() ?? "";
  return LAND.find(([re]) => re.test(last))?.[1] ?? "";
}

/** Weather a desert never shows; the model's "storm" for a sandstorm is one of them. */
const WET = new Set(["rain", "snow", "storm"]);

export function settleNamedLand(name: string, biome: Biome, weather: string): { biome: Biome; weather: string; changed: boolean } {
  const land = namedLand(name);
  if (!land || land === biome) return { biome, weather, changed: false };
  return { biome: land, weather: land === "desert" && WET.has(weather) ? "dust" : weather, changed: true };
}
