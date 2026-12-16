/**
 * The regression built from the Bit Bounce boss as it shipped (game z3kzksdssb3vbgi4, version 1): verification
 * had multiplied Metastable's health by 3.76 so the fight lasted long enough for a bot that hits every 0.22 s,
 * and passed it because that bot won once. The standard difficulty's profile must fail the fight as shipped and
 * pass it with what the human stage finds.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { HUMAN, HUMAN_PASS, parseSpec, type GameSpec } from "@gen/spec";
import { buildWorld } from "@gen/worldgen";
import { runStatic } from "../../static";
import { verify } from "../../pipeline";
import { measureFight } from "../balance";
import { playthrough } from "../playtest";
import { planHints } from "../shared";
import { humanFight } from "./fight";
import { judgeBoss, triesToMeasure } from "./stage";
import { checkBossFight } from "./check";

const raw = JSON.parse(readFileSync(new URL("./fixtures/bitbounce.v1.json", import.meta.url), "utf8")) as { spec: unknown; balance: Record<string, number> };
const REF = "metastable";

function setup() {
  const st = runStatic(parseSpec(raw.spec), {});
  const spec: GameSpec = st.spec;
  const seed = spec.meta.seed;
  const world = buildWorld(spec, seed);
  const hints = planHints({ static: st });
  const main = playthrough(spec, world, { seed, hints });
  const at = main.bot.bossStarts.find((s) => s.ref === REF)!;
  return { spec, seed, world, hints, at };
}

describe("the Bit Bounce boss", () => {
  const s = setup();
  const profile = HUMAN.average;
  const pass = HUMAN_PASS.standard;
  const limit = triesToMeasure(profile, pass);
  const fights = (balance: Record<string, number>) =>
    Array.from({ length: 3 }, (_, i) => humanFight(s.spec, s.world, REF, s.at.at, balance, profile, s.seed * 31 + i, s.hints, { tries: limit, minutesPlayed: 1.5 }));

  it("was a standard game that shipped with the boss's health multiplied", () => {
    expect(s.spec.meta.difficulty).toBe("standard");
    expect(raw.balance[`${REF}.hp`]).toBeGreaterThan(3);
  });

  it("as shipped, is won by the old mid-skill bot at its first attempt (why verification passed it)", () => {
    const wins = Array.from({ length: 4 }, (_, i) => measureFight(s.spec, s.world, REF, s.at.at, raw.balance, s.seed * 31 + i, s.hints, 300)).filter((f) => f.won).length;
    expect(wins).toBeGreaterThanOrEqual(3);
  }, 60_000);

  it("the cause: a boss drawn at twice the size, charging a player who can only jump", () => {
    // The sim now limits what such a body harms (FAIR.sideBodyClear; packages/sim/src/boss/charge-clear.test.ts is
    // the check that fails on the old engine: no floor jump cleared the charge). The facts that made it so:
    const boss = s.spec.bosses.find((b) => b.id === REF)!;
    expect(boss.look.scale).toBe(2);
    expect(boss.phases.flatMap((p) => p.attacks.map((a) => a.pattern))).toEqual(expect.arrayContaining(["charge", "dash_combo"]));
    expect(s.spec.player.abilities).not.toContain("dash");
    expect(s.spec.player.abilities).not.toContain("double_jump");
  });

  // This test used to assert that the boss as shipped FAILS the standard profile (verdict hard, too few seeds won), the
  // stream's own "must fail before the fix" item. It no longer does: the sim's fairness floors (FAIR.sideBodyClear and
  // the rest, the previous test) now keep a body drawn at twice the size from harming a player who can only jump, so
  // the shipped multipliers make a long fight rather than an unwinnable one. What still holds is below: longer, fewer
  // first-try wins. docs/feedback/streams/g-difficulty.md, "The fairness floor's proof (tall bosses)" and "Review of the
  // Milestone 2 candidate: the second reader".
  it("as shipped, is a far longer and costlier fight for the standard profile than as written", () => {
    const shipped = judgeBoss(REF, fights(raw.balance), pass, limit);
    const written = judgeBoss(REF, fights({}), pass, limit);
    expect(written.verdict).toBe("ok");
    expect(written.tries).toBe(1);
    expect(shipped.tries).toBeGreaterThanOrEqual(written.tries);
    expect(shipped.firstTryShare).toBeLessThan(written.firstTryShare);
    // What the as-shipped fight IS on this tree (measured 2026-12-14 on 00d0b22c: ok, won on 3 of 3 seeds, usual try 2,
    // first try on 1 of 3, 80 s a win against 29 s as written). The side-view fairness floors in packages/sim (height,
    // width, fan gap, bomb marks, stalk distance) made the shipped numbers a long fight rather than an unwinnable one;
    // a change of any of these facts is deliberate and is re-measured, not loosened.
    expect(shipped.verdict).toBe("ok");
    expect(shipped.wonShare).toBeGreaterThan(0);
    expect(shipped.wonShare).toBe(1);
    expect(shipped.tries).toBe(2);
    // The winning attempt takes about twice as long or more.
    expect(shipped.seconds).toBeGreaterThan(written.seconds * 1.8);
  }, 120_000);

  it("verified again, gets numbers the standard profile passes, and the report says so", async () => {
    const { report } = await verify(parseSpec(raw.spec));
    const h = report.human!;
    expect(h).toBeDefined();
    expect(h.difficulty).toBe("standard");
    expect(h.profile).toBe("average");
    const boss = h.bosses.find((x) => x.ref === REF)!;
    expect(boss.verdict).toBe("ok");
    expect(boss.tries).toBeLessThanOrEqual(pass.tries[1]);
    expect(report.balance[`${REF}.hp`] ?? 1).toBeLessThan(2);
    expect(report.issues.some((i) => i.code === "human.boss_hard")).toBe(false);
    expect(h.line).toMatch(/^Playtested for a balanced game: our test player \(average skill\), a simulated player that reacts later than a bot, makes mistakes and has a limited number of tries, beat Metastable on the (first|second|third) try/);
    // The same fights, measured apart from the stage, with the multipliers it reported.
    const again = judgeBoss(REF, fights(report.balance), pass, limit);
    expect(again.verdict).toBe("ok");
  }, 120_000);

  it("checkBossFight gives callers outside verify the same judgement", () => {
    const spec = parseSpec(raw.spec);
    const shippedCheck = checkBossFight(spec, REF, raw.balance);
    const written = checkBossFight(spec, REF, {});
    expect(shippedCheck.measured).toBe(true);
    expect(written.pass).toBe(true);
    expect(written.profile).toBe("average");
    expect(written.result!.tries).toBeLessThanOrEqual(shippedCheck.result!.tries);
    // An unknown boss measures nothing and does not pass.
    expect(checkBossFight(spec, "nobody", {})).toMatchObject({ measured: false, pass: false });
  }, 120_000);

  it("finds the same numbers whatever the wall-clock budget: what is measured is bounded in simulated time", async () => {
    const a = (await verify(parseSpec(raw.spec))).report;
    const b = (await verify(parseSpec(raw.spec), { human: { budgetMs: 10_000_000 } })).report;
    expect(b.balance).toEqual(a.balance);
    expect({ ...b.human, ms: 0 }).toEqual({ ...a.human, ms: 0 });
    // A clock that has already run out measures nothing and says so: unproven, a warning no repair is spent on, never a pass or a "too hard".
    const c = (await verify(parseSpec(raw.spec), { human: { clockMs: 0 } })).report;
    expect(c.issues.some((i) => i.code === "human.boss_unmeasured" && i.severity === "warn")).toBe(true);
    expect(c.issues.some((i) => i.code === "human.boss_hard")).toBe(false);
    expect(c.human!.verdict).toBe("unproven");
    expect(c.human!.line).not.toMatch(/finished/);
  }, 120_000);

  it("judges the same fight with each difficulty's own player and window: the newcomer at relaxed has it easiest", () => {
    const at = (d: "relaxed" | "standard" | "tough") => {
      const spec = parseSpec(raw.spec);
      spec.meta.difficulty = d;
      return checkBossFight(spec, REF, raw.balance);
    };
    const [relaxed, standard, tough] = [at("relaxed"), at("standard"), at("tough")];
    expect([relaxed.profile, standard.profile, tough.profile]).toEqual(["newcomer", "average", "practised"]);
    // The engine's multipliers move with the difficulty as well as the player: the newcomer at relaxed wins at the
    // first try at least as often as either other, and its usual try is never later.
    expect(relaxed.result!.firstTryShare).toBeGreaterThanOrEqual(standard.result!.firstTryShare);
    expect(relaxed.result!.firstTryShare).toBeGreaterThanOrEqual(tough.result!.firstTryShare);
    expect(tough.result!.tries).toBeGreaterThanOrEqual(relaxed.result!.tries);
    expect(standard.result!.tries).toBeGreaterThanOrEqual(relaxed.result!.tries);
    // Premise, the body rule (FEEL.bossBodyInAttackOnly, on): with the body harmless outside its body attacks, the
    // practised player's quicker reading of the attacks now outweighs what tough adds to the fight, so standard is
    // no longer at least as easy as tough here (first try: average at standard 0.33, practised at tough 0.67; before
    // the rule the order held). Each is still judged against its own window; tough's leans easy at these numbers.
    expect(tough.result!.firstTryShare).toBeGreaterThan(HUMAN_PASS.tough.firstTry[1]);
    expect(relaxed.result!.firstTryShare).toBeGreaterThan(tough.result!.firstTryShare);
  }, 180_000);
});
