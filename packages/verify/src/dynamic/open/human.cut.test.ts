/**
 * The open-world human pass when it is cut (stream G, lead review A5): it stops at the job's clock (HumanOptions.clockMs,
 * passed in as `hardEnd`), and a search cut while its last complete measurement was too hard never ships those numbers.
 * The steering search is replaced here by its outcome, so these run in milliseconds with no fight played.
 */
import { describe, expect, it, vi } from "vitest";
import { HUMAN_OPEN, HUMAN_STEER, parseSpec } from "@gen/spec";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import type { HumanBossBalance } from "../human/judge";
import type { MissionRun } from "./playtest";

const steer = vi.hoisted(() => ({ out: undefined as unknown, calls: 0 }));
vi.mock("../human/judge", async (orig) => {
  const real = await orig<typeof import("../human/judge")>();
  return { ...real, steerHumanBoss: () => { steer.calls++; return steer.out; } };
});
const { easeAfterCut, openHumanPass } = await import("./human");

const spec = parseSpec(OPEN_FIXTURES.open_saltmarrow);
const boss = spec.bosses[0]!;
const run: MissionRun = {
  quest: "q", kind: "finale", order: 0, seed: 1, outcome: "won", seconds: 10, cpuMs: 0, deaths: 0, retries: 0, drove: 0, log: [],
  stages: [{ stage: 0, type: "go", seconds: 30, drive: 0, fight: 0, presses: 0, work: 0, workPresses: 0, starts: 0, timer: 0, used: 0, texts: [] }],
  bossStarts: [{ ref: boss.id, quest: "q", save: "", first: null }],
};
const args = { spec, worldFor: () => ({}) as never, runs: [run], balance: { [`${boss.id}.hp`]: 1, [`${boss.id}.damage`]: 1 }, difficulty: "standard" as const, replay: false };
const hardResult = { ref: boss.id, tries: 0, wonShare: 0, firstTryShare: 0, seconds: 40, hpLostPct: 100, judged: 3 };

describe("the open-world human pass on the job's clock", () => {
  it("stops at the job's clock rather than its own outer limit, and says so", () => {
    steer.calls = 0;
    const r = openHumanPass({ ...args, hardEnd: performance.now() - 1 }, HUMAN_OPEN.budgetMs);
    expect(steer.calls).toBe(0);
    expect(r.bosses[0]!.verdict).toBe("unproven");
    const cut = r.issues.filter((i) => i.code === "human.boss_unmeasured");
    expect(cut.map((i) => i.severity)).toEqual(["warn"]);
    expect(cut[0]!.message).toContain("the job's clock");
  });
  it("keeps its own outer limit when the job's clock ends later", () => {
    steer.calls = 0;
    steer.out = { result: { ...hardResult, tries: 2, wonShare: 1, firstTryShare: 0.3, verdict: "ok" }, before: { ...hardResult, verdict: "ok" }, hp: 1, damage: 1, rounds: 0, adds: 1, floor: false, clamped: false, split: {} } as unknown as HumanBossBalance;
    const r = openHumanPass({ ...args, hardEnd: performance.now() + 10 * HUMAN_OPEN.budgetMs * HUMAN_OPEN.abortFactor }, HUMAN_OPEN.budgetMs);
    expect(steer.calls).toBe(1);
    expect(r.issues.some((i) => i.code === "human.boss_unmeasured")).toBe(false);
  });
});

describe("a search cut while the fight was measured too hard (the shipped numbers are never ones a complete measure found too hard)", () => {
  it("eases damage by the search's hard step, then health once damage is at its floor, never below the floors", () => {
    expect(easeAfterCut(0.8, 0.5)).toEqual({ hp: 0.8, damage: 0.35 });
    expect(easeAfterCut(0.8, HUMAN_STEER.damage[0])).toEqual({ hp: 0.56, damage: HUMAN_STEER.damage[0] });
    expect(easeAfterCut(HUMAN_STEER.hp[0], HUMAN_STEER.damage[0])).toEqual({ hp: HUMAN_STEER.hp[0], damage: HUMAN_STEER.damage[0] });
    expect(easeAfterCut(1, 0.12).damage).toBe(HUMAN_STEER.damage[0]);
  });
  it("ships the next easier numbers, unproven, and tells the creator plainly", () => {
    steer.out = {
      result: { ...hardResult, verdict: "unproven" }, before: { ...hardResult, verdict: "hard" },
      hp: 0.9, damage: 0.6, rounds: 2, adds: 1, floor: false, clamped: false, split: {}, cut: "purse", measuredHard: true,
    } as unknown as HumanBossBalance;
    const r = openHumanPass({ ...args }, HUMAN_OPEN.budgetMs);
    expect(r.bosses[0]!.verdict).toBe("unproven");
    expect(r.balance[`${boss.id}.damage`]).toBe(0.42);
    expect(r.balance[`${boss.id}.hp`]).toBe(0.9);
    expect(r.steered[`${boss.id}.damage`]).toBe(0.42);
    const said = r.issues.find((i) => i.code === "human.unproven" && i.path.startsWith("bosses["));
    expect(said?.message.startsWith(`${boss.name} was too hard in our last test, so we made it easier again; we ran out of time to test that version.`)).toBe(true);
    expect(r.issues.some((i) => i.code === "human.boss_hard")).toBe(false);
  });
  it("leaves a cut search that was not measured too hard where it stopped", () => {
    steer.out = {
      result: { ...hardResult, verdict: "unproven", judged: 1 }, before: { ...hardResult, verdict: "hard" },
      hp: 0.9, damage: 0.6, rounds: 2, adds: 1, floor: false, clamped: false, split: {}, cut: "purse",
    } as unknown as HumanBossBalance;
    const r = openHumanPass({ ...args }, HUMAN_OPEN.budgetMs);
    expect(r.balance[`${boss.id}.damage`]).toBe(0.6);
  });
});
