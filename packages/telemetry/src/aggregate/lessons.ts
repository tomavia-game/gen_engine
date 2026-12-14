/**
 * `telemetry/lessons.json` and `LESSONS.md`: findings across games. Each lesson is one plain
 * sentence written by code from its numbers, with its sample size. A lesson exists only when
 * its numbers pass a floor (enough players and games) and say something (a rate clearly
 * worse than the rest of its group, or a plain failure such as many players never getting
 * past the first step; win rates by difficulty and length are reported either way); lessons
 * are ranked by how far they are from the norm.
 *
 * Every rate is a per-game value first and then the median across games, so one game (or one
 * sender flooding it) cannot set a lesson; the counts behind them only decide whether a gap is
 * significant. A lesson's subject is a vocabulary id or a fixed word (`isLessonSubject`) and
 * its text is built from fixed templates, the vocabulary's own words and numbers: nothing a
 * client sent can reach it.
 */
import {
  LESSON_LENGTHS, LESSON_TEXT, Lessons, TELEMETRY_KINDS, TELEMETRY_LIMITS, isLessonSubject,
  type Lesson, type TelemetryKind,
} from "@gen/spec";
import type { GameAcc } from "./acc";
import type { Baselines } from "./baseline";
import { clampRatio, playedGames, type PlayedGame } from "./calibration";
import type { EpochMap } from "./epoch";
import { histQuantile } from "./hist";
import { bossStats, endsOf, finished, firstStage, minutesPerSession, stageRefs, type Difficulty } from "./summary";
import { getOwn, isoDay, listQuantile, ratio, sig3 } from "./util";

/** Below these a finding is not reported at all. */
export const LESSON_FLOOR = { sessions: 20, games: 2 } as const;
/** From these on a finding is marked "ok"; between the floor and here it is "low". */
export const LESSON_OK = { sessions: 30, games: TELEMETRY_LIMITS.minGamesForConfidence } as const;
export const MAX_LESSONS = 40;
/** A rate "differs" from its group when it is at least this far off, in shares, and this many standard errors. */
const MIN_GAP = 0.1;
const MIN_Z = 3;
/** Absolute floors that make a lesson worth saying on their own. */
const FIRST_STEP_PASS = 0.8;
const BOSS_NEVER_WON = 0.3;

type Kind = TelemetryKind | "all";

const KIND_LABEL: Record<Kind, string> = {
  side: "side-view games",
  top: "top-down games",
  open_city: "city open worlds",
  open_survival: "survival open worlds",
  all: "all kinds of game",
};

/** What a stage of each objective type asks of the player, in plain words. */
const OBJECTIVE_VERB: Record<string, string> = {
  reach: "go to a place", defeat: "defeat enemies or a boss", collect: "collect items", talk: "talk to someone",
  deliver: "bring items to someone", activate: "use switches or other objects", survive: "stay alive for a time",
  choice: "make a choice", defend: "protect something", clear: "clear an area of enemies",
  escape: "lose a pursuit", chase: "catch someone who flees", race: "race through checkpoints",
  escort: "escort someone", steal: "take a vehicle and drive it away", destroy: "destroy things",
  gather: "gather materials", craft: "craft items", build: "build", drive: "drive somewhere",
  tail: "follow someone without being seen", discover: "find new places", tame: "tame an animal",
  job: "do a side job", buy: "buy a property",
};

const CAUSE_LABEL: Record<string, string> = {
  enemy: "enemies", boss: "bosses", hazard: "hazards", fall: "falling into pits or off ledges",
  law: "the police", need: "hunger or other needs", time: "running out of time",
};
const PLAIN_CAUSES = new Set(["hazard", "fall", "law", "need", "time", "unknown"]);

