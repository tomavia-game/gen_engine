import { describe, expect, it } from "vitest";
import { Calibration, Lessons, TelemetryIndex } from "@gen/spec";
import { baselineFromAcc, baselineKey, type Baselines } from "./baseline";
import { buildCalibration } from "./calibration";
import { buildIndex } from "./catalog";
import { LESSON_FLOOR, buildLessons, lessonsMarkdown } from "./lessons";
import { SAMPLE_GAME, accOf, type SynthGame } from "./testing";

const NOW = Date.UTC(2026, 11, 14, 12);

const city = (n: number): SynthGame => ({
  id: `citygame${n}`,
  kind: "open_city",
  quests: [
    { id: "m_first", stages: [{ k: "reach", medianS: 40 }, { k: "talk", medianS: 10 }] },
    { id: "m_ride", stages: [{ k: "drive", medianS: 60, drop: 0.02 }, { k: "escort", medianS: 150, drop: 0.45, stuck: 0.5 }, { k: "reach", medianS: 30 }] },
  ],
  boss: { ref: "boss_kingpin", winP: 0.5, medianWinS: 60, patience: 5 },
});
const top = (n: number): SynthGame => ({
  id: `topgame0${n}`,
  kind: "top",
  diff: "relaxed",
  quests: [{ id: "q_go", stages: [{ k: "reach", medianS: 30 }, { k: "collect", medianS: 80, drop: 0.03, falls: 0.4 }, { k: "defeat", medianS: 50 }] }],
});

const cities = [1, 2, 3, 4].map((n) => accOf(city(n), 40, 100 + n));
const tops = [1, 2, 3].map((n) => accOf(top(n), 40, 200 + n));
const all = [...cities, ...tops];

/** The bot is three times faster on escorts and 1.5 times on everything else. */
function botBaselines(): Baselines {
  const out: Baselines = {};
  for (const n of [1, 2, 3, 4]) {
    const g = city(n);
    const stages: Record<string, number> = {};
    g.quests.forEach((q) => q.stages.forEach((s, i) => (stages[`${q.id}:${i}`] = s.medianS / (s.k === "escort" ? 3 : 1.5))));
    out[baselineKey(g.id, 1)] = { stages, bosses: { boss_kingpin: { attempts: 1, seconds: 40 } }, fallsPer10min: 0.5 };
  }
  return out;
}

describe("index", () => {
  it("lists every game with its numbers, sorted", () => {
    const idx = buildIndex([...all].reverse(), NOW);
    expect(TelemetryIndex.safeParse(idx).success).toBe(true);
    expect(idx.games.map((g) => g.game)).toEqual([...all.map((a) => a.game)].sort());
    expect(idx.sessions).toBe(280);
    const c = idx.games.find((g) => g.game === "citygame1")!;
    expect(c.kind).toBe("open_city");
    expect(c.quitAt).toBe("m_ride#1");
    expect(c.confidence).toBe("ok");
  });
});

