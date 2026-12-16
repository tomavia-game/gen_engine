/**
 * Wave 4 follow-up: stored games verified again at tough (the difficulty table in docs/feedback/streams/g-wave4.md).
 * - sunken-library: the mid bot kept falling to the Great Blot until "no progress for 90s": a loss at that boss, not a
 *   softlock of the way. It is reported as playtest.lost (balance and the human stage take the fight) and the human
 *   stage runs, so the ladder answers it at the fight, not with new world seeds.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseSpec } from "@gen/spec";
import { verify } from "../../pipeline";
import { endedAtBoss } from "../playtest";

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

  it("sunken-library at tough: playtest.lost at the Blot, not a softlock, and the human stage measures the fight", async () => {
    const { report } = await verify(at("sunken-library"));
    expect(report.issues.some((i) => i.code === "playtest.softlock")).toBe(false);
    expect(report.issues.find((i) => i.code === "playtest.lost")!.message).toContain("it kept falling to boss the_great_blot");
    expect(report.human?.bosses.map((b) => b.ref)).toEqual(["the_great_blot"]);
  }, 600_000);
});