const LENGTHS: { id: (typeof LESSON_LENGTHS)[number]; label: string; max: number }[] = [
  { id: LESSON_LENGTHS[0], label: "under 10 minutes", max: 10 },
  { id: LESSON_LENGTHS[1], label: "10 to 30 minutes", max: 30 },
  { id: LESSON_LENGTHS[2], label: "30 to 60 minutes", max: 60 },
  { id: LESSON_LENGTHS[3], label: "over an hour", max: Infinity },
];

const med = (xs: readonly number[]) => listQuantile(xs, 0.5);

interface Candidate extends Lesson {
  score: number;
}

const pct = (x: number) => `${Math.round(x * 100)}%`;
const times = (x: number) => (x >= 10 ? String(Math.round(x)) : x.toFixed(1));
const sample = (games: number, n: number, unit = "players") => `(${games} ${games === 1 ? "game" : "games"}, ${n} ${unit})`;

function propDiffers(p: number, n: number, p0: number): boolean {
  const q = Math.min(0.98, Math.max(0.02, p0));
  const z = Math.abs(p - q) / Math.sqrt((q * (1 - q)) / n);
  return z >= MIN_Z && Math.abs(p - p0) >= MIN_GAP;
}

function rateDiffers(count: number, exposure: number, r0: number): boolean {
  const expected = r0 * exposure;
  const z = Math.abs(count - expected) / Math.sqrt(Math.max(expected, 1));
  const r = ratio(count, exposure);
  const rel = r0 > 0 ? r / r0 : Infinity;
  return z >= MIN_Z && (rel >= 1.5 || rel <= 1 / 1.5);
}

function passes(sessions: number, games: number): boolean {
  return sessions >= LESSON_FLOOR.sessions && games >= LESSON_FLOOR.games;
}

function lesson(
  topic: Lesson["topic"], subject: string, kind: Kind, main: string, extra: string | null,
  numbers: Record<string, number | null>, sessions: number, games: number, score: number,
): Candidate {
  const full = extra ? `${main}; ${extra}.` : `${main}.`;
  const nums: Record<string, number> = {};
  for (const [k, v] of Object.entries(numbers)) if (v !== null && Number.isFinite(v)) nums[k] = sig3(v);
  return {
    id: `${topic}.${subject}.${kind}`,
    topic, subject, kind,
    text: full.length <= 240 ? full : `${main}.`,
    numbers: nums,
    sessions, games,
    confidence: sessions >= LESSON_OK.sessions && games >= LESSON_OK.games ? "ok" : "low",
    score,
  };
}

/** The kind groups: each kind with data, and "all" when more than one kind has data. */
function groups(games: PlayedGame[]): { kind: Kind; games: PlayedGame[] }[] {
  const out: { kind: Kind; games: PlayedGame[] }[] = [];
  for (const k of TELEMETRY_KINDS) {
    const g = games.filter((p) => p.kind === k);
    if (g.length) out.push({ kind: k, games: g });
  }
  if (out.length > 1) out.push({ kind: "all", games });
  return out;
}

