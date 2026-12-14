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
});
