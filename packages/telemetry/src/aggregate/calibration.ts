/**
 * `telemetry/calibration.json`: people against the bot, for stream G's human model. Built
 * from people's play in every game's latest content epoch; automated sessions never reach it.
 *
 * Robust by construction, because the input is an anonymous channel: every number is a
 * per-game value first (a median over the game's stages, a share of its fights) and then the
 * median across games, never a pooled mean over sessions, so one game with many sessions (or one
 * sender flooding it) moves a number at most to the next game's value. Ratios are clamped to
 * [RATIO_MIN, RATIO_MAX] and shares to [0, 1]. A row is "ok" only from
 * TELEMETRY_LIMITS.minSessionsForConfidence sessions in minGamesForConfidence distinct games;
 * the blocks G acts on (`pace`, `paceByDifficulty`, `bossesByDifficulty`, `fallsByDifficulty`)
 * leave a key out below those floors.
 */
import { Calibration, type TelemetryKind } from "@gen/spec";
import { ATTEMPT_SLOTS, type GameAcc, type VerAcc } from "./acc";
import { baselineKey, type Baseline, type Baselines } from "./baseline";
import { humanView, type EpochMap } from "./epoch";
import { histCount, histQuantile, histMerge, type Hist } from "./hist";
import {
  bossStats, confidenceAcross, difficultyOf, finished, humanOk, kindOf, passesFloors, stageRefs, type Difficulty,
} from "./summary";
import { countQuartiles, getOwn, isoTime, listQuantile, listQuartiles, ratio, sig3 } from "./util";

/** People's time over the bot's is clamped to this range before any median. */
export const RATIO_MIN = 0.25;
export const RATIO_MAX = 8;
export const clampRatio = (x: number) => Math.min(RATIO_MAX, Math.max(RATIO_MIN, x));
const clampShare = (x: number) => Math.min(1, Math.max(0, x));

export interface PlayedGame {
  game: string;
  /** Newest version with people's data in the epoch, the epoch's first version, and its versions with data (descending). */
  version: number;
  epoch: number;
  versions: number[];
  kind: TelemetryKind;
  difficulty: Difficulty;
  /** People's play merged over the epoch. */
  v: VerAcc;
  /** The baseline of the newest version in the epoch that has one. */
  base: Baseline | null;
}

/**
 * Every game's people's play in its latest content epoch, with its baseline; sorted by game id.
 *
 * The one place that decides which games count across games: lessons, the calibration's rows
 * and the blocks G acts on all read this list. A game is in it only when its own confidence is
 * "ok" (`humanOk`: TELEMETRY_LIMITS.minSessionsForConfidence sessions AND minPeopleForConfidence
 * people), so one sender's sessions, or a game few people played, never move a cross-game number.
 */
export function playedGames(accs: readonly GameAcc[], baselines: Baselines = {}, epochs: EpochMap = {}): PlayedGame[] {
  const out: PlayedGame[] = [];
  for (const acc of accs) {
    const view = humanView(acc, getOwn(epochs, acc.game));
    if (!view || !humanOk(view.v)) continue;
    const withBase = view.versions.find((n) => getOwn(baselines, baselineKey(acc.game, n)));
    out.push({
      game: acc.game, version: view.version, epoch: view.epoch, versions: view.versions,
      kind: kindOf(view.v), difficulty: difficultyOf(view.v), v: view.v,
      base: withBase === undefined ? null : getOwn(baselines, baselineKey(acc.game, withBase))!,
    });
  }
  return out.sort((a, b) => (a.game < b.game ? -1 : a.game > b.game ? 1 : 0));
}

const DIFFS: Difficulty[] = ["relaxed", "standard", "tough"];
const cmp = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);
const med = (xs: readonly number[]) => listQuantile(xs, 0.5);
const medSig = (xs: readonly number[]) => {
  const m = med(xs);
  return m === null ? null : sig3(m);
};
const push = <K, V>(m: Map<K, V[]>, k: K, v: V) => (m.get(k) ?? m.set(k, []).get(k)!).push(v);

