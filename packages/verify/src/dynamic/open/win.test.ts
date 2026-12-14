/**
 * Finishing the finale must win (study round A, sky-shepherd-01): the open playtest used to count
 * "finale quest done" as passed and never looked at the game's mode, so a game whose win named
 * something the finale does not do shipped unwinnable.
 */
import { describe, expect, it } from "vitest";
import { parseSpec, type GameSpec } from "@gen/spec";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import { buildWorld } from "@gen/worldgen";
import { missionPlan } from "../../open/plan";
import { OPEN_CAPS, missionIssues, playMission, replayFromBoss } from "./playtest";

const clone = (s: GameSpec): GameSpec => parseSpec(JSON.parse(JSON.stringify(s)));

describe("the finale wins the game", () => {
  const sound = clone(OPEN_FIXTURES.open_saltmarrow!);
  const seed = 1;
  const finale = missionPlan(sound).missions.find((m) => m.kind === "finale")!;
  // The boss fight is not what is tested here: it is made short, as auto-balance multipliers would.
  const easy = { balance: { "glass_queen.hp": 0.15, "glass_queen.damage": 0.15 } };

  it("a sound game: the finale's run ends with the game won", () => {
    const { run, sim } = playMission(sound, buildWorld(sound, seed), seed, finale, easy);
    expect(run.outcome).toBe("done");
    expect(sim.state.mode).toBe("won");
    expect(missionIssues(sound, run)).toEqual([]);
  }, 240_000);

  it("a win the finale does not bring about: the run is not a pass and the issue names the win", () => {
    const broken = clone(sound);
    broken.win = { ...broken.win, kind: "flag", ref: "a_lever_nobody_pulls" };
    const { run, sim } = playMission(broken, buildWorld(broken, seed), seed, finale, easy);
    expect(sim.state.quests.find((q) => q.id === finale.quest)?.state).toBe("done");
    expect(sim.state.mode).not.toBe("won");
    expect(run.outcome).toBe("softlock");
    expect(run.noWin).toBe(true);
    const issues = missionIssues(broken, run);
    expect(issues.map((i) => i.code)).toEqual(["playtest.open_finale_no_win"]);
    expect(issues[0]!.severity).toBe("error");
    expect(issues[0]!.path).toBe("win");
  }, 240_000);

  it("a finale replayed from its boss fight (auto-balance's confirmation) passes only when the game is won (code review 4, 11b)", () => {
    const broken = clone(sound);
    broken.win = { ...broken.win, kind: "flag", ref: "a_lever_nobody_pulls" };
    const world = buildWorld(broken, seed);
    const { run } = playMission(broken, world, seed, finale, easy);
    const st = run.bossStarts?.[0];
    expect(st, "the finale's boss fight was saved").toBeDefined();
    const re = replayFromBoss(broken, world, seed, st!, "finale", easy.balance, OPEN_CAPS.finale);
    expect(re.outcome).toBe("softlock");
    expect(re.noWin).toBe(true);
    expect(missionIssues(broken, { ...run, ...re }).map((i) => i.code)).toEqual(["playtest.open_finale_no_win"]);
    // The same replay of a sound game wins.
    const ok = replayFromBoss(sound, buildWorld(sound, seed), seed, st!, "finale", easy.balance, OPEN_CAPS.finale);
    expect(ok.outcome).toBe("done");
  }, 240_000);
});
