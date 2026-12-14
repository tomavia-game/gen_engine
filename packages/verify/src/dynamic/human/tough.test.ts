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
import { HUMAN_PASS, parseSpec } from "@gen/spec";
import { verify } from "../../pipeline";
import { checkBossFight } from "./check";

const raw = JSON.parse(readFileSync(new URL("./fixtures/clockwork-mouse.a.json", import.meta.url), "utf8")) as { spec: unknown; balance: Record<string, number> };
const REF = "brass_owl";
const pass = HUMAN_PASS.tough;

describe("a game made as tough (Tick Tock Climb, study round A)", () => {
  it("was shipped with its boss's damage cut to an eighth", () => {
    expect(parseSpec(raw.spec).meta.difficulty).toBe("tough");
    expect(raw.balance[`${REF}.damage`]).toBeLessThan(0.2);
  });

  it("as shipped, leans easy for a tough game: the practised profile wins at the first try on most seeds", () => {
    const old = checkBossFight(parseSpec(raw.spec), REF, raw.balance);
    expect(old.measured).toBe(true);
    expect(old.profile).toBe("practised");
    expect(old.result!.firstTryShare).toBeGreaterThan(pass.firstTry[1]);
  }, 120_000);

  it("verified again, is a fight the practised profile wins, but usually not at the first try, at well over the old damage", async () => {
    const { report } = await verify(parseSpec(raw.spec));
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
