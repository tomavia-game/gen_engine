import { describe, expect, it } from "vitest";
import { SIDE_FEEL_MODEL_IDS, SIM_VERSION, TOP_FEEL_MODEL_IDS, parseSpec, type FlatFeelModel } from "@gen/spec";
import { FIXTURES } from "@gen/spec/fixtures";
import { buildWorld } from "@gen/worldgen";
import { playthrough } from "./playtest";

const GAMES: [string, readonly FlatFeelModel[]][] = [["side_emberwake", SIDE_FEEL_MODEL_IDS], ["top_lanternfox", TOP_FEEL_MODEL_IDS]];
const RUNS = Array.from({ length: 8 }, (_, k) => k * 101);
const MOST_LOST = 2;

describe("the playtest bot finishes a game under every side-view and top-view handling model", () => {
  for (const [name, models] of GAMES) {
    for (const model of models) {
      it(`${name} with ${model}`, () => {
        const base = FIXTURES[name]!;
        const spec = parseSpec({ ...base, meta: { ...base.meta, sim: SIM_VERSION }, feel: { model } });
        const world = buildWorld(spec, spec.meta.seed);
        const failed = RUNS.flatMap((k) => {
          const r = playthrough(spec, world, { seed: spec.meta.seed + k, hints: { flags: new Set(), steps: [] }, maxBossAttempts: 2 }).run.result;
          return r.outcome === "won" ? [] : [`seed +${k} ${r.outcome}: ${JSON.stringify(r.stuck ?? null)}`];
        });
        expect(failed.length, failed.join("\n")).toBeLessThanOrEqual(MOST_LOST);
      }, 240_000);
    }
  }
});
