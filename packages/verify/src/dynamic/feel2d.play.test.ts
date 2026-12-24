import { appendFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { SIDE_FEEL_MODEL_IDS, TOP_FEEL_MODEL_IDS, parseSpec, type FlatFeelModel } from "@gen/spec";
import { FIXTURES } from "@gen/spec/fixtures";
import { buildWorld } from "@gen/worldgen";
import { playthrough } from "./playtest";

const GAMES: [string, readonly (FlatFeelModel | null)[]][] = [["side_emberwake", [null, ...SIDE_FEEL_MODEL_IDS]], ["top_lanternfox", [null, ...TOP_FEEL_MODEL_IDS]]];
const only = process.env.FEEL2D_ONLY;

describe("the playtest bot finishes a game under every side-view and top-view handling model", () => {
  for (const [name, models] of GAMES) {
    for (const model of models) {
      if (only && only !== model) continue;
      it(`${name} with ${model ?? "no feel"}`, () => {
        const spec = parseSpec(model ? { ...FIXTURES[name]!, feel: { model } } : FIXTURES[name]!);
        const world = buildWorld(spec, spec.meta.seed);
        const { run } = playthrough(spec, world, { seed: spec.meta.seed, hints: { flags: new Set(), steps: [] }, ...(process.env.FEEL2D_SKILL ? { skill: process.env.FEEL2D_SKILL as "mid" } : {}), maxBossAttempts: Number(process.env.FEEL2D_TRIES ?? 2) });
        if (process.env.FEEL2D_LOG) appendFileSync(process.env.FEEL2D_LOG, `${name} ${model} ${run.result.outcome} ${JSON.stringify(run.result.bossFights)} deaths ${run.result.deaths} t ${Math.round(run.result.seconds)}\n`);
        const r = run.result;
        expect(r.stuck ? `${r.outcome}: ${JSON.stringify(r.stuck)}` : r.outcome).toBe("won");
      }, 240_000);
    }
  }
});