function capitalize(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/* ------------------------------------------------------------ objective */

function objectiveLessons(games: PlayedGame[]): Candidate[] {
  const out: Candidate[] = [];
  for (const { kind, games: gs } of groups(games)) {
    /** Per game and objective type: reached, finished, stuck, help, per-stage time ratios against the bot. */
    interface Per { reach: number; done: number; stuck: number; help: number; ratios: number[] }
    const per = new Map<string, Map<string, Per>>();
    for (const p of gs) {
      const mine = new Map<string, Per>();
      per.set(p.game, mine);
      for (const r of stageRefs(p.v)) {
        const s = r.s;
        if (!s.k || s.reach <= 0) continue;
        const o = mine.get(s.k) ?? mine.set(s.k, { reach: 0, done: 0, stuck: 0, help: 0, ratios: [] }).get(s.k)!;
        o.reach += s.reach;
        o.done += finished(s);
        o.stuck += Object.values(s.stuck).reduce((a, n) => a + n, 0);
        o.help += s.help;
        const bot = p.base?.stages[`${r.quest}:${r.stage}`];
        const human = histQuantile(s.dt, 0.5);
        if (bot && bot > 0 && human !== null) o.ratios.push(clampRatio(human / bot));
      }
    }
    const kinds = new Set<string>();
    for (const m of per.values()) for (const k of m.keys()) kinds.add(k);
    for (const k of [...kinds].sort()) {
      const drops: number[] = [];
      const others: number[] = [];
      const ratios: number[] = [];
      const otherRatios: number[] = [];
      let reach = 0;
      let done = 0;
      let stuck = 0;
      let help = 0;
      const kindsSeen = new Set<string>();
      for (const p of gs) {
        const m = per.get(p.game)!;
        const o = m.get(k);
        let reachO = 0;
        let doneO = 0;
        const rO: number[] = [];
        for (const [x, y] of m) if (x !== k) {
          reachO += y.reach;
          doneO += y.done;
          rO.push(...y.ratios);
        }
        if (reachO > 0) others.push(1 - doneO / reachO);
        if (rO.length) otherRatios.push(med(rO)!);
        if (!o) continue;
        kindsSeen.add(p.kind);
        drops.push(1 - o.done / o.reach);
        if (o.ratios.length) ratios.push(med(o.ratios)!);
        reach += o.reach;
        done += o.done;
        stuck += o.stuck;
        help += o.help;
      }
      if (!passes(reach, drops.length)) continue;
      if (kind === "all" && kindsSeen.size < 2) continue;
      const drop = med(drops)!;
      const normDrop = med(others);
      const r = med(ratios);
      const r0 = med(otherRatios);
      const verb = getOwn(OBJECTIVE_VERB, k) ?? "complete a step of that kind";
      const numbers = {
        dropRate: drop, groupDropRate: normDrop, reached: reach, finished: done,
        timeVsBot: r, groupTimeVsBot: r0, stuckPer: ratio(stuck, reach), helpPer: ratio(help, reach),
      };
      const sampleText = sample(drops.length, reach);
      // Only stages that lose clearly more players than the rest are worth a designer's time.
      if (normDrop !== null && drop > normDrop && propDiffers(drop, reach, normDrop)) {
        const main = `In ${KIND_LABEL[kind]}, ${pct(drop)} of players who start a stage that asks them to ${verb} never finish it, against ${pct(normDrop)} for other stages ${sampleText}`;
        const extra = r !== null ? `it takes people a median of ${times(r)} times as long as the playtest bot` : null;
        out.push(lesson("objective", k, kind, main, extra, numbers, reach, drops.length, Math.abs(drop - normDrop)));
      } else if (r !== null && r0 !== null && ratios.length >= 2 && r / r0 >= 1.5) {
        const main = `In ${KIND_LABEL[kind]}, people take a median of ${times(r)} times as long as the playtest bot on stages that ask them to ${verb}, against ${times(r0)} times on other stages ${sampleText}`;
        out.push(lesson("objective", k, kind, main, null, numbers, reach, drops.length, Math.min(1, Math.abs(Math.log(r / r0)) / Math.log(4))));
      }
    }
  }
  return out;
}

/**
 * Open worlds: for an objective type, the share of mission stage attempts that end in a fail or
 * the mission being given up, against the mission stages of other types. Attempts are a stage's
 * starts (a retry starts it again). An abandon right after a fail is the same attempt, and the
 * counts cannot pair them, so abandons after fails are estimated as fails not followed by a
 * retry: ended = fails + max(0, abandons - max(0, fails - retries)), at most the attempts.
 * Same floors as every lesson, by sessions that reached such stages and games; the subject is
 * the objective's vocabulary id. Per kind of open world only (no "all" group).
 */
function missionLessons(games: PlayedGame[]): Candidate[] {
  const out: Candidate[] = [];
  for (const kind of ["open_city", "open_survival"] as const) {
    const gs = games.filter((p) => p.kind === kind);
    if (gs.length < LESSON_FLOOR.games) continue;
    interface Per { tries: number; ended: number; reach: number }
    const per = new Map<string, Map<string, Per>>();
    for (const p of gs) {
      const mine = new Map<string, Per>();
      per.set(p.game, mine);
      for (const r of stageRefs(p.v)) {
        const s = r.s;
        if (!s.k || s.starts <= 0 || !getOwn(p.v.quests, r.quest)?.mk) continue;
        const o = mine.get(s.k) ?? mine.set(s.k, { tries: 0, ended: 0, reach: 0 }).get(s.k)!;
        const afterFail = Math.max(0, s.fail - s.retry);
        o.tries += s.starts;
        o.ended += Math.min(s.starts, s.fail + Math.max(0, s.abandon - afterFail));
        o.reach += s.reach;
      }
    }
    const kinds = new Set<string>();
    for (const m of per.values()) for (const k of m.keys()) kinds.add(k);
    for (const k of [...kinds].sort()) {
      const rates: number[] = [];
      const others: number[] = [];
      let tries = 0;
      let ended = 0;
      let reach = 0;
      for (const p of gs) {
        const m = per.get(p.game)!;
        let triesO = 0;
        let endedO = 0;
        for (const [x, y] of m) if (x !== k) {
          triesO += y.tries;
          endedO += y.ended;
        }
        if (triesO > 0) others.push(endedO / triesO);
        const o = m.get(k);
        if (!o) continue;
        rates.push(o.ended / o.tries);
        tries += o.tries;
        ended += o.ended;
        reach += o.reach;
      }
      if (!passes(reach, rates.length)) continue;
      const rate = med(rates)!;
      const norm = med(others);
      if (norm === null || rate <= norm || !propDiffers(rate, tries, norm)) continue;
      const verb = getOwn(OBJECTIVE_VERB, k) ?? "complete a step of that kind";
      const main = `In ${KIND_LABEL[kind]}, ${pct(rate)} of tries at mission stages that ask players to ${verb} fail or are given up, against ${pct(norm)} for other mission stages ${sample(rates.length, tries, "tries")}`;
      out.push(lesson("objective", k, kind, main, null,
        { missionEndRate: rate, groupMissionEndRate: norm, tries, ended, reached: reach }, reach, rates.length, Math.abs(rate - norm)));
    }
  }
  return out;
}

/* ----------------------------------------------------- boss, difficulty */

function bossLessons(games: PlayedGame[]): Candidate[] {
  const out: Candidate[] = [];
  for (const { kind, games: gs } of groups(games)) {
    interface G { fights: number; first: number; never: number; sessions: number; kind: string }
    const by = new Map<Difficulty, G[]>();
    for (const p of gs) {
      let fights = 0;
      let wins = 0;
      let first = 0;
      for (const b of Object.values(p.v.bosses)) {
        const st = bossStats(b);
        fights += st.fights;
        wins += st.wins;
        first += st.wonAt[0]!;
      }
      if (fights <= 0) continue;
      const list = by.get(p.difficulty) ?? by.set(p.difficulty, []).get(p.difficulty)!;
      list.push({ fights, first: first / fights, never: Math.max(0, 1 - wins / fights), sessions: p.v.began, kind: p.kind });
    }
    for (const d of ["relaxed", "standard", "tough"] as const) {
      const xs = by.get(d);
      if (!xs) continue;
      const fights = xs.reduce((s, x) => s + x.fights, 0);
      if (!passes(fights, xs.length)) continue;
      if (kind === "all" && new Set(xs.map((x) => x.kind)).size < 2) continue;
      const others = [...by.entries()].filter(([k]) => k !== d).flatMap(([, v]) => v);
      const first = med(xs.map((x) => x.first))!;
      const never = med(xs.map((x) => x.never))!;
      const norm = med(others.map((x) => x.first));
      const differs = norm !== null && first < norm && propDiffers(first, fights, norm);
      if (!differs && never < BOSS_NEVER_WON) continue;
      const where = kind === "all" ? `On ${d} difficulty` : `In ${KIND_LABEL[kind]} on ${d} difficulty`;
      const main = `${where}, players beat a boss on the first try in ${pct(first)} of fights and never beat it in ${pct(never)} ${sample(xs.length, fights, "fights")}`;
      const extra = norm !== null ? `at other difficulties ${pct(norm)} win on the first try` : null;
      const score = Math.max(norm !== null ? Math.abs(first - norm) : 0, never - 0.2);
      const sessions = xs.reduce((s, x) => s + x.sessions, 0);
      out.push(lesson("boss", d, kind, main, extra, { firstTryWin: first, neverWon: never, groupFirstTryWin: norm, fights }, sessions, xs.length, score));
    }
  }
  return out;
}

const winRate = (p: PlayedGame) => endsOf(p.v).won / p.v.began;

function difficultyLessons(games: PlayedGame[]): Candidate[] {
  const out: Candidate[] = [];
  for (const { kind, games: gs } of groups(games)) {
    for (const d of ["relaxed", "standard", "tough"] as const) {
      const mine = gs.filter((p) => p.difficulty === d);
      const others = gs.filter((p) => p.difficulty !== d);
      const began = mine.reduce((s, p) => s + p.v.began, 0);
      if (!passes(began, mine.length) || others.length === 0) continue;
      if (kind === "all" && new Set(mine.map((p) => p.kind)).size < 2) continue;
      const rate = med(mine.map(winRate))!;
      const norm = med(others.map(winRate))!;
      if (!propDiffers(rate, began, norm)) continue;
      const where = kind === "all" ? `On ${d} difficulty` : `In ${KIND_LABEL[kind]} on ${d} difficulty`;
      const main = `${where}, ${pct(rate)} of players win the game, against ${pct(norm)} at other difficulties ${sample(mine.length, began)}`;
      out.push(lesson("difficulty", d, kind, main, null, { winRate: rate, groupWinRate: norm, players: began }, began, mine.length, Math.abs(rate - norm)));
    }
  }
  return out;
}

/* ----------------------------------------------------------- onboarding */

function onboardingLessons(games: PlayedGame[]): Candidate[] {
  const out: Candidate[] = [];
  const pastOf = (p: PlayedGame): number | null => {
    const f = firstStage(p.v);
    return f ? Math.min(finished(f.s), p.v.began) / p.v.began : null;
  };
  for (const { kind, games: gs } of groups(games)) {
    const used = gs.filter((p) => pastOf(p) !== null);
    const began = used.reduce((s, p) => s + p.v.began, 0);
    if (!passes(began, used.length)) continue;
    const others = games.filter((p) => kind !== "all" && p.kind !== kind && pastOf(p) !== null);
    const rate = med(used.map((p) => pastOf(p)!))!;
    const norm = med(others.map((p) => pastOf(p)!));
    const differs = norm !== null && rate < norm && propDiffers(rate, began, norm);
    if (!differs && rate >= FIRST_STEP_PASS) continue;
    const t = med(used.map((p) => histQuantile(firstStage(p.v)!.s.tDone, 0.5)).filter((x): x is number => x !== null));
    const helpPer = med(used.map((p) => p.v.helpEarly / p.v.began))!;
    const main = `In ${KIND_LABEL[kind]}, ${pct(1 - rate)} of players never finish the first story step ${sample(used.length, began)}`;
    const extra = t !== null
      ? `those who do take a median of ${times(t / 60)} minutes, and players open the help ${times(helpPer)} times in their first three minutes`
      : null;
    const score = Math.max(norm !== null ? Math.abs(rate - norm) : 0, FIRST_STEP_PASS - rate);
    out.push(lesson("onboarding", "first_step", kind, main, extra,
      { pastFirst: rate, groupPastFirst: norm, firstStepMedianS: t, earlyHelpPer: helpPer, players: began }, began, used.length, score));
  }
  return out;
}

/* ------------------------------------------------------------- mechanic */

function causeOf(by: string, bosses: Record<string, unknown>): string {
  if (PLAIN_CAUSES.has(by)) return by;
  if (Object.prototype.hasOwnProperty.call(bosses, by)) return "boss";
  return "enemy";
}

function mechanicLessons(games: PlayedGame[]): Candidate[] {
  /** Per kind of game: per game, falls per minute by cause; minutes, sessions, falls. */
  interface K { rates: Map<string, number>[]; minutes: number; sessions: number; falls: Map<string, number> }
  const per = new Map<TelemetryKind, K>();
  for (const p of games) {
    const minutes = p.v.played10 / 600;
    if (minutes <= 0) continue;
    const x = per.get(p.kind) ?? per.set(p.kind, { rates: [], minutes: 0, sessions: 0, falls: new Map() }).get(p.kind)!;
    x.minutes += minutes;
    x.sessions += p.v.began;
    const counts = new Map<string, number>();
    for (const [by, n] of Object.entries(p.v.fallBy)) {
      const c = causeOf(by, p.v.bosses);
      counts.set(c, (counts.get(c) ?? 0) + n);
      x.falls.set(c, (x.falls.get(c) ?? 0) + n);
    }
    x.rates.push(new Map([...counts].map(([c, n]) => [c, n / minutes])));
  }
  const out: Candidate[] = [];
  if (per.size < 2) return out;
  const rateOf = (gs: Map<string, number>[], cause: string) => med(gs.map((g) => g.get(cause) ?? 0));
  for (const [kind, x] of [...per.entries()].sort(([a], [b]) => (a < b ? -1 : 1))) {
    if (!passes(x.sessions, x.rates.length)) continue;
    const others = [...per.entries()].filter(([k]) => k !== kind).map(([, v]) => v);
    const otherRates = others.flatMap((v) => v.rates);
    for (const cause of [...x.falls.keys()].sort()) {
      if (cause === "unknown") continue;
      // A cause other kinds of game do not have (no bosses, no police) is no finding.
      if (!others.some((v) => (v.falls.get(cause) ?? 0) > 0)) continue;
      const r = rateOf(x.rates, cause)!;
      const r0 = rateOf(otherRates, cause)!;
      if (r <= r0 || r0 <= 0 || !rateDiffers(r * x.minutes, x.minutes, r0)) continue;
      const main = `In ${KIND_LABEL[kind]}, players are knocked down by ${getOwn(CAUSE_LABEL, cause) ?? "other things"} ${times(r * 10)} times per ten minutes of play, against ${times(r0 * 10)} in other kinds of game ${sample(x.rates.length, x.sessions)}`;
      out.push(lesson("mechanic", cause, kind, main, null, { per10min: r * 10, groupPer10min: r0 * 10, falls: x.falls.get(cause)!, minutes: x.minutes }, x.sessions, x.rates.length, Math.abs(r - r0) / (r + r0)));
    }
  }
  return out;
}

/* --------------------------------------------------------------- length */

function lengthLessons(games: PlayedGame[]): Candidate[] {
  const bucketOf = (p: PlayedGame) => LENGTHS.findIndex((l) => minutesPerSession(p.v) < l.max);
  const out: Candidate[] = [];
  LENGTHS.forEach((l, i) => {
    const mine = games.filter((p) => bucketOf(p) === i);
    const others = games.filter((p) => bucketOf(p) !== i);
    const began = mine.reduce((s, p) => s + p.v.began, 0);
    if (!passes(began, mine.length) || others.length === 0) return;
    const rate = med(mine.map(winRate))!;
    const norm = med(others.map(winRate))!;
    if (!propDiffers(rate, began, norm)) return;
    const main = `Games that people play for ${l.label} a session are won by ${pct(rate)} of players, against ${pct(norm)} in other games ${sample(mine.length, began)}`;
    out.push(lesson("length", l.id, "all", main, null, { winRate: rate, groupWinRate: norm, players: began }, began, mine.length, Math.abs(rate - norm)));
  });
  return out;
}

/* ---------------------------------------------------------------- build */

export function buildLessons(accs: readonly GameAcc[], baselines: Baselines = {}, now: number, epochs: EpochMap = {}): Lessons {
  const games = playedGames(accs, baselines, epochs);
  const all = [
    ...objectiveLessons(games),
    ...missionLessons(games),
    ...bossLessons(games),
    ...difficultyLessons(games),
    ...onboardingLessons(games),
    ...mechanicLessons(games),
    ...lengthLessons(games),
  ];
  // A last guard: a subject outside the vocabulary or a character outside the plain set never ships.
  const safe = all.filter((l) => isLessonSubject(l.topic, l.subject) && LESSON_TEXT.test(l.text));
  safe.sort((a, b) => b.score - a.score || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  // One lesson per id: an objective type can be both a drop-off and a mission finding in one
  // kind of game, and the id ("<topic>.<subject>.<kind>") names one; the stronger one stays.
  const seen = new Set<string>();
  const unique = safe.filter((l) => !seen.has(l.id) && !!seen.add(l.id));
  const lessons = unique.slice(0, MAX_LESSONS).map(({ score: _score, ...l }) => l);
  return Lessons.parse({
    v: 1,
    generatedAt: isoDay(now),
    sessions: games.reduce((s, p) => s + p.v.began, 0),
    games: games.length,
    lessons,
  });
}

const TOPIC_TITLE: Record<Lesson["topic"], string> = {
  objective: "Kinds of step",
  boss: "Boss fights",
  difficulty: "Difficulty",
  onboarding: "The first minutes",
  mechanic: "What knocks players down",
  length: "Length of play",
};

/** The readable page of the lessons, grouped by topic in the file's ranking. */
export function lessonsMarkdown(l: Lessons): string {
  const lines = [
    "# Lessons from play",
    "",
    "Findings across every game with play data, written by the telemetry export from the numbers in `lessons.json`; do not edit by hand. " +
      `Each finding has at least ${LESSON_FLOOR.sessions} plays in ${LESSON_FLOOR.games} games; "low confidence" means fewer than ${LESSON_OK.sessions} plays or ${LESSON_OK.games} games.`,
    "",
  ];
  if (l.generatedAt) lines.push(`Updated ${l.generatedAt.slice(0, 10)} from ${l.sessions} sessions in ${l.games} games.`, "");
  // Said in words, so a page that rests on few or no people is not read as if scripted play fed it.
  if (l.automatedLeftOut && l.automatedLeftOut.sessions > 0) {
    lines.push(
      `Scripted play is not counted here: ${l.automatedLeftOut.sessions} automated sessions in ${l.automatedLeftOut.games} games ` +
        "(the study's players, flow checks) are kept apart in each game's file and feed no lesson and no calibration number.",
      "",
    );
  }
  if (l.lessons.length === 0) {
    lines.push(
      `No lessons yet. A game's own numbers appear once it has been played from ${TELEMETRY_LIMITS.minPeopleForGame} addresses or on ${TELEMETRY_LIMITS.minPeopleForGame} days (an address on a day stands in for a person), ` +
        `and a lesson needs at least ${LESSON_FLOOR.sessions} plays in ${LESSON_FLOOR.games} games` +
        (l.sessions > 0 ? "; with the play counted so far nothing stands out." : `; so far ${l.sessions} people's sessions are counted.`),
    );
    return lines.join("\n") + "\n";
  }
  for (const topic of Object.keys(TOPIC_TITLE) as Lesson["topic"][]) {
    const mine = l.lessons.filter((x) => x.topic === topic);
    if (!mine.length) continue;
    lines.push(`## ${TOPIC_TITLE[topic]}`, "");
    for (const x of mine) lines.push(`- ${capitalize(x.text)}${x.confidence === "ok" ? "" : " (low confidence)"}`);
    lines.push("");
  }
  return lines.join("\n");
}
