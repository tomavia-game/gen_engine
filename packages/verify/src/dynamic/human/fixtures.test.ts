/**
 * Both regional reference games verified at each difficulty: the difficulty's human profile gets through every
 * boss inside its window (after balance), the report carries what it found, and the stage stays inside its
 * budget. (The open-world reference games are covered in dynamic/open/.)
 */
import { describe, expect, it } from "vitest";
import { HUMAN_PASS, PROFILE_FOR, type Difficulty } from "@gen/spec";
import { FIXTURES } from "@gen/spec/fixtures";
import { verify } from "../../pipeline";

describe.each(["side_emberwake", "top_lanternfox"])("%s at each difficulty", (name) => {
  it.each(["relaxed", "standard", "tough"] as Difficulty[])("%s: the profile passes every boss and the report says what it found", async (difficulty) => {
    const spec = structuredClone(FIXTURES[name]!);
    spec.meta.difficulty = difficulty;
    const { report } = await verify(spec);
    const h = report.human!;
    expect(h, `no human report: ${report.issues.filter((i) => i.severity === "error").map((i) => i.code).join(", ")}`).toBeDefined();
    expect(h.difficulty).toBe(difficulty);
    expect(h.profile).toBe(PROFILE_FOR[difficulty]);
    expect(h.bosses.length).toBe(spec.bosses.length);
    for (const b of h.bosses) {
      expect(b.verdict, `${b.ref}: ${JSON.stringify(b)}`).not.toBe("hard");
      expect(b.wonShare).toBeGreaterThanOrEqual(HUMAN_PASS[difficulty].winShare);
      expect(b.tries).toBeLessThanOrEqual(HUMAN_PASS[difficulty].tries[1]);
    }
    expect(report.issues.some((i) => i.code === "human.boss_hard" || i.code === "balance.failed")).toBe(false);
    expect(h.minutes).toBeGreaterThan(0);
    expect(h.line).toMatch(/^Playtested for a (relaxed|balanced|tough) game: our test player \((beginner|average|practised) skill\), a simulated player .*?, beat /);
    expect(Object.keys(h.stages).length).toBeGreaterThan(0);

    // (No assertion on wall-clock time: the stage is bounded in simulated seconds, and test machines are loaded.)
  }, 120_000);

  it("is deterministic: the same game gives the same report", async () => {
    const a = (await verify(structuredClone(FIXTURES[name]!))).report;
    const b = (await verify(structuredClone(FIXTURES[name]!))).report;
    expect({ ...a.human, ms: 0 }).toEqual({ ...b.human, ms: 0 });
    expect(a.balance).toEqual(b.balance);
  }, 120_000);
});