describe("lessons", () => {
  it("finds the seeded bad objective with its numbers", () => {
    const l = buildLessons(all, botBaselines(), NOW);
    expect(Lessons.safeParse(l).success).toBe(true);
    const escort = l.lessons.find((x) => x.id === "objective.escort.open_city")!;
    expect(escort).toBeDefined();
    let reached = 0;
    let finished = 0;
    for (const a of cities) {
      reached += a.versions["1"]!.stages["m_ride#1"]!.reach;
      finished += a.versions["1"]!.stages["m_ride#1"]!.done;
    }
    expect(escort.numbers.reached).toBe(reached);
    expect(escort.games).toBe(4);
    expect(escort.sessions).toBe(reached);
    expect(escort.numbers.dropRate).toBeCloseTo(1 - finished / reached, 2);
    expect(escort.numbers.timeVsBot).toBeGreaterThan(2.4);
    expect(escort.numbers.timeVsBot).toBeLessThan(3.6);
    expect(escort.text).toMatch(/^In city open worlds, \d+% of players who start a stage that asks them to escort someone never finish it/);
    expect(escort.text).toMatch(/times as long as the playtest bot\.$/);
    expect(escort.confidence).toBe("ok");
    // It ranks first: it is the furthest from its group.
    expect(l.lessons[0]!.id).toBe("objective.escort.open_city");
    for (const x of l.lessons) {
      expect(x.text.length).toBeLessThanOrEqual(240);
      for (const g of all) expect(x.text).not.toContain(g.game);
      expect(x.sessions).toBeGreaterThanOrEqual(LESSON_FLOOR.sessions);
      expect(x.games).toBeGreaterThanOrEqual(LESSON_FLOOR.games);
    }
    // Deterministic, whatever the order of the games.
    expect(buildLessons([...all].reverse(), botBaselines(), NOW)).toEqual(l);
  });

  it("says nothing under the floors", () => {
    const small = buildLessons([accOf(city(9), 8, 1)], {}, NOW);
    expect(small.lessons).toEqual([]);
    // Under the confidence floors (10 sessions, 5 people) a game is not used across games at all.
    expect(small.sessions).toBe(0);
    const one = buildLessons([accOf(city(8), 60, 2)], {}, NOW);
    expect(one.lessons).toEqual([]);
    expect(lessonsMarkdown(one)).toMatch(/No lessons yet/);
    // The empty page says what it is waiting for, and how much scripted play was left out.
    const empty = lessonsMarkdown({ v: 1, generatedAt: "2026-12-14T00:00:00.000Z", sessions: 0, games: 0, lessons: [], automatedLeftOut: { sessions: 31, games: 6 } });
    expect(empty).toContain("No lessons yet. A game's own numbers appear once it has been played from 3 addresses or on 3 days (an address on a day stands in for a person), and a lesson needs at least");
    expect(empty).toContain("so far 0 people's sessions are counted.");
    expect(empty).toContain("Scripted play is not counted here: 31 automated sessions in 6 games");
  });

  it("writes a readable page", () => {
    const md = lessonsMarkdown(buildLessons(all, botBaselines(), NOW));
    expect(md).toMatch(/^# Lessons from play\n/);
    expect(md).toMatch(/## Kinds of step\n\n- In city open worlds/);
  });

  it("flags a first step many players never finish", () => {
    const hard = (n: number): SynthGame => ({ ...top(n), id: `hardgame${n}`, kind: "side", quests: [{ id: "q_a", stages: [{ k: "reach", medianS: 90, drop: 0.4 }, { k: "reach", medianS: 30 }] }] });
    const l = buildLessons([...tops, ...[1, 2, 3].map((n) => accOf(hard(n), 40, 300 + n))], {}, NOW);
    const on = l.lessons.find((x) => x.id === "onboarding.first_step.side")!;
    expect(on).toBeDefined();
    expect(on.numbers.pastFirst).toBeLessThan(0.75);
    expect(on.text).toMatch(/^In side-view games, \d+% of players never finish the first story step \(3 games, 120 players\)/);
  });
});

describe("calibration", () => {
  it("has people's numbers without baselines and nulls on the bot side", () => {
    const c = buildCalibration(all, {}, NOW);
    expect(Calibration.safeParse(c).success).toBe(true);
    expect(c.sessions).toBe(280);
    expect(c.games).toBe(7);
    const esc = c.steps.find((s) => s.objective === "escort" && s.kind === "open_city")!;
    expect(esc.stages).toBe(4);
    expect(esc.botS).toBeNull();
    expect(esc.ratio).toBeNull();
    expect(esc.dropRate).toBeGreaterThan(0.3);
    expect(Math.abs(esc.humanS.p50 - 150) / 150).toBeLessThan(0.15);
    expect(c.pace).toEqual({});
    const boss = c.bosses.find((b) => b.kind === "open_city")!;
    expect(boss.difficulty).toBe("standard");
    expect(Math.abs(boss.wonBy.a1 - 0.5)).toBeLessThan(0.1);
    expect(boss.wonBy.a2).toBeGreaterThan(boss.wonBy.a1);
    expect(boss.attemptsToWin!.p50).toBeGreaterThanOrEqual(1);
    expect(boss.botWinS).toBeNull();
    const byDiff = c.bossesByDifficulty.standard!;
    expect(byDiff.wonByAttempt).toHaveLength(8);
    expect(Math.abs(byDiff.wonByAttempt[0]! - 0.5)).toBeLessThan(0.1);
    expect(byDiff.quit).toBeCloseTo(1 - boss.winRate, 2);
    expect(c.fallsByDifficulty.relaxed!.n).toBe(120);
    expect(c.falls.find((f) => f.kind === "top")!.per10min).toBeGreaterThan(0);
  });

  it("sets people against the bot with baselines", () => {
    const stepKind = (k: string) => ({ reach: "go", talk: "talk", escort: "go", drive: "drive" })[k] ?? null;
    const c = buildCalibration(all, botBaselines(), NOW, { stepKind });
    expect(Calibration.safeParse(c).success).toBe(true);
    const esc = c.steps.find((s) => s.objective === "escort")!;
    expect(Math.abs(esc.ratio!.p50 - 3) / 3).toBeLessThan(0.15);
    expect(esc.botS).toBe(50);
    expect(c.pace.drive!.n).toBe(4);
    expect(Math.abs(c.pace.drive!.ratio - 1.5) / 1.5).toBeLessThan(0.15);
    expect(c.pace.boss!.n).toBe(4);
    const boss = c.bosses.find((b) => b.kind === "open_city")!;
    expect(boss.botWinS).toBe(40);
    expect(boss.botAttempts).toBe(1);
    expect(c.falls.find((f) => f.kind === "open_city")!.botPer10min).toBe(0.5);
  });

  it("derives a baseline from bot sessions folded into an accumulator", () => {
    const b = baselineFromAcc(accOf(SAMPLE_GAME, 30, 4))!;
    expect(Math.abs(b.stages["q_main:0"]! - 90) / 90).toBeLessThan(0.2);
    expect(b.bosses.boss_wyrm!.attempts).toBeGreaterThan(1);
    expect(b.fallsPer10min).toBeGreaterThan(0);
  });
});
