/**
 * `telemetry/calibration.json`: people against the bot, for stream G's human model. Pooled
 * over every game's latest version with play data; each row carries its sample size and a
 * confidence, and the bot fields are null where no baseline exists.
 */
import { Calibration, type TelemetryKind } from "@gen/spec";
import { ATTEMPT_SLOTS, type GameAcc, type VerAcc } from "./acc";
import { baselineKey, type Baseline, type Baselines } from "./baseline";
import { histQuantile, histQuartiles, histMerge, type Hist } from "./hist";
import {
  bossStats, confidenceOf, difficultyOf, finished, kindOf, latestVersion, stageRefs, type Difficulty,
} from "./summary";
import { countQuartiles, isoTime, listQuantile, listQuartiles, ratio, roundQuartiles, sig3, share } from "./util";

export interface PlayedGame {
  game: string;
  version: number;
  kind: TelemetryKind;
  difficulty: Difficulty;
  v: VerAcc;
  base: Baseline | null;
}

/** Every game's latest version with sessions that began, with its baseline; sorted by game id. */
export function playedGames(accs: readonly GameAcc[], baselines: Baselines = {}): PlayedGame[] {
  const out: PlayedGame[] = [];
  for (const acc of accs) {
    const latest = latestVersion(acc);
    if (!latest || latest[1].began <= 0) continue;
    const [version, v] = latest;
    out.push({
      game: acc.game, version, kind: kindOf(v), difficulty: difficultyOf(v), v,
      base: baselines[baselineKey(acc.game, version)] ?? null,
    });
  }
  return out.sort((a, b) => (a.game < b.game ? -1 : a.game > b.game ? 1 : 0));
}

const DIFFS: Difficulty[] = ["relaxed", "standard", "tough"];
const cmp = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

export interface CalibrationOptions {
  /** Maps an objective type to stream G's step kind (go, talk, use, collect, defeat, boss, drive, craft, build); without it `pace` is empty. */
  stepKind?: (objective: string) => string | null;
}

interface StepGroup {
  objective: string;
  kind: TelemetryKind;
  n: number;
  stages: number;
  games: Set<string>;
  dt: Hist;
  bot: number[];
  ratios: number[];
  falls: number;
  help: number;
  stuck: number;
  reach: number;
  done: number;
}

interface BossGroup {
  sessions: number;
  fights: number;
  wins: number;
  games: Set<string>;
  wonAt: number[];
  quitAt: number[];
  winDt: Hist;
  botS: number[];
  botA: number[];
}

function newBossGroup(): BossGroup {
  return {
    sessions: 0, fights: 0, wins: 0, games: new Set(), wonAt: new Array(ATTEMPT_SLOTS).fill(0),
    quitAt: new Array(ATTEMPT_SLOTS).fill(0), winDt: {}, botS: [], botA: [],
  };
}

function addBosses(g: BossGroup, p: PlayedGame): void {
  let maxFights = 0;
  for (const [ref, b] of Object.entries(p.v.bosses)) {
    const st = bossStats(b);
    if (st.fights <= 0) continue;
    maxFights = Math.max(maxFights, st.fights);
    g.fights += st.fights;
    g.wins += st.wins;
    g.games.add(p.game);
    st.wonAt.forEach((n, i) => (g.wonAt[i] += n));
    st.quitAt.forEach((n, i) => (g.quitAt[i] += n));
    histMerge(g.winDt, b.winDt);
    const bot = p.base?.bosses[ref];
    if (bot) {
      g.botS.push(bot.seconds);
      g.botA.push(bot.attempts);
    }
  }
  // Sessions that fought any boss are not countable without a join; the game's most fought boss is a floor.
  g.sessions += maxFights;
}

function cumulative(wonAt: number[], upto: number, fights: number): number {
  let s = 0;
  for (let i = 0; i < upto; i++) s += wonAt[i]!;
  return share(s, fights);
}

