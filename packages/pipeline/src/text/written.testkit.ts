import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { parseSpec, type GameSpec, type TextDensity } from "@gen/spec";
import { FIXTURES } from "@gen/spec/fixtures";

const study = fileURLToPath(new URL("../../../../docs/study/", import.meta.url));

export const bundle = (name: string): GameSpec => parseSpec(JSON.parse(readFileSync(`${study}${name}.json`, "utf8")).spec);

export const written = (spec: GameSpec, density: TextDensity = "lean"): GameSpec => {
  const s = structuredClone(spec);
  s.meta.text = { voice: "plain", density };
  return s;
};

export const sampleGames = (): [string, GameSpec][] => [
  ...Object.entries(FIXTURES),
  ...["2026-12-16/bundles/dry-gulch", "2026-12-16/bundles/tide-knight", "2026-12-14/bundles/ringside-couriers", "2026-12-14/bundles/drowned-archive", "2026-12-17/bundles/hotel-heron", "2026-12-14-b/bundles/ice-shelf", "2026-12-16/bundles/oasis-keepers"]
    .map((n): [string, GameSpec] => [n, bundle(n)]),
];
