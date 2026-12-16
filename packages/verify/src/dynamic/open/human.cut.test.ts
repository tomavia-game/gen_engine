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

const steer = vi.hoisted(() => ({ out: undefined as unknown, calls: 0, spin: false, measure: undefined as [number, number] | undefined }));
vi.mock("../human/judge", async (orig) => {
  const real = await orig<typeof import("../human/judge")>();
  return {
    ...real,
    steerHumanBoss: (_ref: string, _base: unknown, measure: (hp: number, dmg: number) => unknown, _pass: unknown, _limit: number, o: { deadline: number; purse: { seconds: number } }) => {
      steer.calls++;
      // A search the clock ends while it runs (the steering's own abort).
      if (steer.spin) while (performance.now() <= o.deadline) { /* wait for the clock */ }
      // One full measurement with the purse empty: every seed's chain is cut before an attempt (no fight is played).
      if (steer.measure) {
        o.purse.seconds = 0;
        measure(...steer.measure);
      }
      return steer.out;
    },
  };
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

describe("a boss the clock or the search leaves untested ships no harder than written and keeps what was eased (as the regional stage)", () => {
  const high = { [`${boss.id}.hp`]: 1.4, [`${boss.id}.damage`]: 1.25 };
  it("caps a boss the job's clock never let be fought at x1 on both axes, above a mid-bot balance over x1", () => {
    const r = openHumanPass({ ...args, balance: high, hardEnd: performance.now() - 1 }, HUMAN_OPEN.budgetMs);
    expect(r.balance[`${boss.id}.hp`]).toBeLessThanOrEqual(1);
    expect(r.balance[`${boss.id}.damage`]).toBeLessThanOrEqual(1);
    // The verify stage merges `steered` into the report's balance: the cap must be there too.
    expect(r.steered[`${boss.id}.hp`]).toBe(1);
    expect(r.steered[`${boss.id}.damage`]).toBe(1);
  });
  it("ships the eased numbers of a search the clock aborted after it measured the fight too hard", () => {
    const aborted = {
      result: { ...hardResult, verdict: "unproven" }, before: { ...hardResult, verdict: "hard" },
      hp: 0.8, damage: 0.5, rounds: 1, adds: 1, floor: false, clamped: false, split: {}, aborted: true, untested: true,
    } as unknown as HumanBossBalance;
    steer.out = aborted;
    steer.spin = true;
    const r = openHumanPass({ ...args, hardEnd: performance.now() + 30 }, HUMAN_OPEN.budgetMs);
    steer.spin = false;
    expect(r.bosses[0]!.verdict).toBe("unproven");
    // It was fought and measured too hard: not "unmeasured", and the line never says there was no time to fight it (M-3).
    expect(r.issues.some((i) => i.code === "human.boss_unmeasured")).toBe(false);
    expect(r.line).not.toMatch(/no time to fight/);
    expect(r.line).toContain(`found ${boss.name} too hard, so we made ${boss.name} easier; that easier version was not tested`);
    expect(r.issues.find((i) => i.code === "human.unproven")!.message).toContain("the clock ended the search");
    expect(r.balance[`${boss.id}.hp`]).toBe(0.8);
    expect(r.balance[`${boss.id}.damage`]).toBe(0.5);
    expect(r.steered[`${boss.id}.damage`]).toBe(0.5);
  });
  it("eases a steer result marked untested once (it is already the next easier step), not twice", () => {
    steer.out = {
      result: { ...hardResult, verdict: "unproven" }, before: { ...hardResult, verdict: "hard" },
      hp: 0.9, damage: 0.6, rounds: 2, adds: 1, floor: false, clamped: false, split: {}, cut: "purse", measuredHard: true, untested: true,
    } as unknown as HumanBossBalance;
    const r = openHumanPass({ ...args }, HUMAN_OPEN.budgetMs);
    expect(r.balance[`${boss.id}.damage`]).toBe(0.6);
    expect(r.balance[`${boss.id}.hp`]).toBe(0.9);
    const said = r.issues.find((i) => i.code === "human.unproven" && i.path.startsWith("bosses["))!.message;
    expect(said).toContain("ships at health x0.9 and damage x0.6, untested");
  });
  it("quotes the measured numbers for the win share and names the shipped ones as not tested", () => {
    // The search measured x0.8/x0.5 (every seed cut: the purse is empty) and returns the next easier step, untested.
    steer.measure = [0.8, 0.5];
    steer.out = {
      result: { ref: boss.id, tries: 0, wonShare: 0, firstTryShare: 0, seconds: 0, hpLostPct: 0, verdict: "unproven", judged: 0 }, before: { ...hardResult, verdict: "hard" },
      hp: 0.8, damage: 0.35, rounds: 2, adds: 1, floor: false, clamped: false, split: {}, cut: "purse", measuredHard: true, untested: true,
    } as unknown as HumanBossBalance;
    const r = openHumanPass({ ...args }, HUMAN_OPEN.budgetMs);
    steer.measure = undefined;
    const said = r.issues.find((i) => i.code === "human.unproven" && i.path.startsWith("bosses["))!.message;
    expect(said).toContain("At health x0.8 and damage x0.5 it won 0%");
    expect(said).not.toContain("At health x0.8 and damage x0.35 it won");
    expect(said).toContain("ships at health x0.8 and damage x0.35, untested");
  });
  it("gives the true reason when the search stopped at a try in which the boss was never fought", () => {
    steer.out = {
      result: { ...hardResult, verdict: "unproven" }, before: { ...hardResult, verdict: "hard" },
      hp: 0.9, damage: 0.6, rounds: 1, adds: 1, floor: false, clamped: false, split: {}, cut: "idle", idle: 2, measuredHard: true,
    } as unknown as HumanBossBalance;
    const r = openHumanPass({ ...args }, HUMAN_OPEN.budgetMs);
    const said = r.issues.find((i) => i.code === "human.unproven" && i.path.startsWith("bosses["))!.message;
    expect(said).not.toContain("budget of simulated fighting time");
    expect(said).toContain(`before ${boss.name} was ever fought`);
  });
});

describe("second read on stream G's hand-in (M-2, M-3)", () => {
  const high = { [`${boss.id}.hp`]: 1.4, [`${boss.id}.damage`]: 1.25 };
  it("M-2: a result the purse left unproven ships at most x1 on both axes, above a mid-bot balance over x1", () => {
    steer.out = {
      result: { ...hardResult, verdict: "unproven", judged: 1 }, before: { ...hardResult, verdict: "hard" },
      hp: 1.4, damage: 0.88, rounds: 2, adds: 1, floor: false, clamped: false, split: {}, cut: "purse",
    } as unknown as HumanBossBalance;
    const r = openHumanPass({ ...args, balance: { ...high } }, HUMAN_OPEN.budgetMs);
    expect(r.bosses[0]!.verdict).toBe("unproven");
    expect(r.balance[`${boss.id}.hp`]).toBe(1);
    expect(r.balance[`${boss.id}.damage`]).toBe(0.88);
    expect(r.steered[`${boss.id}.hp`]).toBe(1);
  });
  it("M-2: a hard probe's raised health ships at most x1 when the result is unproven", () => {
    steer.out = {
      result: { ...hardResult, verdict: "unproven", judged: 0 }, before: { ...hardResult, verdict: "hard" },
      hp: 2.5, damage: 0.7, rounds: 0, adds: 1, floor: false, clamped: false, split: {}, cut: "purse",
    } as unknown as HumanBossBalance;
    const r = openHumanPass({ ...args }, HUMAN_OPEN.budgetMs);
    expect(r.balance[`${boss.id}.hp`] ?? 1).toBeLessThanOrEqual(1);
    expect(r.balance[`${boss.id}.damage`]).toBe(0.7);
  });
  it("M-3: an in-window complete measurement stands when the clock passes later, numbers kept", () => {
    steer.out = {
      result: { ...hardResult, tries: 2, wonShare: 1, firstTryShare: 0.3, verdict: "ok" }, before: { ...hardResult, verdict: "ok" },
      hp: 1.3, damage: 1, rounds: 2, adds: 1, floor: false, clamped: false, split: {}, aborted: true,
    } as unknown as HumanBossBalance;
    steer.spin = true;
    const r = openHumanPass({ ...args, hardEnd: performance.now() + 30 }, HUMAN_OPEN.budgetMs);
    steer.spin = false;
    expect(r.bosses[0]!.verdict).toBe("ok");
    expect(r.issues.some((i) => i.code === "human.boss_unmeasured")).toBe(false);
    expect(r.balance[`${boss.id}.hp`]).toBe(1.3);
    expect(r.line).not.toMatch(/no time to fight/);
    expect(r.line).toContain(`beat ${boss.name} on try 2`);
  });
  it("M-3: a boss the clock stopped mid-fight with no seed finished is said to have been fought", () => {
    steer.out = {
      result: { ...hardResult, verdict: "unproven", judged: 0 }, before: { ...hardResult, verdict: "hard" },
      hp: 0.8, damage: 0.5, rounds: 1, adds: 1, floor: false, clamped: false, split: {}, aborted: true,
    } as unknown as HumanBossBalance;
    steer.spin = true;
    const r = openHumanPass({ ...args, hardEnd: performance.now() + 30 }, HUMAN_OPEN.budgetMs);
    steer.spin = false;
    expect(r.issues.some((i) => i.code === "human.boss_unmeasured")).toBe(true);
    expect(r.line).not.toMatch(/no time to fight/);
    expect(r.line).toContain(`fought ${boss.name} but ran out of time`);
  });
});