const medianOf = (xs: number[]) => {
  const m = listQuantile(xs, 0.5);
  return m === null ? null : sig3(m);
};

export function buildCalibration(
  accs: readonly GameAcc[], baselines: Baselines = {}, now: number, options: CalibrationOptions = {},
): Calibration {
  const games = playedGames(accs, baselines);

  /* steps */
  const steps = new Map<string, StepGroup>();
  const pace = new Map<string, number[]>();
  for (const p of games) {
    for (const r of stageRefs(p.v)) {
      const s = r.s;
      if (!s.k || s.reach <= 0) continue;
      const key = `${p.kind}|${s.k}`;
      let g = steps.get(key);
      if (!g) {
        g = { objective: s.k, kind: p.kind, n: 0, stages: 0, games: new Set(), dt: {}, bot: [], ratios: [], falls: 0, help: 0, stuck: 0, reach: 0, done: 0 };
        steps.set(key, g);
      }
      g.n += s.dones;
      g.stages++;
      g.games.add(p.game);
      histMerge(g.dt, s.dt);
      g.falls += s.falls;
      g.help += s.help;
      g.stuck += Object.values(s.stuck).reduce((a, n) => a + n, 0);
      g.reach += s.reach;
      g.done += finished(s);
      const bot = p.base?.stages[`${r.quest}:${r.stage}`];
      const human = histQuantile(s.dt, 0.5);
      if (bot !== undefined && bot > 0 && human !== null) {
        g.bot.push(bot);
        g.ratios.push(human / bot);
        const step = options.stepKind?.(s.k);
        if (step) (pace.get(step) ?? pace.set(step, []).get(step)!).push(human / bot);
      }
    }
  }
  const stepRows = [...steps.values()]
    .sort((a, b) => cmp(a.kind, b.kind) || cmp(a.objective, b.objective))
    .map((g) => ({
      objective: g.objective,
      kind: g.kind,
      n: g.n,
      stages: g.stages,
      games: g.games.size,
      humanS: roundQuartiles(histQuartiles(g.dt)) ?? { p25: 0, p50: 0, p75: 0 },
      botS: medianOf(g.bot),
      ratio: listQuartiles(g.ratios),
      fallsPer: sig3(ratio(g.falls, g.n)),
      helpPer: sig3(ratio(g.help, g.n)),
      stuckPer: sig3(ratio(g.stuck, g.n)),
      dropRate: share(g.reach - g.done, g.reach),
      confidence: confidenceOf(g.reach),
    }));

  /* bosses, per difficulty and kind, and per difficulty */
  const bossGroups = new Map<string, { difficulty: Difficulty; kind: TelemetryKind; g: BossGroup }>();
  const bossDiff = new Map<Difficulty, BossGroup>();
  for (const p of games) {
    if (Object.keys(p.v.bosses).length === 0) continue;
    const key = `${p.kind}|${p.difficulty}`;
    const row = bossGroups.get(key) ?? { difficulty: p.difficulty, kind: p.kind, g: newBossGroup() };
    bossGroups.set(key, row);
    addBosses(row.g, p);
    const d = bossDiff.get(p.difficulty) ?? newBossGroup();
    bossDiff.set(p.difficulty, d);
    addBosses(d, p);
  }
  const bossRows = [...bossGroups.values()]
    .filter((r) => r.g.fights > 0)
    .sort((a, b) => cmp(a.kind, b.kind) || DIFFS.indexOf(a.difficulty) - DIFFS.indexOf(b.difficulty))
    .map(({ difficulty, kind, g }) => ({
      difficulty,
      kind,
      sessions: g.sessions,
      fights: g.fights,
      games: g.games.size,
      winRate: share(g.wins, g.fights),
      wonBy: {
        a1: cumulative(g.wonAt, 1, g.fights),
        a2: cumulative(g.wonAt, 2, g.fights),
        a3: cumulative(g.wonAt, 3, g.fights),
        a5: cumulative(g.wonAt, 5, g.fights),
        a8: cumulative(g.wonAt, 8, g.fights),
      },
      attemptsToWin: countQuartiles(g.wonAt, (i) => i + 1),
      attemptsBeforeQuit: countQuartiles(g.quitAt, (i) => i + 1),
      winS: roundQuartiles(histQuartiles(g.winDt)),
      botWinS: medianOf(g.botS),
      botAttempts: medianOf(g.botA),
      confidence: confidenceOf(g.fights),
    }));
  const bossesByDifficulty: Calibration["bossesByDifficulty"] = {};
  for (const d of DIFFS) {
    const g = bossDiff.get(d);
    if (!g || g.fights <= 0) continue;
    bossesByDifficulty[d] = {
      wonByAttempt: g.wonAt.slice(0, 8).map((n) => share(n, g.fights)),
      quit: share(g.fights - g.wins, g.fights),
      n: g.fights,
    };
  }

  /* boss pace: people's winning attempt against the bot's, per boss */
  if (options.stepKind) {
    for (const p of games) {
      for (const [ref, b] of Object.entries(p.v.bosses)) {
        const bot = p.base?.bosses[ref];
        const human = histQuantile(b.winDt, 0.5);
        if (bot && bot.seconds > 0 && human !== null) (pace.get("boss") ?? pace.set("boss", []).get("boss")!).push(human / bot.seconds);
      }
    }
  }
  const paceOut: Calibration["pace"] = {};
  for (const step of [...pace.keys()].sort()) {
    const xs = pace.get(step)!;
    paceOut[step] = { ratio: sig3(listQuantile(xs, 0.5)!), n: xs.length };
  }

  /* falls outside boss fights */
  interface FallGroup { sessions: number; minutes: number; falls: number; bot: number[] }
  const fallGroups = new Map<string, { difficulty: Difficulty; kind: TelemetryKind; g: FallGroup }>();
  const fallDiff = new Map<Difficulty, FallGroup>();
  const addFalls = (g: FallGroup, p: PlayedGame) => {
    g.sessions += p.v.began;
    g.minutes += p.v.played10 / 600;
    g.falls += p.v.falls - p.v.fallsBoss;
    if (p.base?.fallsPer10min !== undefined) g.bot.push(p.base.fallsPer10min);
  };
  for (const p of games) {
    const key = `${p.kind}|${p.difficulty}`;
    const row = fallGroups.get(key) ?? { difficulty: p.difficulty, kind: p.kind, g: { sessions: 0, minutes: 0, falls: 0, bot: [] } };
    fallGroups.set(key, row);
    addFalls(row.g, p);
    const d = fallDiff.get(p.difficulty) ?? { sessions: 0, minutes: 0, falls: 0, bot: [] };
    fallDiff.set(p.difficulty, d);
    addFalls(d, p);
  }
  const fallRows = [...fallGroups.values()]
    .sort((a, b) => cmp(a.kind, b.kind) || DIFFS.indexOf(a.difficulty) - DIFFS.indexOf(b.difficulty))
    .map(({ difficulty, kind, g }) => ({
      difficulty,
      kind,
      sessions: g.sessions,
      minutes: sig3(g.minutes),
      per10min: sig3(ratio(g.falls, g.minutes) * 10),
      botPer10min: medianOf(g.bot),
      confidence: confidenceOf(g.sessions),
    }));
  const fallsByDifficulty: Calibration["fallsByDifficulty"] = {};
  for (const d of DIFFS) {
    const g = fallDiff.get(d);
    if (g) fallsByDifficulty[d] = { per10min: sig3(ratio(g.falls, g.minutes) * 10), n: g.sessions };
  }

  return Calibration.parse({
    v: 1,
    generatedAt: isoTime(now),
    sessions: games.reduce((s, p) => s + p.v.began, 0),
    games: games.length,
    steps: stepRows,
    bosses: bossRows,
    falls: fallRows,
    pace: paceOut,
    bossesByDifficulty,
    fallsByDifficulty,
  });
}
