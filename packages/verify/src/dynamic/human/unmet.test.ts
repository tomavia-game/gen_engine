/**
 * Study issue #54 (The Drowned Archive): a talk advanced the main quest past its boss stage, the build's playthrough
 * won without meeting the Ink Warden, and the boss shipped unbalanced and unproven. Here the Lanternfox fixture is
 * given the same fault: a rule fired when the miller's talk ends finishes the stage that asks for The Unread.
 */
import { describe, expect, it } from "vitest";
import { parseSpec, type GameSpec } from "@gen/spec";
import { FIXTURES } from "@gen/spec/fixtures";
import { verify } from "../../pipeline";
import { requiredBosses, winBoss } from "./unmet";

const REF = "the_unread";

function skipping(): GameSpec {
  const spec = parseSpec(structuredClone(FIXTURES.top_lanternfox));
  // A rule, not the talk itself: the sim lets a conversation pass only the stage that was current when it opened
  // (study issue #35), so the fault is given the form that still gets through: the talk closes, the hand-in has
  // moved the quest to the defeat stage, and a rule on the talk's end finishes that stage.
  spec.rules.push({ id: "skip_boss", on: "dialogue_ended", ref: "miller_talk", n: 0, if: [], do: [{ do: "advance_quest", ref: "the_route", n: 0, at: "", text: "" }] } as unknown as GameSpec["rules"][number]);
  return spec;
}

describe("bosses the game requires", () => {
  it("are the boss the win names, main quests' defeat stages and boss gates", () => {
    const spec = parseSpec(structuredClone(FIXTURES.top_lanternfox));
    expect(winBoss(spec)).toBe(REF);
    expect(requiredBosses(spec)).toEqual([{ ref: REF, need: "win" }]);
  });
});

describe("a boss the main playthrough never met (study issue #54)", () => {
  it("is reported, fought from an injected situation and balanced like the others", async () => {
    const { report } = await verify(skipping());
    // The fault itself: the main run won without the fight.
    expect(report.playtests[0]!.outcome).toBe("won");
    expect(report.playtests[0]!.bossFights[REF]).toBeUndefined();
    const unmet = report.issues.filter((i) => i.code === "human.boss_unmet");
    expect(unmet).toHaveLength(1);
    // The win names it, so the win is hollow: an error, not a note.
    expect(unmet[0]!.severity).toBe("error");
    expect(unmet[0]!.message).toContain("injected situation");
    const boss = report.human!.bosses.find((b) => b.ref === REF)!;
    expect(boss.from).toBe("injected");
    // Never "too hard" from tries that did not fight it. KNOWN GAP (code review 5, B1 follow-up): from this injected
    // situation the person never reaches The Unread within a try's cap (the boss sleeps at 100%), so every try is idle
    // and the boss unproven; before the idle rule those tries were counted as lost fights. Either way the stage must say so.
    expect(report.issues.some((i) => i.code === "human.boss_hard")).toBe(false);
    if (boss.verdict === "unproven") expect(report.issues.some((i) => i.code === "human.unproven" && i.path === unmet[0]!.path)).toBe(true);
    else expect(boss.judged).toBeGreaterThan(0);
  }, 300_000);

  it("is not reported when the run met it", async () => {
    const { report } = await verify(parseSpec(structuredClone(FIXTURES.top_lanternfox)));
    expect(report.issues.some((i) => i.code === "human.boss_unmet")).toBe(false);
    expect(report.human!.bosses.find((b) => b.ref === REF)!.from).toBeUndefined();
  }, 300_000);
});
