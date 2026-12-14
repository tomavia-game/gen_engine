/**
 * Study round A, finding 6 (docs/study/2026-12-14/clockwork-mouse.md, clockwork-mouse-04): a game made as
 * "tough" had its boss auto-balanced to health x0.38 and damage x0.13, because balance had one target for
 * every difficulty (a fight the mid-skill bot wins in 40 to 120 s losing 30 to 70% of its health). The other
 * side of the Bit Bounce boss: there balance made a standard game unbeatable, here it made a tough game gentle.
 *
 * Balance now aims at the chosen difficulty's window with that difficulty's player: a tough game is one its
 * practised player usually does not win at the first try.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { HUMAN_PASS, parseSpec, type Difficulty, type VerifyReport } from "@gen/spec";
import { verify } from "../../pipeline";
import { checkBossFight } from "./check";

const raw = JSON.parse(readFileSync(new URL("./fixtures/clockwork-mouse.a.json", import.meta.url), "utf8")) as { spec: unknown; balance: Record<string, number> };
const REF = "brass_owl";
const pass = HUMAN_PASS.tough;

/** One verification per difficulty, shared by the tests below. */
const made = new Map<Difficulty, Promise<VerifyReport>>();
function at(d: Difficulty): Promise<VerifyReport> {
  if (!made.has(d)) {
    const spec = parseSpec(raw.spec);
    spec.meta.difficulty = d;
    made.set(d, verify(spec).then((r) => r.report));
  }
  return made.get(d)!;
}

describe("a game made as tough (Tick Tock Climb, study round A)", () => {
  it("was shipped with its boss's damage cut to an eighth", () => {
    expect(parseSpec(raw.spec).meta.difficulty).toBe("tough");
    expect(raw.balance[`${REF}.damage`]).toBeLessThan(0.2);
  });

  it("as shipped, is measured with the practised profile, the tough game's own player", () => {
    const old = checkBossFight(parseSpec(raw.spec), REF, raw.balance);
    expect(old.measured).toBe(true);
    expect(old.profile).toBe("practised");
    expect(old.result!.verdict).not.toBe("hard");
  }, 120_000);

  it("verified again, is a fight the practised profile wins, but usually not at the first try, at well over the old damage", async () => {
    const report = await at("tough");
    const boss = report.human!.bosses.find((b) => b.ref === REF)!;
    expect(report.human!.profile).toBe("practised");
    expect(boss.verdict).toBe("ok");
    expect(boss.wonShare).toBeGreaterThanOrEqual(pass.winShare);
    expect(boss.firstTryShare).toBeLessThanOrEqual(pass.firstTry[1]);
    expect(boss.tries).toBeGreaterThanOrEqual(2);
    expect(boss.tries).toBeLessThanOrEqual(pass.tries[1]);
    expect(report.balance[`${REF}.damage`] ?? 1).toBeGreaterThan(raw.balance[`${REF}.damage`]! * 2);
  }, 180_000);
});

/**
 * Study issue #52: much of this fight's damage and length is the owlets the owl summons (a shield they hold up, and
 * flyers whose contact damage the boss's own multiplier never reached after a stagger). Steering the boss alone shrank
 * it to health x0.4 at every difficulty. With the damage split by who dealt it and a boss-scoped key for its summons
 * (`brass_owl.minions`), the owl keeps clearly more of its health and the difficulties stay in order.
 */
describe("a boss whose summons do much of the damage (Tick Tock Climb, study issue #52)", () => {
  it("is balanced at each difficulty without shrinking the boss to health x0.4, and relaxed stays the easiest", async () => {
    const res: Record<string, { hp: number; first: number; tries: number }> = {};
    for (const d of ["relaxed", "standard", "tough"] as const) {
      const report = await at(d);
      const boss = report.human!.bosses.find((b) => b.ref === REF)!;
      expect(boss.verdict, d).toBe("ok");
      expect(boss.addsShare, d).toBeGreaterThan(0);
      const hp = report.balance[`${REF}.hp`] ?? 1;
      // Before: x0.4 (the floor) at all three. Above the floor is the claim; how far depends on the sim's fights.
      expect(hp, d).toBeGreaterThan(0.4);
      res[d] = { hp, first: boss.firstTryShare, tries: boss.tries };
    }
    expect(res.relaxed!.first).toBeGreaterThanOrEqual(res.standard!.first);
    expect(res.standard!.first).toBeGreaterThanOrEqual(res.tough!.first);
    expect(res.relaxed!.tries).toBeLessThanOrEqual(res.tough!.tries);
  }, 400_000);

  it("softens the summons through the boss's own key where they deal much of the damage", async () => {
    const report = await at("relaxed");
    expect(report.balance[`${REF}.minions`]).toBeLessThan(1);
    expect(report.balance["owlet.damage"]).toBeUndefined();
  }, 400_000);
});
