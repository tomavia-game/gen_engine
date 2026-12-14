/**
 * The open-world human pass (stream G): judging a boss from a person's chains of attempts, steering, the pace
 * estimate, and the timer, night and hunger checks. The fights with real profiles on both reference games at the
 * three difficulties are in human.acceptance.test.ts (a few minutes; GEN_OPEN_HUMAN=1).
 */
import { describe, expect, it } from "vitest";
import { HUMAN, HUMAN_OPEN, HUMAN_PASS, parseSpec, type GameSpec } from "@gen/spec";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import { buildWorld } from "@gen/worldgen";
import { missionPlan } from "../../open/plan";
import type { FightSample } from "../balance";
import { Human } from "../human/human";
import type { HumanFight } from "../human/fight";
import { judgeBoss, triesToMeasure } from "../human/judge";
import { estimateStage, humanOpenFight, openHumanForStage, openHumanPass, openHumanReport, paceFactors, settled } from "./human";
import type { StageTime } from "./pace";
import { playMission, type MissionRun } from "./playtest";

const win = (seconds: number, hp: number): FightSample => ({ won: true, seconds, hpLostPct: hp, bossLeftPct: 0 });
const loss = (seconds: number, left: number): FightSample => ({ won: false, seconds, hpLostPct: 100, bossLeftPct: left });
const person = new Human(HUMAN.average, 1);
const chain = (...attempts: FightSample[]): HumanFight => ({ ref: "b", won: !!attempts[attempts.length - 1]?.won, tries: attempts.length, attempts, human: person });
const stage = (o: Partial<StageTime>): StageTime => ({ stage: 0, type: "go", seconds: 30, drive: 0, fight: 0, presses: 0, work: 0, workPresses: 0, starts: 0, timer: 0, used: 0, texts: [], ...o });

describe("a boss as a person meets it (the regional judging, human/stage.ts)", () => {
  it("is trivial at tough only when every seed wins at the first try barely touched", () => {
    const pass = HUMAN_PASS.tough;
    const limit = triesToMeasure(HUMAN.practised, pass);
    // Tough's window starts at the first try: a practised player winning at once with most of their health gone is right.
    expect(judgeBoss("b", [chain(win(60, 70)), chain(win(61, 80)), chain(win(63, 75))], pass, limit).verdict).toBe("ok");
    expect(judgeBoss("b", [chain(win(60, 10)), chain(win(61, 20)), chain(win(63, 15))], pass, limit).verdict).toBe("trivial");
  });
  it("stops measuring seeds once the rest cannot change the verdict", () => {
    const pass = HUMAN_PASS.standard;
    const limit = triesToMeasure(HUMAN.average, pass);
    const lost = Array.from({ length: limit }, () => loss(50, 50));
    expect(settled("b", [chain(...lost), chain(...lost)], 3, pass, limit)).toBe(true);
    expect(settled("b", [chain(win(30, 5)), chain(win(31, 8))], 3, pass, limit)).toBe(false);
  });
});

