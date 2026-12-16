/**
 * Sample files for the readers' tests (stream G's human model, stream F's reference cards,
 * the pipeline's lessons block): the aggregator's real output on synthetic people's sessions
 * over every floor. Nine games in three kinds and two difficulties, with baselines, where
 * people are clearly slower than the bot (pace ratios about 1.5 to 3) and bosses take several
 * attempts. The city games' quests are missions (an escort stage failed and given up often), and
 * every finish carries a reading time; `game.sample.json` is the file of one city game, with
 * its missions section. `samples.test.ts` regenerates them from the same seeds and fails when the
 * committed files in `fixtures/` differ, so they can never drift from the aggregator.
 */
import type { Calibration, GameSummary, Lessons, TelemetryIndex } from "@gen/spec";
import type { GameAcc } from "./acc";
import { baselineKey, type Baselines } from "./baseline";
import { buildCalibration } from "./calibration";
import { buildIndex } from "./catalog";
import { buildLessons } from "./lessons";
import { summarizeGame } from "./summary";
import { accOf, closedFor, type SynthGame } from "./testing";

export const SAMPLE_NOW = Date.UTC(2026, 11, 14, 12);

/** Objective type to stream G's nine step kinds (a local copy: G's own mapping is not in this package). */
export function sampleStepKind(objective: string): string | null {
  const map: Record<string, string> = {
    reach: "go", escort: "go", discover: "go", tail: "go", chase: "go", escape: "go",
    talk: "talk", activate: "use", choice: "talk",
    collect: "collect", deliver: "collect", gather: "collect",
    defeat: "defeat", clear: "defeat", defend: "defeat", survive: "defeat", destroy: "defeat",
    drive: "drive", race: "drive", steal: "drive",
    craft: "craft", build: "build",
  };
  return map[objective] ?? null;
}

interface SampleGame {
  game: SynthGame;
  /** People's median over the bot's, per objective type (default `slow`). */
  slow: number;
  per?: Record<string, number>;
}

const top = (n: number): SampleGame => ({
  slow: 2,
  game: {
    id: `sampletop0${n}`, kind: "top", diff: "standard",
    quests: [
      { id: "q_town", stages: [{ k: "reach", medianS: 30, help: 0.1 }, { k: "talk", medianS: 12 }] },
      { id: "q_wood", stages: [{ k: "collect", medianS: 90, falls: 0.4, stuck: 0.2 }, { k: "activate", medianS: 40, drop: 0.05 }, { k: "defeat", medianS: 70, falls: 0.6 }] },
    ],
    boss: { ref: "boss_warden", winP: 0.35, medianWinS: 80, patience: 6 },
    foes: ["slime", "bat"],
    read: 3,
  },
});

const side = (n: number): SampleGame => ({
  slow: 2.5,
  game: {
    id: `sampleside${n}`, kind: "side", diff: "tough",
    quests: [
      { id: "q_climb", stages: [{ k: "reach", medianS: 120, drop: 0.3, falls: 1.5, help: 0.3 }, { k: "collect", medianS: 60, falls: 0.8 }] },
      { id: "q_keep", stages: [{ k: "defeat", medianS: 90, falls: 1 }] },
    ],
    boss: { ref: "boss_tyrant", winP: 0.22, medianWinS: 110, patience: 8 },
    area: { id: "cliffs", w: 200, h: 40 },
    foes: ["crawler"],
    read: 2,
  },
});

const city = (n: number): SampleGame => ({
  slow: 1.6,
  per: { escort: 3 },
  game: {
    id: `samplecity${n}`, kind: "open_city", diff: "standard",
    quests: [
      { id: "m_first", mission: "story", stages: [{ k: "reach", medianS: 40 }, { k: "talk", medianS: 10 }] },
      {
        id: "m_ride", mission: "story",
        stages: [
          { k: "drive", medianS: 60, drop: 0.02, fail: 0.1 },
          { k: "escort", medianS: 150, drop: 0.45, stuck: 0.5, fail: 0.4, giveUp: 0.35, abandon: 0.05 },
          { k: "reach", medianS: 30 },
        ],
      },
    ],
    read: 5,
    boss: { ref: "boss_kingpin", winP: 0.4, medianWinS: 60, patience: 5 },
    area: { id: "harbour", w: 160, h: 160 },
    foes: ["thug"],
  },
});

const GAMES: SampleGame[] = [1, 2, 3].flatMap((n) => [top(n), side(n), city(n)]);

function baselines(): Baselines {
  const out: Baselines = {};
  for (const { game, slow, per } of GAMES) {
    const stages: Record<string, number> = {};
    game.quests.forEach((q) => q.stages.forEach((s, i) => (stages[`${q.id}:${i}`] = s.medianS / (per?.[s.k] ?? slow))));
    const b = game.boss!;
    out[baselineKey(game.id, 1)] = { stages, bosses: { [b.ref]: { attempts: 1, seconds: b.medianWinS / slow } }, fallsPer10min: 0.6 };
  }
  return out;
}

export function sampleAccs(): GameAcc[] {
  return GAMES.map(({ game }, i) => accOf(game, 40, 500 + i));
}

/** The three sample files, exactly as the export would write them for these games. */
export function sampleFiles(): { calibration: Calibration; index: TelemetryIndex; lessons: Lessons; game: GameSummary } {
  const accs = sampleAccs();
  const base = baselines();
  const city = GAMES.findIndex((g) => g.game.kind === "open_city");
  return {
    calibration: buildCalibration(accs, base, SAMPLE_NOW, { stepKind: sampleStepKind, baseline: "profile" }),
    index: buildIndex(accs, SAMPLE_NOW),
    lessons: buildLessons(accs, base, SAMPLE_NOW),
    game: summarizeGame(accs[city]!, SAMPLE_NOW, null, undefined, { closed: closedFor(GAMES[city]!.game) }),
  };
}
