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
import { HUMAN_ADDS, HUMAN_PASS, HUMAN_STEER, parseSpec, type Difficulty, type VerifyReport } from "@gen/spec";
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

  it("verified again as tough, is not passed off as a tough fight quietly: inside the tough window, or a floor finding says what decides it", async () => {
    const report = await at("tough");
    const boss = report.human!.bosses.find((b) => b.ref === REF)!;
    expect(report.human!.profile).toBe("practised");
    // The owlets the owl summons deal part of the damage.
    expect(boss.addsShare).toBeGreaterThan(0);
    // No longer the eighth of its damage it shipped with.
    expect(report.balance[`${REF}.damage`] ?? 1).toBeGreaterThan(raw.balance[`${REF}.damage`]!);
    const floor = report.issues.find((i) => i.code === "human.boss_floor" || i.code === "human.boss_floor_hard");
    if (floor) expect(floor.hint).toMatch(/summon/);
    else {
      // A tough fight: usually won, and not at the first try on most seeds.
      expect(boss.verdict).toBe("ok");
      expect(boss.wonShare).toBeGreaterThanOrEqual(pass.winShare);
      expect(boss.firstTryShare).toBeLessThanOrEqual(pass.firstTry[1]);
    }
  }, 180_000);
});

/**
 * Study issue #52: much of this fight's damage and length is the owlets the owl summons (a shield they hold up, and
 * flyers whose contact damage the boss's own multiplier never reached after a stagger). Steering the boss alone shrank
 * it to health x0.4 at every difficulty. With the damage split by who dealt it and a boss-scoped key for its summons
 * (`brass_owl.minions`), the summons are softened where they deal much of the damage.
 *
 * Code review 5 (M5): this test used to expect `human.boss_floor_hard` at relaxed, with only the summons at their floor
 * and the owl's own health and damage well above theirs (x0.64, x0.26): the message's "multipliers cannot ease it
 * further" was false. A floor finding now needs the owl's own health AND damage at their floors; and (B1) the cap on
 * the health step holds only while the summons deal much of the damage, which a newcomer's early losses (before the
 * summoning phase) do not show. What is asserted is what holds on any tree.
 */
describe("a boss whose summons do much of the damage (Tick Tock Climb, study issue #52)", () => {
  // The other half, the ladder's summon step on a floor finding, is in packages/pipeline/src/stages/floor.test.ts.
  for (const d of ["relaxed", "standard"] as const) {
    it(`at ${d}, says "multipliers cannot ease it" only with the owl's own health and damage at their floors, and never "too hard" short of them`, async () => {
      const report = await at(d);
      const boss = report.human!.bosses.find((b) => b.ref === REF)!;
      const floorHard = report.issues.find((i) => i.code === "human.boss_floor_hard");
      if (floorHard) {
        expect(floorHard.severity).toBe("error");
        expect(report.balance[`${REF}.hp`]).toBe(HUMAN_STEER.hp[0]);
        expect(report.balance[`${REF}.damage`]).toBe(HUMAN_STEER.damage[0]);
      }
      if (boss.verdict === "hard") expect(floorHard).toBeDefined();
      expect(report.issues.some((i) => i.code === "human.boss_hard")).toBe(false);
    }, 400_000);
  }

  it("softens the summons through the boss's own key where they deal much of the damage", async () => {
    const report = await at("standard");
    const boss = report.human!.bosses.find((b) => b.ref === REF)!;
    // The owlets are summons: the owl's own key reaches them, their enemy key is never written.
    expect(report.balance["owlet.damage"]).toBeUndefined();
    if ((boss.addsShare ?? 0) >= HUMAN_ADDS.share) expect(report.balance[`${REF}.minions`]).toBeLessThan(1);
  }, 400_000);
});
