/**
 * The open-world human pass (stream G): judging a boss from a person's chains of attempts, steering, the pace
 * estimate, and the timer, night and hunger checks. The fights with real profiles on both reference games at the
 * three difficulties are in human.acceptance.test.ts (a few minutes; GEN_OPEN_HUMAN=1).
 */
import { describe, expect, it } from "vitest";
import { HUMAN, HUMAN_PASS, parseSpec, type GameSpec } from "@gen/spec";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import { buildWorld } from "@gen/worldgen";
import { missionPlan } from "../../open/plan";
import type { FightSample } from "../balance";
import { Human } from "../human/human";
import { attemptsFor, estimateStage, judgeOpenBoss, openHumanPass, paceFactors, settled, steerStep, type OpenHumanFight } from "./human";
import type { StageTime } from "./pace";
import { playMission, type MissionRun } from "./playtest";

const win = (seconds: number, hp: number): FightSample => ({ won: true, seconds, hpLostPct: hp, bossLeftPct: 0 });
const loss = (seconds: number, left: number): FightSample => ({ won: false, seconds, hpLostPct: 100, bossLeftPct: left });
const chain = (seed: number, ...attempts: FightSample[]): OpenHumanFight => ({ ref: "b", seed, attempts, wonAt: attempts.findIndex((a) => a.won) + 1 });
const stage = (o: Partial<StageTime>): StageTime => ({ stage: 0, type: "go", seconds: 30, drive: 0, fight: 0, presses: 0, work: 0, workPresses: 0, starts: 0, timer: 0, used: 0, texts: [], ...o });

describe("a boss as a person meets it", () => {
  const avg = HUMAN.average;
  it("is right when most seeds win within the range", () => {
    const r = judgeOpenBoss("b", [chain(1, loss(50, 40), win(60, 70)), chain(2, win(55, 80)), chain(3, loss(40, 60), loss(45, 30), win(58, 75))], avg, "standard");
    expect(r).toMatchObject({ tries: 2, wonShare: 1, verdict: "ok" });
    expect(r.seconds).toBe(58);
  });
  it("is hard when too few seeds win within the patience", () => {
    const n = attemptsFor(avg, "standard");
    const lost = Array.from({ length: n }, () => loss(50, 50));
    const r = judgeOpenBoss("b", [chain(1, ...lost), chain(2, ...lost), chain(3, win(60, 90))], avg, "standard");
    expect(r.verdict).toBe("hard");
    expect(r.wonShare).toBeCloseTo(0.33, 2);
  });
  it("is trivial when every seed wins at the first try barely touched; a tough game won at the first try at real cost is inside its window", () => {
    expect(judgeOpenBoss("b", [chain(1, win(30, 5)), chain(2, win(31, 8)), chain(3, win(33, 2))], avg, "standard").verdict).toBe("trivial");
    expect(judgeOpenBoss("b", [chain(1, win(60, 70)), chain(2, win(61, 80)), chain(3, win(63, 75))], HUMAN.practised, "tough").verdict).toBe("ok");
    expect(judgeOpenBoss("b", [chain(1, win(60, 7)), chain(2, win(61, 8)), chain(3, win(63, 5))], HUMAN.practised, "tough").verdict).toBe("trivial");
  });
  it("is unproven when no chain finished inside the budget", () => {
    expect(judgeOpenBoss("b", [chain(1, loss(50, 50))], avg, "standard").verdict).toBe("unproven");
  });
  it("plays a chain no further than one try past the difficulty's range", () => {
    expect(attemptsFor(HUMAN.newcomer, "relaxed")).toBe(HUMAN_PASS.relaxed.tries[1] + 1);
    expect(attemptsFor(HUMAN.average, "standard")).toBeLessThanOrEqual(HUMAN.average.bossTries);
  });
  it("stops measuring seeds once the rest cannot change the verdict", () => {
    const n = attemptsFor(avg, "standard");
    const lost = Array.from({ length: n }, () => loss(50, 50));
    expect(settled("b", [chain(1, ...lost), chain(2, ...lost)], 3, avg, "standard")).toBe(true);
    expect(settled("b", [chain(1, win(30, 5)), chain(2, win(31, 8))], 3, avg, "standard")).toBe(false);
  });
});

describe("steering a boss toward the person's window", () => {
  it("softens a boss nobody beats, harder than one that is only won late", () => {
    const n = attemptsFor(HUMAN.average, "standard");
    const never = steerStep(1, 1, [chain(1, ...Array.from({ length: n }, () => loss(60, 70)))], "hard", "standard");
    const late = steerStep(1, 1, [chain(1, loss(60, 20), loss(60, 10), loss(60, 5), win(70, 90))], "hard", "standard");
    expect(never.hp).toBeLessThan(1);
    expect(never.dmg).toBeLessThan(late.dmg);
    expect(late.dmg).toBeLessThan(1);
  });
  it("hardens a trivial boss", () => {
    const s = steerStep(1, 1, [chain(1, win(15, 5)), chain(2, win(14, 4))], "trivial", "standard");
    expect(s.dmg).toBeGreaterThan(1);
    expect(s.hp).toBeGreaterThan(1);
  });
});

