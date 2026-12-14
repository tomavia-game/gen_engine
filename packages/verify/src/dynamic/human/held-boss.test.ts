/**
 * Stream L's evidence run (run 49380691616): the scarecrow arena failed after 15 full runs on
 * human.boss_hard ("the average profile won 0% ... even at health x0.4 and damage x0.7") although
 * every playtest won. Since #68 the Harvest Moon Stag is held back until the arena's last wave. The
 * fight's starting situation (Bot.bossStarts, a snapshot) carries no wave memory, so every fight
 * recreated from it (the human stage, auto-balance, the boss re-check) ran all twelve waves again
 * and never met the boss: the profile "lost" a fight that never began, and lowering the boss changed
 * nothing. The fixture is the game as compiled from the record's sections (its one protected name
 * written as the text pass left it).
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { HUMAN, parseSpec } from "@gen/spec";
import { buildWorld } from "@gen/worldgen";
import { verify } from "../../pipeline";
import { playthrough } from "../playtest";
import { humanAttempt } from "./fight";
import { Human } from "./human";

const spec = parseSpec(JSON.parse(readFileSync(new URL("./fixtures/scarecrow-arena.json", import.meta.url), "utf8")));
const REF = "harvest_moon_stag";

describe("a boss held back until the last wave is fought where it appears (scarecrow arena)", () => {
  it("the fight's starting situation brings the boss in, and a person's attempt meets it", () => {
    const seed = spec.meta.seed;
    const world = buildWorld(spec, seed);
    const { bot, run } = playthrough(spec, world, { seed, hints: { flags: new Set(), steps: [] } });
    expect(run.result.outcome).toBe("won");
    const start = bot.bossStarts.find((b) => b.ref === REF)!;
    expect(start.at.bossPhase).toEqual({ ref: REF, phase: 0 });
    const a = humanAttempt(spec, world, REF, start.at, {}, new Human(HUMAN.average, seed), seed, { flags: new Set(), steps: [] }, { cap: 120 });
    // Before: no boss within the cap (the waves ran again), so the attempt lasted the whole cap with the boss untouched.
    expect(a.seconds).toBeLessThan(120);
    expect(a.won || a.bossLeftPct < 100).toBe(true);
  }, 120_000);

  it("the game verifies: the average profile beats the Stag, and the survive stage's replay completes", async () => {
    const { report } = await verify(spec, { seeds: [spec.meta.seed] });
    const codes = report.issues.filter((i) => i.severity === "error").map((i) => i.code);
    expect(codes).not.toContain("human.boss_hard");
    expect(codes).not.toContain("inject.quest_stage");
    expect(report.human?.bosses.find((b) => b.ref === REF)?.verdict).toBe("ok");
    expect(report.ok).toBe(true);
  }, 300_000);
});
