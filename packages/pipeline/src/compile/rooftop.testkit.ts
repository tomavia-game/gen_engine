import { readFileSync } from "node:fs";
import { parseSpec, type GameSpec } from "@gen/spec";
import { compile, type Authoring } from "./compile";
import { decompile } from "./decompile";

const read = (path: string) => JSON.parse(readFileSync(new URL(`../../../../${path}`, import.meta.url), "utf8"));

export const rooftopStored = (): GameSpec => parseSpec(read("docs/study/2026-12-23/bundles/rooftop-post.json").spec);

export function rooftopAuthored(): Authoring {
  const r = read("packages/pipeline/smoke-results/round-f/a_parkour_game_across_the_rooftops_of_a_sunny_se.json");
  const s = r.sections;
  return { seed: r.spec.meta.seed, axes: r.axes, brief: s.brief, skeleton: s.skeleton, narrative: s.narrative, encounters: s.encounters, tables: s.tables };
}

export function rebuilt(s: GameSpec) {
  const d = decompile(s);
  return compile({ seed: s.meta.seed, axes: d.axes, brief: d.brief, skeleton: d.skeleton, narrative: d.narrative, encounters: d.encounters, tables: d.tables });
}