describe("a person's pace from the bot's run", () => {
  const p = HUMAN.average;
  const f = paceFactors(p, [stage({ fight: 20, presses: 60, work: 10, workPresses: 50 })]);
  it("measures the bot's cadence and slows fighting and work to the person's rate", () => {
    expect(f.botGap).toBeCloseTo(20 / 60, 2);
    expect(f.fight).toBeGreaterThan(1);
    expect(f.work).toBeGreaterThan(f.fight);
    expect(f.travel).toBeGreaterThan(1);
  });
  it("reads each instruction once, not on the move under a clock, and lets a tail last as long as the walk tailed", () => {
    const h = new Human(p, 1);
    const read = new Set<string>();
    const text = "Mine 14 Stone in Greenhollow. Stand next to it and hit it with {attack}.";
    const a = estimateStage(p, f, stage({ texts: [text] }), read, h);
    const again = estimateStage(p, f, stage({ texts: [text.replace("14", "13")] }), read, h);
    expect(a.read).toBeGreaterThan(0);
    expect(again.read).toBe(0);
    const timed = estimateStage(p, f, stage({ timer: 40, used: 30, texts: ["A new line to read on the way there."] }), read, h);
    expect(timed.read).toBe(0);
    expect(timed.clock).toBeGreaterThan(30);
    expect(estimateStage(p, f, stage({ type: "tail", seconds: 50 }), read, h).seconds).toBe(50);
  });
});

/** The relays mission of the city with its timed stage at this tier, played by the bot from its planned start. */
function relays(tier: number): { spec: GameSpec; run: MissionRun } {
  const raw = structuredClone(OPEN_FIXTURES.open_saltmarrow) as { quests: { id: string; stages: { timer?: number }[] }[] };
  raw.quests.find((q) => q.id === "m5_relays")!.stages[0]!.timer = tier;
  const spec = parseSpec(raw);
  const m = missionPlan(spec).missions.find((x) => x.quest === "m5_relays")!;
  return { spec, run: playMission(spec, buildWorld(spec, 1), 1, m).run };
}

describe("timers against a person's pace", () => {
  it("flag a clock the bot beats but a newcomer would not, and pass the generous tier", () => {
    // Measured (seed 1): tier 3 gives 32 s, the bot used 29.5 and a newcomer is estimated at 37; tier 1 gives 46 s,
    // the bot used 34 and our average player is estimated at 39.
    for (const [tier, difficulty, tight] of [[3, "relaxed", true], [1, "standard", false]] as const) {
      const { spec, run } = relays(tier);
      expect(run.outcome).toBe("done");
      const r = openHumanPass({ spec, worldFor: (s) => buildWorld(spec, s), runs: [run], balance: {}, difficulty, replay: false }, 1000);
      const t = r.timers.find((x) => x.quest === "m5_relays" && x.stage === 0)!;
      expect(t.spare < 0, `tier ${tier}: timer ${t.timer}, estimate ${t.estimate}`).toBe(tight);
      expect(r.issues.some((i) => i.code === "human.timer_tight" && i.path === `${t.path}`)).toBe(tight);
    }
  }, 120_000);
});

describe("night and hunger against a person's pace", () => {
  const spec = parseSpec(OPEN_FIXTURES.open_sundered_vale);
  const qi = (id: string) => spec.quests.find((q) => q.id === id)!;
  const run = (quest: string, stages: StageTime[], hunger?: MissionRun["hunger"]): MissionRun =>
    ({ quest, kind: "story", order: 0, seed: 1, outcome: "done", seconds: 0, cpuMs: 0, deaths: 0, retries: 0, drove: 0, log: [], stages, ...(hunger ? { hunger } : {}) });
  const campfire = qi("q2b_hearth").stages.findIndex((s) => s.objective.type === "build");
  const pass = (runs: MissionRun[]) => openHumanPass({ spec, worldFor: (s) => buildWorld(spec, s), runs, balance: {}, difficulty: "standard", replay: false }, 1000);

  it("warn when the first light comes after nightfall at the person's pace", () => {
    const slow = pass([run("q2b_hearth", [stage({ stage: campfire, type: "build", seconds: 600 })])]);
    expect(slow.issues.some((i) => i.code === "human.timer_tight" && i.path === `quests[${spec.quests.indexOf(qi("q2b_hearth"))}].stages[${campfire}]`)).toBe(true);
    const quick = pass([run("q2b_hearth", [stage({ stage: campfire, type: "build", seconds: 30 })])]);
    expect(quick.issues.some((i) => i.code === "human.timer_tight")).toBe(false);
  });
  it("warn when the story empties the hunger bar more often than its food fills it", () => {
    const hungry = pass([run("q1_first_light", [stage({ seconds: 1500 })], { start: 1, end: 0, eaten: 0.2, held: 0 })]);
    expect(hungry.issues.some((i) => i.path === "open.needs.hunger")).toBe(true);
    const fed = pass([run("q1_first_light", [stage({ seconds: 600 })], { start: 1, end: 0.6, eaten: 0.5, held: 1 })]);
    expect(fed.issues.some((i) => i.path === "open.needs.hunger")).toBe(false);
  });
});