describe("a person's pace from the bot's run", () => {
  const p = HUMAN.average;
  const f = paceFactors(p, [stage({ fight: 20, presses: 60, work: 10, workPresses: 50 })]);
  it("measures the bot's cadence and slows fighting to the person's rate, but not work", () => {
    expect(f.botGap).toBeCloseTo(20 / 60, 2);
    expect(f.fight).toBeGreaterThan(1);
    // Mining and chopping are not held to the fight's press rate (Moment.work): only lapses and slips.
    expect(f.work).toBeLessThan(f.fight);
    expect(f.work).toBeLessThan(1.05);
    expect(f.travel).toBeGreaterThan(1);
  });
  it("reads each instruction once, not on the move under a clock, and lets a tail last as long as the walk tailed", () => {
    const h = new Human(p, 1);
    const text = "Mine 14 Stone in Greenhollow.\n\nStand next to it and hit it with {attack}.";
    const a = estimateStage(p, f, stage({ texts: [text] }), h);
    const again = estimateStage(p, f, stage({ texts: [text.replace("14", "13")] }), h);
    expect(a.read).toBeGreaterThan(0);
    expect(again.read).toBe(0);
    const timed = estimateStage(p, f, stage({ timer: 40, used: 30, texts: ["A new line to read on the way there."] }), h);
    expect(timed.read).toBe(0);
    expect(timed.clock).toBeGreaterThan(30);
    expect(estimateStage(p, f, stage({ type: "tail", seconds: 50 }), h).seconds).toBe(50);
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

describe("the pass gives the same answer on a slow machine", () => {
  it("is bounded by simulated time: the clock budget changes nothing but the abort, and a zero clock leaves the boss unmeasured", () => {
    const spec = parseSpec(OPEN_FIXTURES.open_saltmarrow);
    const world = buildWorld(spec, 1);
    const plan = missionPlan(spec);
    const finale = plan.missions.find((m) => m.kind === "finale")!;
    const { run } = playMission(spec, world, 1, finale);
    expect(run.bossStarts?.length).toBeGreaterThan(0);
    // A small purse keeps the test short; the rule is the same at any size.
    const args = { spec, worldFor: () => world, runs: [run], balance: {}, plan, difficulty: "standard" as const, seeds: 2, fightSeconds: 150, replay: false };
    const strip = (r: ReturnType<typeof openHumanPass>) => ({ ...openHumanReport(r), ms: 0 });
    const a = openHumanPass(args, HUMAN_OPEN.budgetMs);
    const b = openHumanPass(args, HUMAN_OPEN.budgetMs * 100);
    expect(b.balance).toEqual(a.balance);
    expect(strip(b)).toEqual(strip(a));
    // (With 150 s for two seeds the purse leaves the second seed no attempt: since code review 5, M4, it is a cut chain and
    // the boss "unproven" rather than judged on one seed. The point here is that both clocks give the same answer.)
    expect(a.bosses[0]!.verdict).not.toBe("hard");
    const none = openHumanPass(args, 0);
    expect(none.issues.filter((i) => i.code === "human.boss_unmeasured").map((i) => i.severity)).toEqual(["warn"]);
    expect(none.bosses[0]!.verdict).toBe("unproven");
  }, 300_000);
});

describe("seeds the purse leaves no attempt for (code review 5, M4)", () => {
  it("a chain on an empty purse makes no attempt, a first one included, and is marked cut", () => {
    const spec = parseSpec(OPEN_FIXTURES.open_saltmarrow);
    const start = { ref: "b", quest: "q", save: "" } as unknown as Parameters<typeof humanOpenFight>[2];
    const f = humanOpenFight(spec, {} as never, start, {}, HUMAN.average, 1, { purse: { seconds: 0 }, tries: 4 });
    expect(f).toMatchObject({ tries: 0, won: false, cut: "purse" });
    expect(f.attempts).toEqual([]);
  });

  it("are counted as cut, so the boss is unproven, never judged on the one seed played", () => {
    const spec = parseSpec(OPEN_FIXTURES.open_saltmarrow);
    const world = buildWorld(spec, 1);
    const plan = missionPlan(spec);
    const finale = plan.missions.find((m) => m.kind === "finale")!;
    const { run } = playMission(spec, world, 1, finale);
    const r = openHumanPass({ spec, worldFor: () => world, runs: [run], balance: {}, plan, difficulty: "standard", seeds: 3, fightSeconds: 1, replay: false }, HUMAN_OPEN.budgetMs);
    const boss = r.bosses[0]!;
    expect(boss.verdict).toBe("unproven");
    expect(boss.judged ?? 0).toBeLessThan(3);
    expect(r.issues.some((i) => i.code === "human.boss_hard")).toBe(false);
    expect(r.issues.some((i) => i.code === "human.unproven" && i.path.startsWith("bosses["))).toBe(true);
  }, 300_000);
});

describe("the pass runs once, on a proven game", () => {
  it("does not fight anything when a story mission or the finale was not finished by the mid bot, or was not played", () => {
    const spec = parseSpec(OPEN_FIXTURES.open_saltmarrow);
    const plan = missionPlan(spec);
    const main = plan.missions.filter((m) => m.kind === "story" || m.kind === "finale");
    const run = (quest: string, outcome: MissionRun["outcome"]): MissionRun =>
      ({ quest, kind: "story", order: 0, seed: 1, outcome, seconds: 10, cpuMs: 0, deaths: 0, retries: 0, drove: 0, log: [], stages: [stage({})] });
    const worldFor = () => { throw new Error("no world should be built for a failed candidate"); };
    const failed = openHumanForStage(spec, { runs: main.map((m, i) => run(m.quest, i === main.length - 1 ? "lost" : "done")), skipped: [], balance: {} }, worldFor, plan);
    expect(failed.result).toBeUndefined();
    expect(failed.issues.map((i) => [i.code, i.severity])).toEqual([["human.unproven", "info"]]);
    const skipped = openHumanForStage(spec, { runs: main.slice(1).map((m) => run(m.quest, "done")), skipped: [main[0]!.quest], balance: {} }, worldFor, plan);
    expect(skipped.result).toBeUndefined();
  });
});

describe("the open world's playtest line", () => {
  it("names our test player and what it is, never a claim about people", async () => {
    const { humanLine } = await import("./human");
    const { parseSpec, TEST_PLAYER, TEST_PLAYER_NOTE } = await import("@gen/spec");
    const { OPEN_FIXTURES } = await import("@gen/spec/fixtures");
    const spec = parseSpec(OPEN_FIXTURES.open_saltmarrow);
    const boss = spec.bosses[0]!;
    const line = humanLine(spec, "standard", "average", [{ ref: boss.id, tries: 2, wonShare: 1, firstTryShare: 0.33, seconds: 50, hpLostPct: 60, verdict: "ok" }], []);
    expect(line).toBe(`Playtested for a balanced game: our ${TEST_PLAYER.average}, ${TEST_PLAYER_NOTE}, beat ${boss.name} on try 2.`);
    expect(line).not.toMatch(/average player|newcomer|practised player/);
  });
});

