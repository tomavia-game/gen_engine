/**
 * Code review 5, B1 follow-up (stream L's evidence run, a job that failed 15 times): a scarecrow arena whose boss wakes
 * only after the last of twelve waves (#68). The main run's boss start is taken when the Stag wakes, but an injection
 * carries no wave state, so every try of the human stage replayed the waves, ran into its time cap with the Stag asleep
 * at full health, and was counted as a lost fight: human.boss_hard. Now a try starts at the fight (stream L's bot.ts
 * records a held boss's start with the sim's `bossPhase` injection), and a try that never fights the boss is cut, not
 * lost (fight.ts `idle`, steer.test.ts).
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { HUMAN, HUMAN_PASS, parseSpec } from "@gen/spec";
import { buildWorld } from "@gen/worldgen";
import { runStatic } from "../../static";
import { verify } from "../../pipeline";
import { playthrough } from "../playtest";
import { planHints } from "../shared";
import { humanFight } from "./fight";

// The fixture is stream L's (held-boss.test.ts): the spec itself.
const raw = { spec: JSON.parse(readFileSync(new URL("./fixtures/scarecrow-arena.json", import.meta.url), "utf8")) as unknown };
const REF = "harvest_moon_stag";

describe("a boss that wakes only after its arena's waves (the scarecrow arena)", () => {
  it("is fought from the moment it wakes: every try meets the Stag", () => {
    const st = runStatic(parseSpec(raw.spec), {});
    const spec = st.spec;
    const seed = spec.meta.seed;
    const world = buildWorld(spec, seed);
    const hints = planHints({ static: st });
    const main = playthrough(spec, world, { seed, hints });
    const at = main.bot.bossStarts.find((s) => s.ref === REF)!;
    // The run met the Stag only after the waves.
    expect(at.seconds).toBeGreaterThan(60);
    for (let i = 0; i < 3; i++) {
      const f = humanFight(spec, world, REF, at.at, {}, HUMAN.average, seed * 31 + i, hints, { tries: 2, cap: HUMAN_PASS.standard.seconds[1] * 2, minutesPlayed: 3 });
      expect(f.cut).toBeUndefined();
      for (const a of f.attempts) {
        expect(a.idle).toBeUndefined();
        // Short of a whole wave run: the try began at the fight.
        expect(a.seconds).toBeLessThan(120);
      }
      expect(f.attempts.some((a) => a.won || a.bossLeftPct < 100)).toBe(true);
    }
  }, 300_000);

  it("is judged on real fights in verification, never too hard from tries in which it never fought", async () => {
    const { report } = await verify(parseSpec(raw.spec));
    const boss = report.human!.bosses.find((b) => b.ref === REF)!;
    expect(boss.judged).toBeGreaterThan(0);
    expect(boss.tries).toBeGreaterThan(0);
    expect(report.issues.some((i) => i.code === "human.boss_hard")).toBe(false);
    expect(report.issues.some((i) => /before harvest_moon_stag was ever fought/.test(i.message))).toBe(false);
  }, 300_000);
});