export interface CalibrationOptions {
  /** Maps an objective type to stream G's step kind (go, talk, use, collect, defeat, boss, drive, craft, build); without it `pace` is empty. */
  stepKind?: (objective: string) => string | null;
  /** What the bot side of every ratio is (default "profile": the human profile that proved each game). */
  baseline?: "profile" | "bot";
  /** Versions that begin a content epoch, per game (default: one epoch). */
  epochs?: EpochMap;
}

/** One game's numbers for one objective type. */
interface StepGame {
  humanS: number | null;
  bot: number | null;
  ratio: number | null;
  fallsPer: number;
  helpPer: number;
  stuckPer: number;
  drop: number;
  /** Median reading time over the game's finishes of such stages, null without readings. */
  readS: number | null;
}

interface StepGroup {
  objective: string;
  kind: TelemetryKind;
  n: number;
  stages: number;
  reach: number;
  games: StepGame[];
}

/** One game's boss fights, as per-game values. */
interface BossGame {
  fights: number;
  maxFights: number;
  winRate: number;
  wonBy: number[];
  /** Share won at attempt 1..8 (not cumulative) and share never won. */
  at: number[];
  quit: number;
  attemptsToWin: number | null;
  attemptsBeforeQuit: number | null;
  winS: number | null;
  botS: number | null;
  botA: number | null;
}

function bossGame(p: PlayedGame): BossGame | null {
  let fights = 0;
  let maxFights = 0;
  let wins = 0;
  const wonAt = new Array(ATTEMPT_SLOTS).fill(0);
  const quitAt = new Array(ATTEMPT_SLOTS).fill(0);
  const winDt: Hist = {};
  const botS: number[] = [];
  const botA: number[] = [];
  for (const [ref, b] of Object.entries(p.v.bosses)) {
    const st = bossStats(b);
    if (st.fights <= 0) continue;
    fights += st.fights;
    maxFights = Math.max(maxFights, st.fights);
    wins += st.wins;
    st.wonAt.forEach((n, i) => (wonAt[i] += n));
    st.quitAt.forEach((n, i) => (quitAt[i] += n));
    histMerge(winDt, b.winDt);
    const bot = getOwn(p.base?.bosses, ref);
    if (bot) {
      botS.push(bot.seconds);
      botA.push(bot.attempts);
    }
  }
  if (fights <= 0) return null;
  const cum = (upto: number) => clampShare(wonAt.slice(0, upto).reduce((s, n) => s + n, 0) / fights);
  return {
    fights, maxFights,
    winRate: clampShare(wins / fights),
    wonBy: [1, 2, 3, 5, 8].map(cum),
    at: wonAt.slice(0, 8).map((n) => clampShare(n / fights)),
    quit: clampShare((fights - wins) / fights),
    attemptsToWin: countQuartiles(wonAt, (i) => i + 1)?.p50 ?? null,
    attemptsBeforeQuit: countQuartiles(quitAt, (i) => i + 1)?.p50 ?? null,
    winS: histQuantile(winDt, 0.5),
    botS: med(botS),
    botA: med(botA),
  };
}

/** Element-wise medians of per-game distributions, scaled so the shares and `quit` sum to 1. */
function medianDistribution(games: BossGame[]): { wonByAttempt: number[]; quit: number } {
  const at = Array.from({ length: 8 }, (_, i) => med(games.map((g) => g.at[i]!)) ?? 0);
  const quit = med(games.map((g) => g.quit)) ?? 0;
  const total = at.reduce((s, x) => s + x, 0) + quit;
  if (total <= 0) return { wonByAttempt: at.map(() => 0), quit: 0 };
  return { wonByAttempt: at.map((x) => sig3(clampShare(x / total))), quit: sig3(clampShare(quit / total)) };
}

