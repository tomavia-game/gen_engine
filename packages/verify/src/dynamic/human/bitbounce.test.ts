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

  it("as shipped, fails the standard profile: an average player does not win within the tries measured", () => {
    const b = judgeBoss(REF, fights(raw.balance), pass, limit);
    expect(b.verdict).toBe("hard");
    expect(b.wonShare).toBeLessThan(pass.winShare);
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
    expect(h.line).toMatch(/^Playtested for a balanced game: our average player beat Metastable on the (first|second|third) try/);
    // The same fights, measured apart from the stage, with the multipliers it reported.
    const again = judgeBoss(REF, fights(report.balance), pass, limit);
    expect(again.verdict).toBe("ok");
  }, 120_000);

  it("checkBossFight gives the same answer to callers outside verify: fail as shipped, pass as written", () => {
    const spec = parseSpec(raw.spec);
    const shippedCheck = checkBossFight(spec, REF, raw.balance);
    expect(shippedCheck.measured).toBe(true);
    expect(shippedCheck.pass).toBe(false);
    expect(shippedCheck.result!.verdict).toBe("hard");
    const written = checkBossFight(spec, REF, {});
    expect(written.pass).toBe(true);
    expect(written.profile).toBe("average");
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

  it("judges the same fight differently for each difficulty: the shipped boss passes a relaxed game and fails a standard and a tough one", () => {
    const at = (d: "relaxed" | "standard" | "tough") => {
      const spec = parseSpec(raw.spec);
      spec.meta.difficulty = d;
      return checkBossFight(spec, REF, raw.balance);
    };
    const [relaxed, standard, tough] = [at("relaxed"), at("standard"), at("tough")];
    expect([relaxed.profile, standard.profile, tough.profile]).toEqual(["newcomer", "average", "practised"]);
    // Relaxed also softens the game itself (DIFFICULTY_SETTING), which brings even the shipped boss within a newcomer's reach.
    expect(relaxed.result!.verdict).not.toBe("hard");
    expect(standard.result!.verdict).toBe("hard");
    // Tough hardens the game as well (more boss health and damage, less player health): beyond even the practised profile's window.
    expect(tough.result!.verdict).toBe("hard");
    expect(relaxed.result!.wonShare).toBeGreaterThan(standard.result!.wonShare);
  }, 180_000);
});
