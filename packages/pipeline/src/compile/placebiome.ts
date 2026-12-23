import type { Region } from "@gen/spec";

type Biome = Region["biome"];

const LAND: [RegExp, Biome][] = [
  [/^(dunes?|desert|sands|wastes)$/, "desert"],
  [/^(swamp|marsh|marshes|bog|fen|mire)$/, "swamp"],
  [/^(glacier|tundra|snowfields?|icefields?)$/, "snow"],
  [/^(beach|shore|strand)$/, "beach"],
  [/^(volcano|caldera)$/, "volcano"],
];

export function namedLand(name: string): Biome | "" {
  const last = name.toLowerCase().split(/[^a-z]+/).filter(Boolean).pop() ?? "";
  return LAND.find(([re]) => re.test(last))?.[1] ?? "";
}

const WET = new Set(["rain", "snow", "storm"]);

export function settleNamedLand(name: string, biome: Biome, weather: string): { biome: Biome; weather: string; changed: boolean } {
  const land = namedLand(name);
  if (!land || land === biome) return { biome, weather, changed: false };
  return { biome: land, weather: land === "desert" && WET.has(weather) ? "dust" : weather, changed: true };
}
