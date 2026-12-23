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
