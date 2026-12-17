/**
 * The time cap of a stage replayed from an injected snapshot (inject.quest_stage) comes from the stage
 * (stream L's evidence run 49380691616: the scarecrow arena's "Survive 12 waves in the Pumpkin Field"
 * ran out of a flat 150 s cap every run, though the whole run passed it in about 305 s).
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseSpec } from "@gen/spec";
import { buildWorld } from "@gen/worldgen";
import { checkStages, INJECT_LIMITS, stageCap, WAVE_BREAK_ALLOWANCE } from "./inject";
import { playthrough } from "./playtest";

const spec = parseSpec(JSON.parse(readFileSync(new URL("./human/fixtures/scarecrow-arena.json", import.meta.url), "utf8")));

describe("a replayed stage's time cap", () => {
  it("a replayed stage's time cap comes from the stage: its waves, or a defend stage's seconds", () => {
    const st = spec.quests[0]!.stages;
    expect(st[1]!.objective).toMatchObject({ type: "survive", n: 12 });
    // Twelve 45 s waves, each with its break, on top of the fixed cap: no longer a flat 150 s.
    expect(stageCap(spec, st[1]!.objective)).toBe(INJECT_LIMITS.stageSeconds + 12 * (45 + WAVE_BREAK_ALLOWANCE));
    expect(stageCap(spec, { type: "survive", ref: "", n: 3 })).toBe(INJECT_LIMITS.stageSeconds + 3 * (45 + WAVE_BREAK_ALLOWANCE));
    expect(stageCap(spec, { type: "defend", ref: "great_pumpkin", n: 60 })).toBe(INJECT_LIMITS.stageSeconds + 120);
    // A game without waves: a survive stage's n is seconds.
    const calm = structuredClone(spec);
    for (const r of calm.regions) delete (r as { waves?: unknown }).waves;
    expect(stageCap(calm, { type: "survive", ref: "", n: 90 })).toBe(INJECT_LIMITS.stageSeconds + 90);
    expect(stageCap(spec, st[0]!.objective)).toBe(INJECT_LIMITS.stageSeconds);
  });

  it("a stage that ends with a boss down gets the boss checks' time on top (GitHub #271)", () => {
    const boss = spec.bosses[0]!;
    expect(stageCap(spec, { type: "defeat", ref: boss.id, n: 1 })).toBe(INJECT_LIMITS.stageSeconds + INJECT_LIMITS.bossSeconds);
    // An ordinary enemy to defeat is no boss fight.
    expect(stageCap(spec, { type: "defeat", ref: spec.enemies[0]!.id, n: 3 })).toBe(INJECT_LIMITS.stageSeconds);
  });

  it("the scarecrow arena's survive stage, replayed from where the whole run began it, completes", () => {
    const seed = spec.meta.seed;
    const world = buildWorld(spec, seed);
    const hints = { flags: new Set<string>(), steps: [] };
    const { bot, run } = playthrough(spec, world, { seed, hints });
    expect(run.result.outcome).toBe("won");
    const starts = bot.stageStarts.filter((s) => s.quest === "save_the_field" && s.stage === 1);
    expect(starts.length).toBe(1);
    const r = checkStages(spec, world, seed, hints, starts);
    expect(r.checks).toMatchObject([{ kind: "stage", pass: true }]);
  }, 120_000);
});
