/**
 * Study issue #52, follow-up: Tick Tock Climb's owl is decided by the owlets it summons and the shield they hold.
 * At relaxed, with every multiplier at its floor, the newcomer still rarely wins at the first try: verify refuses it
 * (human.boss_floor_hard) and the ladder's first answer is the summon step, before the boss's tiers and before any
 * place is cut. Real verification, no model calls (the ladder's rung-1 choice and fixes are pure).
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { HUMAN_PASS, parseSpec, type Difficulty, type GameSpec, type VerifyReport } from "@gen/spec";
import { verify } from "@gen/verify";
import { blocking, bossFirst, bossFix, bossRound, layoutFix, openFix, spineFix, summonFix, trimFix, verdict, type Fix } from "./fixes";

const raw = JSON.parse(readFileSync(new URL("../../../verify/src/dynamic/human/fixtures/clockwork-mouse.a.json", import.meta.url), "utf8")) as { spec: unknown };
const REF = "brass_owl";
const at = (spec: GameSpec, d: Difficulty): GameSpec => ({ ...structuredClone(spec), meta: { ...spec.meta, difficulty: d } });
const run = async (spec: GameSpec): Promise<VerifyReport> => (await verify(spec)).report;
/** The brief's checklist (a design goal, never blocking) aside. */
const blockers = (r: VerifyReport) => blocking(r).map((i) => i.code);

describe("a boss fight multipliers cannot ease (Tick Tock Climb at relaxed)", () => {
  const written = parseSpec(raw.spec);
  let first: VerifyReport;
  let repaired: GameSpec;

  it("is refused with the floor finding, and the ladder answers it with the summon step alone", async () => {
    first = await run(at(written, "relaxed"));
    expect(blockers(first)).toContain("human.boss_floor_hard");
    expect(verdict(first).pass).toBe(false);
    const fixes = bossRound(written, blocking(first), []);
    expect(fixes.map((f) => f.name)).toEqual([`summons:${REF}`]);
    const out = fixes[0]!.apply(at(written, "relaxed"));
    expect(out.changes.join(" ")).toMatch(/no longer summons/);
    // Nothing else moved: the places and the boss's own tiers are as written.
    expect(out.spec.regions).toEqual(at(written, "relaxed").regions);
    expect(out.spec.bosses[0]!.toughness).toBe(written.bosses[0]!.toughness);
    repaired = out.spec;
  }, 300_000);

  it("the simplification ladder, for the same finding, takes the summons before the boss's tiers and both before any cut", () => {
    const steps = [trimFix, openFix, layoutFix, { name: "softer", apply: bossFix().apply } as Fix, summonFix(), spineFix(false)].map((fix) => ({ fix }));
    expect(bossFirst(steps, blocking(first)).map((t) => t.fix.name).slice(0, 2)).toEqual(["summons", "softer"]);
  });

  it("repaired, passes at every difficulty, in order: relaxed and standard won at the first try at least as often as tough, usual tries not falling", async () => {
    const res: Record<string, { first: number; tries: number }> = {};
    for (const d of ["relaxed", "standard", "tough"] as const) {
      const r = await run(at(repaired, d));
      expect(blockers(r), d).toEqual([]);
      const boss = r.human!.bosses.find((b) => b.ref === REF)!;
      expect(boss.verdict, d).toBe("ok");
      // Each inside its own difficulty's first-try range (standard's has no upper end on purpose).
      expect(boss.firstTryShare, d).toBeGreaterThanOrEqual(HUMAN_PASS[d].firstTry[0]);
      expect(boss.firstTryShare, d).toBeLessThanOrEqual(HUMAN_PASS[d].firstTry[1]);
      res[d] = { first: boss.firstTryShare, tries: boss.tries };
    }
    expect(res.relaxed!.first).toBeGreaterThanOrEqual(res.tough!.first);
    expect(res.standard!.first).toBeGreaterThanOrEqual(res.tough!.first);
    expect(res.relaxed!.tries).toBeLessThanOrEqual(res.tough!.tries);
    expect(res.standard!.tries).toBeLessThanOrEqual(res.tough!.tries);
  }, 600_000);
});
