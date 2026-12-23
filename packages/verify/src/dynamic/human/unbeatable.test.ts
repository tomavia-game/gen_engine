import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { HUMAN_STEER, parseSpec } from "@gen/spec";
import { verify } from "../../pipeline";

const raw = JSON.parse(readFileSync(new URL("./fixtures/unbeatable.json", import.meta.url), "utf8")) as { spec: unknown };
const REF = "rime_warden";

describe("a boss no multiplier can make winnable", () => {
  it("is refused at standard with human.boss_floor_hard, an error, with its own health and damage at their floors", async () => {
    const { report } = await verify(parseSpec(raw.spec));
    expect(report.playtests[0]!.outcome).toBe("lost");
    const floor = report.issues.find((i) => i.code === "human.boss_floor_hard");
    expect(floor?.severity).toBe("error");
    expect(floor?.message).toMatch(/Multipliers cannot ease it further/);
    expect(report.balance[`${REF}.hp`]).toBe(HUMAN_STEER.hp[0]);
    expect(report.balance[`${REF}.damage`]).toBe(HUMAN_STEER.damage[0]);
    const boss = report.human!.bosses.find((b) => b.ref === REF)!;
    expect(boss.verdict).toBe("hard");
    expect(boss.wonShare).toBe(0);
    expect(report.human!.verdict).toBe("hard");
    expect(report.ok).toBe(false);
  }, 300_000);
});
