import { describe, expect, it } from "vitest";
import type { GameSpec } from "@gen/spec";
import { FIXTURES } from "@gen/spec/fixtures";
import { buildWorld } from "@gen/worldgen";
import { playStage, type Played } from "../../scripts/play";
import { stageReport } from "../../scripts/report";

function played(spec: GameSpec): Played {
  return { spec, world: buildWorld(spec, spec.meta.seed), seed: spec.meta.seed, balance: {} };
}

describe("the repro command on a fixture game", () => {
  it("plays one stage from a given tile, by knowledge and by the guide alone", () => {
    const g = played(FIXTURES.top_lanternfox!);
    const ask = { quest: "the_route", stage: 1, at: { area: "lowmarsh", x: 31, y: 37 } };
    const out = playStage(g, ask);
    if (!out.ok) throw new Error(out.why);
    expect(out.run.bot.finished).toBe(true);
    expect(out.run.guided?.finished).toBe(true);
    expect(out.run.moved).toContain("tile 31,37 in lowmarsh");
    const text = stageReport(g.spec, g.world, ask, out.run).join("\n");
    expect(text).toMatch(/RESULT: the bot finished the stage in/);
    expect(text).toMatch(/after 0 s: ".+" at tile/);
  });

  it("says so when the target is not in the world: the bot does not finish", () => {
    const g = played(FIXTURES.top_lanternfox!);
    for (const a of Object.values(g.world.areas)) a.spawns = a.spawns.filter((s) => s.ref !== "baker_fen");
    const out = playStage(g, { quest: "the_route", stage: 1, seconds: 20 });
    if (!out.ok) throw new Error(out.why);
    expect(out.run.bot.finished).toBe(false);
    expect(out.run.bot.stuck).not.toBe("");
  });

  it("refuses a quest, stage or area the game does not have", () => {
    const g = played(FIXTURES.top_lanternfox!);
    expect(() => playStage(g, { quest: "nope", stage: 0 })).toThrow(/no quest/);
    expect(() => playStage(g, { quest: "the_route", stage: 40 })).toThrow(/stages 0 to/);
    expect(() => playStage(g, { quest: "the_route", stage: 1, at: { area: "nope", x: 1, y: 1 } })).toThrow(/no area/);
  });
});
