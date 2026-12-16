/**
 * Wave 4 follow-up: stored games verified again at tough (the difficulty table in docs/feedback/streams/g-wave4.md).
 * - sunken-library: the mid bot kept falling to the Great Blot until "no progress for 90s": a loss at that boss, not a
 *   softlock of the way. It is reported as playtest.lost (balance and the human stage take the fight) and the human
 *   stage runs, so the ladder answers it at the fight, not with new world seeds.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseSpec } from "@gen/spec";
import { HUMAN } from "@gen/spec";
import { buildWorld } from "@gen/worldgen";
import { verify } from "../../pipeline";
import { runStatic } from "../../static";
import { endedAtBoss, playthrough } from "../playtest";
import { planHints, playCap } from "../shared";
import { Human } from "./human";
import { TEMPER } from "./fight";

const at = (g: string) => {
  const spec = parseSpec(JSON.parse(readFileSync(new URL(`../../../../../docs/study/2026-12-16/bundles/${g}.json`, import.meta.url), "utf8")).spec);
  spec.meta.difficulty = "tough";
  return spec;
};

describe("a run stuck in a boss fight is lost at that boss", () => {
  it("only a softlock or timeout while defeating a boss it fought and did not beat", () => {
    const r = (outcome: string, objective: string, won = false) => ({ outcome, bossFights: { blot: { won } }, stuck: { objective } });
    expect(endedAtBoss(r("softlock", "q stage 6: Defeat The Blot: defeat blot"))).toBe(true);
    expect(endedAtBoss(r("timeout", "q stage 6: Defeat The Blot: defeat blot"))).toBe(true);
    expect(endedAtBoss(r("softlock", "q stage 6: Defeat The Blot: defeat blot", true))).toBe(false);
    expect(endedAtBoss(r("softlock", "q stage 2: Reach the cellar: reach blot_pool"))).toBe(false);
    expect(endedAtBoss(r("softlock", "q stage 6: defeat blot_guard"))).toBe(false);
    expect(endedAtBoss(r("lost", ""))).toBe(true);
  });

  it("sunken-library at tough: no softlock at the Blot, and the human stage measures the fight", async () => {
    // (With the bot walking round the pillar, c30eee85, the mid bot no longer sticks at the Blot at all; a loss there,
    // if one comes, is playtest.lost naming the boss, never a softlock of the way.)
    const { report } = await verify(at("sunken-library"));
    expect(report.issues.some((i) => i.code === "playtest.softlock")).toBe(false);
    const lost = report.issues.find((i) => i.code === "playtest.lost");
    if (lost) expect(lost.message).toContain("the_great_blot");
    expect(report.human?.bosses.map((b) => b.ref)).toEqual(["the_great_blot"]);
  }, 600_000);
});

describe("a pillar between the bot and a boss that waits at home (sunken-library at tough)", () => {
  // The practised player's whole run stuck beside the Great Blot for 90 s in its second phase: the boss idled at home,
  // a pillar stood on the straight line between them, and the fight's steering walked into the pillar for ever (the
  // "blocked by flag blot_cellar_seal_2, key black_key" note was stale: every gate was open). Now a fight whose straight
  // line to the target is walled walks the planned path instead (CombatOut.detour).
  it("the practised player finishes the whole game", async () => {
    const { spec, report } = await verify(at("sunken-library"));
    const st = runStatic(spec, {});
    const seed = st.spec.meta.seed;
    const p = HUMAN.practised;
    const { run } = playthrough(st.spec, buildWorld(st.spec, seed), { seed, skill: TEMPER[p.id], balance: report.balance, hints: planHints({ static: st }), human: new Human(p, seed), maxSeconds: playCap(st.spec) * p.timeFactor, maxBossAttempts: p.bossTries });
    expect(run.result.outcome, JSON.stringify(run.result.stuck ?? {})).toBe("won");
    expect(run.result.bossFights.the_great_blot?.won).toBe(true);
  }, 900_000);
});

