import { describe, expect, it } from "vitest";
import { HUMAN, HUMAN_OPEN, HUMAN_PASS, HUMAN_STEER, parseSpec, type HumanBossResult } from "@gen/spec";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import type { HumanFight } from "../human/fight";
import { steerHumanBoss, triesToMeasure } from "../human/judge";
import { humanLine, openHumanForStage, openHumanPass } from "./human";
import type { MissionRun } from "./playtest";

const spec = parseSpec(OPEN_FIXTURES.open_saltmarrow);
const boss = spec.bosses[0]!;
const other = { ...structuredClone(boss), id: "second_boss", name: "Second Boss" };
const two = { ...spec, bosses: [boss, other] };
const run: MissionRun = {
  quest: "q", kind: "finale", order: 0, seed: 1, outcome: "won", seconds: 10, cpuMs: 0, deaths: 0, retries: 0, drove: 0, log: [],
  stages: [{ stage: 0, type: "go", seconds: 30, drive: 0, fight: 0, presses: 0, work: 0, workPresses: 0, starts: 0, timer: 0, used: 0, texts: [] }],
};
const result = (ref: string, o: Partial<HumanBossResult>): HumanBossResult => ({ ref, tries: 2, wonShare: 1, firstTryShare: 0, seconds: 50, hpLostPct: 60, verdict: "ok", judged: 3, ...o });

describe("a boss nobody measured in an open world (#54)", () => {
  it("met by no mission run: ships no harder than written, is on the report and in the creator's line", () => {
    const r = openHumanPass({ spec, worldFor: () => ({}) as never, runs: [run], balance: { [`${boss.id}.hp`]: 1.4, [`${boss.id}.damage`]: 0.6 }, difficulty: "standard", replay: false }, HUMAN_OPEN.budgetMs);
    expect(r.balance).toEqual({ [`${boss.id}.hp`]: 1, [`${boss.id}.damage`]: 0.6 });
    expect(r.steered).toEqual({ [`${boss.id}.hp`]: 1 });
    expect(r.issues.filter((i) => i.code === "human.boss_unmet").map((i) => [i.severity, i.path])).toEqual([["warn", "bosses[0]"]]);
    expect(r.bosses.map((b) => [b.ref, b.verdict])).toEqual([[boss.id, "unproven"]]);
    expect(r.verdict).toBe("unproven");
    expect(r.line).toContain(`${boss.name} was not tested: none of our playtests met it.`);
  });

  it("when the pass does not run, the raised numbers of the mid bot do not ship", () => {
    const h = openHumanForStage(spec, { runs: [{ ...run, outcome: "lost" }], skipped: [], balance: { [`${boss.id}.hp`]: 1.4, [`${boss.id}.damage`]: 0.6 } }, () => ({}) as never, undefined);
    expect(h.result).toBeUndefined();
    expect(h.eased).toEqual({ [`${boss.id}.hp`]: 1 });
  });

  it("the line names an earlier boss that was not tested, not only the last one", () => {
    const say = (o: Partial<HumanBossResult>, ctx = {}) => humanLine(two, "standard", "average", [result(boss.id, o), result(other.id, {})], [], ctx);
    expect(say({ verdict: "unproven", judged: 2 }, { easedUntested: [boss.id] })).toContain(`${boss.name} was too hard for that player, so we made it easier; that easier version was not tested.`);
    expect(say({ verdict: "unproven", judged: 1 })).toContain(`${boss.name} was not fully tested for lack of time.`);
    expect(say({ verdict: "unproven", judged: 0 })).toContain(`${boss.name} was not tested for lack of time.`);
    expect(say({})).not.toContain(boss.name);
  });
});

describe("a search whose every measurement was too hard (#54, Vex)", () => {
  const pass = HUMAN_PASS.standard;
  const limit = triesToMeasure(HUMAN.average, pass);
  const steer = (pressOn: boolean, purse = 1000, easy = 0.75) => steerHumanBoss("vex", {}, (hp, dmg, probe) => {
    const won = hp < easy && dmg <= HUMAN_STEER.damage[0] + 1e-9;
    const lost = { won: false, seconds: 20, hpLostPct: 100, bossLeftPct: 25 };
    const win = { won: true, seconds: 50, hpLostPct: 60, bossLeftPct: 0 };
    const attempts = won ? [lost, win] : probe ? [lost] : Array.from({ length: limit }, () => lost);
    p.seconds -= 40;
    return Array.from({ length: probe ? 1 : 3 }, () => ({ ref: "vex", won, tries: attempts.length, attempts }) as unknown as HumanFight);
  }, pass, limit, { rounds: 4, deadline: Infinity, purse: (p = { seconds: purse }), pressOn });
  let p = { seconds: 0 };

  it("goes on while there is fighting time left, so what ships was tested", () => {
    expect(steer(false)).toMatchObject({ untested: true, cut: "rounds" });
    const out = steer(true);
    expect(out.untested).toBeUndefined();
    expect(out.result.verdict).toBe("ok");
    expect(out.hp).toBeLessThan(0.75);
  });

  it("still ends: at the purse, or after twice the rounds", () => {
    expect(steer(true, 200)).toMatchObject({ untested: true, cut: "purse" });
    expect(steer(true, 1e6, 0).rounds).toBeLessThanOrEqual(8);
  });
});
