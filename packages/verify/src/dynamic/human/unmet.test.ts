import { describe, expect, it } from "vitest";
import { parseSpec, type GameSpec } from "@gen/spec";
import { FIXTURES } from "@gen/spec/fixtures";
import { verify } from "../../pipeline";
import { requiredBosses, winBoss } from "./unmet";

const REF = "the_unread";

function skipping(): GameSpec {
  const spec = parseSpec(structuredClone(FIXTURES.top_lanternfox));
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
    expect(report.playtests[0]!.outcome).toBe("won");
    expect(report.playtests[0]!.bossFights[REF]).toBeUndefined();
    const unmet = report.issues.filter((i) => i.code === "human.boss_unmet");
    expect(unmet).toHaveLength(1);
    expect(unmet[0]!.severity).toBe("error");
    expect(unmet[0]!.message).toContain("injected situation");
    const boss = report.human!.bosses.find((b) => b.ref === REF)!;
    expect(boss.from).toBe("injected");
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
