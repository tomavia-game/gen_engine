/**
 * Two rules of the open-world human pass (code review 5, h6 and h7): a survival game's first light is judged against
 * nightfall, not the dusk warning, and only the finale may end a mission run with the game won.
 */
import { describe, expect, it } from "vitest";
import { CLOCK, HUMAN, type GameSpec } from "@gen/spec";
import { finished, nightCheck, secondsToNightfall, type StageEstimate } from "./human";
import type { MissionRun } from "./playtest";

const clock = { startHour: 8, dayLength: 2, nights: true };
const toNight = ((CLOCK.night - clock.startHour) / 24) * CLOCK.dayLength[1]!;

/** A survival game whose first mission's second stage builds a campfire, reached `at` seconds into the game. */
function game(at: number) {
  const spec = {
    open: { clock },
    blocks: [{ id: "campfire", light: 1 }, { id: "plank" }],
    quests: [{ id: "q1", title: "Light a fire", stages: [{ objective: { type: "gather", ref: "plank" } }, { objective: { type: "build", ref: "campfire" } }] }],
  } as unknown as GameSpec;
  const chain = [{ quest: "q1", kind: "story", outcome: "done", stages: [{ stage: 0 }, { stage: 1 }] }] as unknown as MissionRun[];
  const est = new Map<string, StageEstimate>([
    ["q1:0", { key: "q1:0", seconds: at - 5, clock: 0, read: 0 }],
    ["q1:1", { key: "q1:1", seconds: 5, clock: 0, read: 0 }],
  ]);
  return nightCheck(spec, chain, est, HUMAN.average);
}

describe("survival nights against a person's pace (h6)", () => {
  it("the deadline is nightfall: the start hour to the night hour of the day's length, the warning not taken off", () => {
    expect(secondsToNightfall(clock)).toBe(toNight);
  });

  it("a fire lit after the dusk warning but before nightfall is in time; one lit after nightfall is not", () => {
    expect(game(toNight - CLOCK.duskWarning / 2)).toEqual([]);
    const late = game(toNight + 10);
    expect(late).toHaveLength(1);
    expect(late[0]!.code).toBe("human.timer_tight");
    expect(late[0]!.message).toContain(`Night falls ${Math.round(toNight)} s into the game`);
  });
});

describe("a finished mission (h7)", () => {
  it("a story mission is finished when its quest is done; a game won during it is not a finish (only the finale wins)", () => {
    expect(finished({ kind: "story", outcome: "done" })).toBe(true);
    expect(finished({ kind: "story", outcome: "won" })).toBe(false);
    expect(finished({ kind: "finale", outcome: "won" })).toBe(true);
    expect(finished({ kind: "finale", outcome: "done" })).toBe(true);
    expect(finished({ kind: "finale", outcome: "timeout" })).toBe(false);
  });
});
