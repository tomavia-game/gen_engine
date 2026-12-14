/**
 * Study issue #52, follow-up: a fight multipliers cannot ease (human.boss_floor_hard) is answered by the ladder with the
 * summon step first, before the boss's tiers and before any place is cut. Real verification, no model calls (the
 * ladder's rung-1 choice and fixes are pure).
 *
 * Code review 5 (M5): this used Tick Tock Climb at relaxed as its floor finding, but there only the owl's summons were at
 * their floor (its own health and damage at x0.64 and x0.26), so "multipliers cannot ease it further" was false. The
 * finding now comes from a fight no multiplier can make winnable (verify's fixtures/unbeatable.json: a rule takes the
 * player's health when the boss enters its second phase, and that phase summons). Tick Tock Climb keeps the second half:
 * with the summon step applied it passes at every difficulty, in order.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { HUMAN_PASS, parseSpec, type Difficulty, type GameSpec, type VerifyReport } from "@gen/spec";
import { verify } from "@gen/verify";
import { blocking, bossFirst, bossFix, bossRound, layoutFix, openFix, spineFix, summonFix, trimFix, verdict, type Fix } from "./fixes";

const fixture = (name: string) => JSON.parse(readFileSync(new URL(`../../../verify/src/dynamic/human/fixtures/${name}`, import.meta.url), "utf8")) as { spec: unknown };
const REF = "brass_owl";
const at = (spec: GameSpec, d: Difficulty): GameSpec => ({ ...structuredClone(spec), meta: { ...spec.meta, difficulty: d } });
const run = async (spec: GameSpec): Promise<VerifyReport> => (await verify(spec)).report;
/** The brief's checklist (a design goal, never blocking) aside. */
const blockers = (r: VerifyReport) => blocking(r).map((i) => i.code);

describe("a boss fight multipliers cannot ease", () => {
  const written = parseSpec(fixture("unbeatable.json").spec);
  let first: VerifyReport;

  it("is refused with the floor finding, and the ladder answers it with the summon step alone", async () => {
    first = await run(written);
    expect(blockers(first)).toContain("human.boss_floor_hard");
    expect(verdict(first).pass).toBe(false);
    const fixes = bossRound(written, blocking(first), []);
    expect(fixes.map((f) => f.name)).toEqual(["summons:rime_warden"]);
    const out = fixes[0]!.apply(written);
    expect(out.changes.join(" ")).toMatch(/no longer summons/);
    // Nothing else moved: the places and the boss's own tiers are as written.
    expect(out.spec.regions).toEqual(written.regions);
    expect(out.spec.bosses[0]!.toughness).toBe(written.bosses[0]!.toughness);
  }, 300_000);

  it("the simplification ladder, for the same finding, takes the summons before the boss's tiers and both before any cut", () => {
    const steps = [trimFix, openFix, layoutFix, { name: "softer", apply: bossFix().apply } as Fix, summonFix(), spineFix(false)].map((fix) => ({ fix }));
    expect(bossFirst(steps, blocking(first)).map((t) => t.fix.name).slice(0, 2)).toEqual(["summons", "softer"]);
  });
});

describe("Tick Tock Climb with the summon step (study issue #52)", () => {
  const written = parseSpec(fixture("clockwork-mouse.a.json").spec);
  const repaired = summonFix([REF]).apply(at(written, "relaxed")).spec;

  it("repaired, passes at every difficulty, in order: relaxed and standard won at the first try at least as often as tough, usual tries not falling", async () => {
    const res: Record<string, { first: number; tries: number }> = {};
    for (const d of ["relaxed", "standard", "tough"] as const) {
      const r = await run(at(repaired, d));
      expect(blockers(r), d).toEqual([]);
      const boss = r.human!.bosses.find((b) => b.ref === REF)!;
      expect(boss.verdict, d).toBe("ok");
      // Not short of its own difficulty's first-try range. (At tough the owl without its summons sits on a knife edge:
      // a little more damage than steering keeps loses every seed, so the result may lean easy above the range's upper
      // end; review 5 moved it there by freeing the health step, see the stream doc.)
      expect(boss.firstTryShare, d).toBeGreaterThanOrEqual(HUMAN_PASS[d].firstTry[0]);
      res[d] = { first: boss.firstTryShare, tries: boss.tries };
    }
    expect(res.relaxed!.first).toBeGreaterThanOrEqual(res.tough!.first);
    expect(res.standard!.first).toBeGreaterThanOrEqual(res.tough!.first);
    expect(res.relaxed!.tries).toBeLessThanOrEqual(res.tough!.tries);
    expect(res.standard!.tries).toBeLessThanOrEqual(res.tough!.tries);
  }, 600_000);
});
