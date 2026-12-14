import { describe, expect, it } from "vitest";
import { GameSummary, TELEMETRY_LIMITS } from "@gen/spec";
import { newGameAcc, type GameAcc } from "./acc";
import { summarizeGame } from "./summary";
import { SAMPLE_GAME as GAME, closedFor, foldThrough, synthSessions, type SynthGame } from "./testing";
import { stableJson } from "./util";

const NOW = Date.UTC(2026, 11, 14, 12);

function accOf(game: SynthGame, sessions: number, seed: number): { acc: GameAcc; ids: string[] } {
  const acc = newGameAcc(game.id);
  const batches = synthSessions(game, sessions, seed);
  foldThrough(acc, batches, closedFor(game));
  return { acc, ids: [...new Set(batches.map((b) => b.s))] };
}

describe("game summary", () => {
  const { acc } = accOf(GAME, 300, 5);
  const s = summarizeGame(acc, NOW);

  it("validates and puts the accumulator last", () => {
    expect(GameSummary.safeParse(s).success).toBe(true);
    const keys = Object.keys(JSON.parse(stableJson(s)));
    expect(keys[keys.length - 1]).toBe("acc");
    expect(keys[0]).toBe("v");
  });

  it("counts who reached and finished each stage, in play order", () => {
    expect(s.stages.map((x) => `${x.quest}#${x.stage}`)).toEqual([
      "q_intro#0", "q_intro#1", "q_main#0", "q_main#1", "q_main#2",
    ]);
    const intro = s.stages[0]!;
    expect(intro.reached).toBe(300);
    expect(intro.finished).toBe(300);
    const escort = s.stages[3]!;
    expect(escort.objective).toBe("escort");
    expect(escort.reached).toBe(300);
    expect(escort.finished / escort.reached).toBeGreaterThan(0.5);
    expect(escort.finished / escort.reached).toBeLessThan(0.7);
    expect(s.stages[4]!.reached).toBe(escort.finished);
    expect(escort.stuck).toBeGreaterThan(0);
    expect(escort.help).toBeGreaterThan(0);
  });

  it("gives medians near the sessions' medians", () => {
    const collect = s.stages[2]!;
    expect(Math.abs(collect.medianS! - 90) / 90).toBeLessThan(0.15);
    const escort = s.stages[3]!;
    expect(Math.abs(escort.medianS! - 200) / 200).toBeLessThan(0.15);
  });

  it("ranks where people quit", () => {
    expect(s.quits[0]).toMatchObject({ quest: "q_main", stage: 1 });
    expect(s.quits[0]!.share).toBeGreaterThan(0.3);
    expect(s.fared.quitAt).toBe("q_main#1");
    expect(s.fared.pastFirst).toBe(1);
  });

  it("gives boss wins by attempt", () => {
    const b = s.bosses[0]!;
    expect(b.boss).toBe("boss_wyrm");
    expect(b.fights).toBe(s.stages[4]!.finished);
    expect(Math.abs(b.wonAt.a1 - 0.4)).toBeLessThan(0.1);
    expect(Math.abs(b.wonAt.a2 - 0.24)).toBeLessThan(0.1);
    expect(b.winRate).toBeGreaterThan(0.85);
    expect(Math.abs(b.medianWinS! - 80) / 80).toBeLessThan(0.2);
    expect(b.medianHpLeftAtLoss).toBeGreaterThan(20);
    expect(s.replayed.find((r) => r.what === "boss")!.times).toBe(b.attempts - b.fights);
    expect(s.fared.wins).toBe(b.wins);
  });

  it("says what is exact and what is estimated", () => {
    expect(s.notes.join(" ")).toMatch(/exact counts/);
    expect(s.notes.join(" ")).toMatch(/median time played when each session ended/);
    expect(s.fared.minutes).toBeGreaterThan(0);
    expect(s.fared.minutesToWin).toBeGreaterThan(s.fared.minutes * 0.5);
  });
});

describe("privacy", () => {
  it("leaves positions out below the floor and marks low confidence", () => {
    const two = summarizeGame(accOf(GAME, 2, 1).acc, NOW);
    expect(two.heat).toEqual([]);
    expect(two.hotspots).toEqual([]);
    expect(two.confidence).toBe("low");
    expect(JSON.stringify(two.acc)).not.toMatch(/"grid":\{"/);
    expect(two.notes.join(" ")).toMatch(/left out under 3 sessions/);

    const five = summarizeGame(accOf(GAME, 5, 2).acc, NOW);
    expect(five.heat.length).toBe(1);
    expect(five.hotspots.length).toBeGreaterThan(0);
    expect(five.confidence).toBe("low");

    const twelve = summarizeGame(accOf(GAME, 12, 3).acc, NOW);
    expect(twelve.confidence).toBe("ok");
    expect(TELEMETRY_LIMITS.minSessionsForConfidence).toBeLessThanOrEqual(12);
  });

  it("never writes a session id", () => {
    const { acc, ids } = accOf(GAME, 20, 4);
    const text = stableJson(summarizeGame(acc, NOW));
    for (const id of ids) expect(text).not.toContain(id);
  });

  it("downsamples the heat grid to coarse levels", () => {
    const big: SynthGame = { ...GAME, id: "gamebig01", area: { id: "wide", w: 600, h: 200 } };
    const s = summarizeGame(accOf(big, 30, 6).acc, NOW);
    const h = s.heat[0]!;
    expect(Math.max(h.w, h.h)).toBeLessThanOrEqual(32);
    expect(h.rows.length).toBe(h.h);
    for (const row of h.rows) expect(row).toMatch(/^[.1-9]+$/);
    expect(h.rows.join("")).toContain("9");
    // The recorder's shape for 600 by 200 tiles is 13-tile cells, 47 by 16; two cells a side make one.
    expect(h.size).toBe(26);
  });
});
