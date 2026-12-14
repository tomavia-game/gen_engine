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

  it("verified again as tough, is not passed off as a tough fight quietly: its multipliers end at their floor and verify says so", async () => {
    const report = await at("tough");
    const boss = report.human!.bosses.find((b) => b.ref === REF)!;
    expect(report.human!.profile).toBe("practised");
    expect(boss.wonShare).toBeGreaterThanOrEqual(pass.winShare);
    // The owlets the owl summons deal much of the damage; no multiplier makes this the tough fight it was asked to be.
    expect(boss.addsShare).toBeGreaterThan(0);
    const floor = report.issues.find((i) => i.code === "human.boss_floor" || i.code === "human.boss_floor_hard");
    expect(floor?.hint).toMatch(/summon/);
    expect(report.balance[`${REF}.damage`] ?? 1).toBeGreaterThan(raw.balance[`${REF}.damage`]!);
  }, 180_000);
});

/**
 * Study issue #52: much of this fight's damage and length is the owlets the owl summons (a shield they hold up, and
 * flyers whose contact damage the boss's own multiplier never reached after a stagger). Steering the boss alone shrank
 * it to health x0.4 at every difficulty. With the damage split by who dealt it and a boss-scoped key for its summons
 * (`brass_owl.minions`), the owl keeps clearly more of its health and the difficulties stay in order.
 */
describe("a boss whose summons do much of the damage (Tick Tock Climb, study issue #52)", () => {
  // The other half, the game repaired by the ladder's summon step and then in order across the difficulties, is in
  // packages/pipeline/src/stages/floor.test.ts (verify cannot import the pipeline's fixes).
  it("as written, is refused at relaxed: at the floor of its multipliers the newcomer still rarely wins at the first try", async () => {
    const report = await at("relaxed");
    const boss = report.human!.bosses.find((b) => b.ref === REF)!;
    const floor = report.issues.find((i) => i.code === "human.boss_floor_hard");
    expect(floor?.severity).toBe("error");
    expect(floor?.hint).toMatch(/summon/);
    expect(boss.firstTryShare).toBeLessThan(HUMAN_PASS.relaxed.firstTry[0]);
    expect(boss.verdict).toBe("hard");
  }, 400_000);

  it("softens the summons through the boss's own key where they deal much of the damage", async () => {
    const report = await at("relaxed");
    expect(report.balance[`${REF}.minions`]).toBeLessThan(1);
    expect(report.balance["owlet.damage"]).toBeUndefined();
  }, 400_000);
});