const quart = (xs: number[]) => listQuartiles(xs);
const nn = (xs: (number | null)[]) => xs.filter((x): x is number => x !== null);

export function buildCalibration(
  accs: readonly GameAcc[], baselines: Baselines = {}, now: number, options: CalibrationOptions = {},
): Calibration {
  const games = playedGames(accs, baselines, options.epochs);

  /* steps: per game, then across games */
  const steps = new Map<string, StepGroup>();
  /** step kind to per-game ratios, pooled and per difficulty, with the stages and sessions behind them. */
  interface PaceAcc { ratios: number[]; stages: number; sessions: number }
  const pace = new Map<string, PaceAcc>();
  const paceDiff = new Map<string, PaceAcc>();
  const addPace = (m: Map<string, PaceAcc>, key: string, r: number, stages: number, sessions: number) => {
    const x = m.get(key) ?? m.set(key, { ratios: [], stages: 0, sessions: 0 }).get(key)!;
    x.ratios.push(r);
    x.stages += stages;
    x.sessions += sessions;
  };
  /** Per difficulty: each game's median reading time, the readings behind them, and the sessions. */
  interface ReadAcc { medians: number[]; n: number; sessions: number }
  const reading = new Map<Difficulty, ReadAcc>();
  for (const p of games) {
    interface Mine { dt: Hist; read: Hist; bots: number[]; ratios: number[]; n: number; stages: number; falls: number; help: number; stuck: number; reach: number; done: number }
    const mine = new Map<string, Mine>();
    const gamePace = new Map<string, number[]>();
    const gameRead: Hist = {};
    for (const r of stageRefs(p.v)) {
      const s = r.s;
      if (!s.k || s.reach <= 0) continue;
      const m = mine.get(s.k) ?? mine.set(s.k, { dt: {}, read: {}, bots: [], ratios: [], n: 0, stages: 0, falls: 0, help: 0, stuck: 0, reach: 0, done: 0 }).get(s.k)!;
      m.n += s.dones - (s.replays ?? 0);
      m.stages++;
      histMerge(m.dt, s.dt);
      if (s.read) {
        histMerge(m.read, s.read);
        histMerge(gameRead, s.read);
      }
      m.falls += s.falls;
      m.help += s.help;
      m.stuck += Object.values(s.stuck).reduce((a, n) => a + n, 0);
      m.reach += s.reach;
      m.done += finished(s);
      const bot = p.base?.stages[`${r.quest}:${r.stage}`];
      const human = histQuantile(s.dt, 0.5);
      if (bot !== undefined && bot > 0 && human !== null) {
        m.bots.push(bot);
        m.ratios.push(clampRatio(human / bot));
        const step = options.stepKind?.(s.k);
        if (step) push(gamePace, step, clampRatio(human / bot));
      }
    }
    if (options.stepKind) {
      for (const [ref, b] of Object.entries(p.v.bosses)) {
        const bot = getOwn(p.base?.bosses, ref);
        const human = histQuantile(b.winDt, 0.5);
        if (bot && bot.seconds > 0 && human !== null) push(gamePace, "boss", clampRatio(human / bot.seconds));
      }
    }
    for (const [k, m] of mine) {
      const key = `${p.kind}|${k}`;
      const g = steps.get(key) ?? steps.set(key, { objective: k, kind: p.kind, n: 0, stages: 0, reach: 0, games: [] }).get(key)!;
      g.n += m.n;
      g.stages += m.stages;
      g.reach += m.reach;
      g.games.push({
        humanS: histQuantile(m.dt, 0.5), bot: med(m.bots), ratio: med(m.ratios),
        fallsPer: ratio(m.falls, m.n), helpPer: ratio(m.help, m.n), stuckPer: ratio(m.stuck, m.n),
        drop: clampShare(ratio(m.reach - m.done, m.reach)),
        readS: histQuantile(m.read, 0.5),
      });
    }
    const readMed = histQuantile(gameRead, 0.5);
    if (readMed !== null) {
      const x = reading.get(p.difficulty) ?? reading.set(p.difficulty, { medians: [], n: 0, sessions: 0 }).get(p.difficulty)!;
      x.medians.push(readMed);
      x.n += histCount(gameRead);
      x.sessions += p.v.began;
    }
    for (const [step, rs] of gamePace) {
      addPace(pace, step, med(rs)!, rs.length, p.v.began);
      addPace(paceDiff, `${p.difficulty}|${step}`, med(rs)!, rs.length, p.v.began);
    }
  }
  const stepRows = [...steps.values()]
    .sort((a, b) => cmp(a.kind, b.kind) || cmp(a.objective, b.objective))
    .map((g) => ({
      objective: g.objective,
      kind: g.kind,
      n: g.n,
      stages: g.stages,
      games: g.games.length,
      humanS: quart(nn(g.games.map((x) => x.humanS))) ?? { p25: 0, p50: 0, p75: 0 },
      botS: medSig(nn(g.games.map((x) => x.bot))),
      ratio: quart(nn(g.games.map((x) => x.ratio))),
      fallsPer: sig3(med(g.games.map((x) => x.fallsPer)) ?? 0),
      helpPer: sig3(med(g.games.map((x) => x.helpPer)) ?? 0),
      stuckPer: sig3(med(g.games.map((x) => x.stuckPer)) ?? 0),
      dropRate: sig3(med(g.games.map((x) => x.drop)) ?? 0),
      readS: quart(nn(g.games.map((x) => x.readS))),
      confidence: confidenceAcross(g.reach, g.games.length),
    }));

  const paceOut: Calibration["pace"] = {};
  for (const step of [...pace.keys()].sort()) {
    const x = pace.get(step)!;
    if (passesFloors(x.sessions, x.ratios.length)) paceOut[step] = { ratio: sig3(clampRatio(med(x.ratios)!)), n: x.stages };
  }
  const paceByDifficulty: Calibration["paceByDifficulty"] = {};
  for (const key of [...paceDiff.keys()].sort()) {
    const x = paceDiff.get(key)!;
    if (!passesFloors(x.sessions, x.ratios.length)) continue;
    const [d, step] = key.split("|") as [Difficulty, string];
    (paceByDifficulty[d] ??= {})[step] = { ratio: sig3(clampRatio(med(x.ratios)!)), n: x.stages };
  }

  /* bosses, per difficulty and kind, and per difficulty */
  const bossGroups = new Map<string, { difficulty: Difficulty; kind: TelemetryKind; games: BossGame[] }>();
  const bossDiff = new Map<Difficulty, BossGame[]>();
  for (const p of games) {
    const b = bossGame(p);
    if (!b) continue;
    const key = `${p.kind}|${p.difficulty}`;
    (bossGroups.get(key) ?? bossGroups.set(key, { difficulty: p.difficulty, kind: p.kind, games: [] }).get(key)!).games.push(b);
    push(bossDiff, p.difficulty, b);
  }
  const bossRows = [...bossGroups.values()]
    .sort((a, b) => cmp(a.kind, b.kind) || DIFFS.indexOf(a.difficulty) - DIFFS.indexOf(b.difficulty))
    .map(({ difficulty, kind, games: gs }) => {
      const fights = gs.reduce((s, g) => s + g.fights, 0);
      const wonBy = [0, 1, 2, 3, 4].map((i) => sig3(med(gs.map((g) => g.wonBy[i]!)) ?? 0));
      return {
        difficulty,
        kind,
        sessions: gs.reduce((s, g) => s + g.maxFights, 0),
        fights,
        games: gs.length,
        winRate: sig3(med(gs.map((g) => g.winRate)) ?? 0),
        wonBy: { a1: wonBy[0]!, a2: wonBy[1]!, a3: wonBy[2]!, a5: wonBy[3]!, a8: wonBy[4]! },
        attemptsToWin: quart(nn(gs.map((g) => g.attemptsToWin))),
        attemptsBeforeQuit: quart(nn(gs.map((g) => g.attemptsBeforeQuit))),
        winS: quart(nn(gs.map((g) => g.winS))),
        botWinS: medSig(nn(gs.map((g) => g.botS))),
        botAttempts: medSig(nn(gs.map((g) => g.botA))),
        confidence: confidenceAcross(fights, gs.length),
      };
    });
  const bossesByDifficulty: Calibration["bossesByDifficulty"] = {};
  for (const d of DIFFS) {
    const gs = bossDiff.get(d);
    if (!gs) continue;
    const fights = gs.reduce((s, g) => s + g.fights, 0);
    if (!passesFloors(fights, gs.length)) continue;
    bossesByDifficulty[d] = { ...medianDistribution(gs), n: fights };
  }

  /* falls outside boss fights: per game per ten minutes, then the median */
  interface FallGroup { sessions: number; minutes: number; per10: number[]; bot: number[] }
  const newFall = (): FallGroup => ({ sessions: 0, minutes: 0, per10: [], bot: [] });
  const fallGroups = new Map<string, { difficulty: Difficulty; kind: TelemetryKind; g: FallGroup }>();
  const fallDiff = new Map<Difficulty, FallGroup>();
  const addFalls = (g: FallGroup, p: PlayedGame) => {
    const minutes = p.v.played10 / 600;
    g.sessions += p.v.began;
    g.minutes += minutes;
    if (minutes > 0) g.per10.push(((p.v.falls - p.v.fallsBoss) / minutes) * 10);
    if (p.base?.fallsPer10min !== undefined) g.bot.push(p.base.fallsPer10min);
  };
  for (const p of games) {
    const key = `${p.kind}|${p.difficulty}`;
    addFalls((fallGroups.get(key) ?? fallGroups.set(key, { difficulty: p.difficulty, kind: p.kind, g: newFall() }).get(key)!).g, p);
    addFalls(fallDiff.get(p.difficulty) ?? fallDiff.set(p.difficulty, newFall()).get(p.difficulty)!, p);
  }
  const fallRows = [...fallGroups.values()]
    .sort((a, b) => cmp(a.kind, b.kind) || DIFFS.indexOf(a.difficulty) - DIFFS.indexOf(b.difficulty))
    .map(({ difficulty, kind, g }) => ({
      difficulty,
      kind,
      sessions: g.sessions,
      minutes: sig3(g.minutes),
      per10min: sig3(med(g.per10) ?? 0),
      botPer10min: medSig(g.bot),
      confidence: confidenceAcross(g.sessions, g.per10.length),
    }));
  const fallsByDifficulty: Calibration["fallsByDifficulty"] = {};
  for (const d of DIFFS) {
    const g = fallDiff.get(d);
    if (g && passesFloors(g.sessions, g.per10.length)) fallsByDifficulty[d] = { per10min: sig3(med(g.per10)!), n: g.sessions };
  }

  const readingByDifficulty: Calibration["readingByDifficulty"] = {};
  for (const d of DIFFS) {
    const x = reading.get(d);
    if (x && passesFloors(x.sessions, x.medians.length)) readingByDifficulty[d] = { p50: sig3(med(x.medians)!), n: x.n };
  }

  return Calibration.parse({
    v: 1,
    generatedAt: isoTime(now),
    sessions: games.reduce((s, p) => s + p.v.began, 0),
    games: games.length,
    baseline: options.baseline ?? "profile",
    steps: stepRows,
    bosses: bossRows,
    falls: fallRows,
    pace: paceOut,
    paceByDifficulty,
    bossesByDifficulty,
    fallsByDifficulty,
    readingByDifficulty,
  });
}
