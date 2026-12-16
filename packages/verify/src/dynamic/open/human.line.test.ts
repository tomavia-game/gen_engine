/**
 * The open world's playtest line and replay issue say only what was run (stream G, feedback round, MUST 4): no
 * "finished every mission" when the test player played none, no person at the controls, no "had no time to fight"
 * for a boss that was fought and eased, and never "beat" for a boss judged too hard. The replay is stubbed, so these
 * run in milliseconds.
 */
import { describe, expect, it, vi } from "vitest";
import { HUMAN_OPEN, parseSpec, TEST_PLAYER, TEST_PLAYER_NOTE, type HumanBossResult } from "@gen/spec";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import type { MissionPlan } from "../../open/plan";
import type { MissionRun } from "./playtest";

vi.mock("./playtest", async (orig) => {
  const real = await orig<typeof import("./playtest")>();
  return {
    ...real,
    missionCap: () => 600,
    playMission: () => ({ run: { outcome: "failed", stuck: { objective: "reach", note: "time ran out on the clock" }, stages: [] } }),
  };
});
const { humanLine, openHumanPass } = await import("./human");

const spec = parseSpec(OPEN_FIXTURES.open_saltmarrow);
const boss = spec.bosses[0]!;
const first = `our ${TEST_PLAYER.average}, ${TEST_PLAYER_NOTE},`;
const result = (o: Partial<HumanBossResult>): HumanBossResult => ({ ref: boss.id, tries: 2, wonShare: 1, firstTryShare: 0, seconds: 50, hpLostPct: 60, verdict: "ok", ...o });

describe("the open world's playtest line says what was run", () => {
  it("with no boss and no timer, does not claim the test player finished every mission", () => {
    const none = humanLine(spec, "standard", "average", [], []);
    expect(none).not.toContain("finished every mission");
    expect(none).toBe(`Playtested for a balanced game: ${first} played no mission itself; every mission was timed from our bot's runs at a person's pace.`);
    const quest = spec.quests[0]!;
    const replayed = humanLine(spec, "standard", "average", [], [], { replay: { title: quest.title, finished: true } });
    expect(replayed).toContain(`${first} replayed "${quest.title}" and finished it`);
    expect(replayed).toContain("timed from our bot's runs");
  });
  it("names a last boss that was fought, found too hard and eased untested, instead of 'no time to fight'", () => {
    const eased = humanLine(spec, "standard", "average", [result({ verdict: "unproven", tries: 5, wonShare: 0, judged: 3 })], [], { easedUntested: [boss.id] });
    expect(eased).not.toContain("had no time to fight");
    expect(eased).toContain(`${first} found ${boss.name} too hard, so we made ${boss.name} easier; that easier version was not tested`);
    // A boss never fought keeps the sentence that is true of it.
    expect(humanLine(spec, "standard", "average", [result({ verdict: "unproven", tries: 0, wonShare: 0, judged: 0 })], [])).toContain(`${first} had no time to fight ${boss.name}`);
  });
  it("never says 'beat' of a boss judged too hard", () => {
    const hard = humanLine(spec, "standard", "average", [result({ verdict: "hard", tries: 5, wonShare: 0.33 })], []);
    expect(hard).not.toMatch(new RegExp(`(?<!could not )beat ${boss.name}`));
    expect(hard).toContain(`${first} found ${boss.name} too hard`);
    expect(humanLine(spec, "standard", "average", [result({ verdict: "hard", tries: 5, wonShare: 0 })], [])).toMatch(new RegExp(`could not beat ${boss.name} within \\d+ tries`));
  });
});

describe("the replay issue", () => {
  it("says our test player replayed the mission, not that a person was at the controls", () => {
    const quest = spec.quests.find((q) => q.mission?.kind === "story") ?? spec.quests[0]!;
    const run: MissionRun = {
      quest: quest.id, kind: "story", order: 0, seed: 1, outcome: "done", seconds: 40, cpuMs: 0, deaths: 0, retries: 0, drove: 0, log: [],
      stages: [{ stage: 0, type: "go", seconds: 30, drive: 0, fight: 0, presses: 0, work: 0, workPresses: 0, starts: 0, timer: 60, used: 30, texts: [] }],
    };
    const plan = { missions: [{ quest: quest.id, kind: "story" }] } as unknown as MissionPlan;
    const r = openHumanPass({ spec, worldFor: () => ({}) as never, runs: [run], balance: {}, plan, difficulty: "standard" }, HUMAN_OPEN.budgetMs);
    const said = r.issues.find((i) => i.code === "human.timer_tight" && i.path.startsWith("quests["))!.message;
    expect(said).not.toContain("a person at the controls");
    expect(said).toContain(`when our ${TEST_PLAYER.average} replayed it`);
  });
});
