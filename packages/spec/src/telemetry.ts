/**
 * Play telemetry: how people really play, recorded anonymously (docs/feedback/streams/h-telemetry.md).
 *
 * Three contracts live here:
 *   1. the wire format the player sends to POST /api/telemetry (`TelemetryBatch`);
 *   2. the limits both ends enforce (`TELEMETRY_LIMITS`);
 *   3. the files the export writes under `telemetry/` at the repository root and other
 *      packages read (`Calibration`, `GameFared`, `TelemetryIndex`, `Lessons`).
 *
 * What a batch may hold is decided here and nowhere else: ids from the game's own spec,
 * enums, small integers. There is no account, no name, no free text, nothing the player
 * typed, no IP and no user agent. A session id is random, made for one play of one game
 * and never reused, so two plays by the same person cannot be joined.
 */
import { z } from "zod";
import { CONTROL_ACTIONS } from "./controls";
import { Button } from "./sim";
import type { GameSpec } from "./spec";
import { OBJECTIVES } from "./vocab";

export const TELEMETRY_VERSION = 1;

export const TELEMETRY_LIMITS = {
  /** Request body of one batch, in bytes. */
  batchBytes: 24_000,
  eventsPerBatch: 240,
  /** Batches one session may send (`seq` 0 to this minus 1): about three hours at the flush interval. */
  batchesPerSession: 400,
  /** Spec ids are slugs; anything longer is not one. */
  idChars: 48,
  /** Areas with position counts in one batch, and non-empty cells per area. */
  gridAreas: 6,
  gridCells: 600,
  /** Distinct actions in the per-batch use counts. */
  actions: 32,
  /** The collector sends every this many seconds, and when the page is hidden. */
  flushSeconds: 30,
  /** Raw batches are deleted after this many days; summaries in the repository stay. */
  retentionDays: 90,
  /** Summary files give positions (heat grid, hotspots) only from this many sessions on. */
  minSessionsForPositions: 3,
  /** Below this many sessions a summary or a lesson is marked low confidence. */
  minSessionsForConfidence: 10,
  /**
   * "People" are address-days: a sender address counted once per game per UTC day (the route's
   * one-bit `newSender`; nothing that links sessions is stored), so one person on three days or
   * on three networks counts three times. A game's human numbers appear in the
   * committed files only from `minPeopleForGame`, and are "ok" (used in the index's ok rows,
   * lessons and calibration) only from `minPeopleForConfidence` as well as the session floor.
   *
   * Why one sender cannot move a game's summary alone: the route records at most two sessions
   * per sender per game per day, so with five senders needed one sender is at most 2 of 6
   * sessions, under half, and a median stays inside the range of the honest plays. A sender
   * who returns on several days or from several addresses counts as several.
   */
  minPeopleForGame: 3,
  minPeopleForConfidence: 5,
  /**
   * A lesson or a calibration row is "ok" only with play from at least this many distinct
   * games, and the blocks stream G acts on (`pace`, `paceByDifficulty`, `bossesByDifficulty`,
   * `fallsByDifficulty`) leave a key out below it, so one game (or one sender flooding it)
   * cannot set them.
   */
  minGamesForConfidence: 3,
  /** The export clamps a stage's, a quest's, a boss attempt's or a stuck spell's seconds to this (3 hours). */
  maxStageSeconds: 10_800,
  /** ...and a session's `played` to this (12 hours), and every `n` attempt or visit counter to `maxCounter`. */
  maxSessionSeconds: 43_200,
  maxCounter: 99,
} as const;

/**
 * The fixed words the recorder puts in a fall's `by` when no spec id did it (record/falls.ts).
 * At export a `by` is kept only if it is one of these or a spec id of the game that can knock
 * the player down; anything else becomes "unknown".
 */
export const FALL_WORDS = ["hazard", "fall", "law", "need", "time", "unknown"] as const;

/**
 * Every action name the engine has: the lower-cased `Button` keys (what the recorder counts in
 * `acts`) and the ids of the controls table (what a rebind names). At export `acts` and
 * `rebound` keep only these.
 */
export const TELEMETRY_ACTIONS: readonly string[] = [...new Set([
  ...Object.keys(Button).map((k) => k.toLowerCase()),
  ...CONTROL_ACTIONS.map((a) => a.id),
])].sort();

/**
 * How play data of a game is grouped (the header's `kind`): side or top for regional games;
 * for an open world, survival when its family is survival, or the open-world core with blocks
 * to gather, else city. The collector and the export's closed set both use this.
 */
export function telemetryKindOf(spec: GameSpec): TelemetryKind {
  const open = spec.open;
  if (!open) return spec.meta.view === "side" ? "side" : "top";
  const fam = open.family ?? "core";
  return fam === "survival" || (fam === "core" && !!spec.blocks?.length) ? "open_survival" : "open_city";
}

/** An id taken from the game's spec (quest, area, boss, enemy, item) or a vocabulary id. */
const Id = z.string().regex(/^[A-Za-z0-9_.:#-]{1,48}$/);
/** Random per-play id: base64url, 16 to 24 characters. */
const SessionId = z.string().regex(/^[A-Za-z0-9_-]{16,24}$/);
/** Seconds since the session began (wall clock while the page was visible), whole seconds. */
const T = z.number().int().min(0).max(86_400);
/** A duration in simulated seconds (sim ticks / 60), one decimal. Comparable with the bots' times. */
const Dur = z.number().min(0).max(86_400);
/** A tile coordinate in an area. */
const Tile = z.number().int().min(-8).max(4096);
const Count = z.number().int().min(0).max(1_000_000);
const Stage = z.number().int().min(0).max(63);

export const TELEMETRY_DEVICES = ["desktop", "tablet", "phone"] as const;
export const TELEMETRY_INPUTS = ["keyboard", "gamepad", "touch"] as const;
/** What kind of game it is, as far as play data is grouped. */
export const TELEMETRY_KINDS = ["side", "top", "open_city", "open_survival"] as const;
export type TelemetryKind = (typeof TELEMETRY_KINDS)[number];
/** How the player was stuck: not moving, going round a small patch, far from where the guide points, or moving about without getting closer. */
export const STUCK_KINDS = ["idle", "circling", "far", "wander"] as const;
export type StuckKind = (typeof STUCK_KINDS)[number];
/** Frame-rate buckets, seconds spent in each: under 20, 20 to 29, 30 to 44, 45 to 57, 58 and over (frames per second). */
export const FPS_BUCKETS = [20, 30, 45, 58] as const;

/** Which quest stage an event happened in. `k` is the stage's objective type (vocabulary id). */
const At = { q: Id.optional(), i: Stage.optional(), k: Id.optional() };

export const TelemetryEvent = z.discriminatedUnion("e", [
  /** Play began: the player left the title and intro screens. Sent once per session. */
  z.object({ e: z.literal("begin"), t: T }).strict(),
  /** A quest stage became the current one. `n` counts how often this session has started it (1 = first time). */
  z.object({ e: z.literal("stage"), t: T, q: Id, i: Stage, k: Id, n: Count, main: z.boolean().optional() }).strict(),
  /**
   * A quest stage was finished after `dt` simulated seconds and `falls` falls. `read` (optional):
   * reading time, simulated seconds of play from the stage becoming current to the first step
   * with a movement input or a button press (all of `dt` when none came), at most `dt`; absent
   * when the host feeds the recorder no input.
   */
  z.object({ e: z.literal("stage_done"), t: T, q: Id, i: Stage, k: Id, dt: Dur, falls: Count, n: Count, read: Dur.optional() }).strict(),
  /** A quest was finished (`dt` since its first stage began). */
  z.object({ e: z.literal("quest_done"), t: T, q: Id, dt: Dur, main: z.boolean().optional() }).strict(),
  /**
   * Open world: a mission changed state. `mk` is the mission kind. `i` is the stage it was on:
   * the live stage while the quest is active, and for "failed", "retry" and "abandoned" the last
   * stage that was active even when the quest has already gone back to the map.
   */
  z.object({
    e: z.literal("mission"), t: T, q: Id, i: Stage.optional(),
    s: z.enum(["offered", "started", "passed", "failed", "retry", "abandoned"]),
    mk: z.enum(["story", "side", "activity", "finale"]).optional(),
  }).strict(),
  /** The player was knocked down. `by` is the spec id of what did it (an enemy, a boss, a vehicle) or "hazard", "fall", "law", "need", "time", "unknown". */
  z.object({ e: z.literal("fall"), t: T, a: Id, x: Tile, y: Tile, by: Id, boss: Id.optional(), ...At }).strict(),
  /** No progress on the objective for `dt` simulated seconds. `gx, gy`: where the guide pointed (same area), when it pointed anywhere. */
  z.object({
    e: z.literal("stuck"), t: T, a: Id, x: Tile, y: Tile, gx: Tile.optional(), gy: Tile.optional(),
    how: z.enum(STUCK_KINDS), dt: Dur, ...At,
  }).strict(),
  /** Something was entered or started again: an area visited before, a mission or quest stage replayed. `n` is the visit count (2 = second time). */
  z.object({ e: z.literal("again"), t: T, what: z.enum(["area", "mission", "boss"]), id: Id, n: Count }).strict(),
  /** One boss attempt ended. `n` is the attempt number in this session; `hp` the boss's health left in percent. "left" = the player walked away or quit. */
  z.object({
    e: z.literal("boss"), t: T, ref: Id, n: Count, r: z.enum(["won", "lost", "left"]),
    dt: Dur, hp: z.number().int().min(0).max(100), phase: z.number().int().min(0).max(15).optional(),
  }).strict(),
  /** The "What now?" help was opened: a sign the next step was not clear. */
  z.object({ e: z.literal("help"), t: T, a: Id.optional(), ...At }).strict(),
  /**
   * The page was hidden or closed. Followed by "resume" if the player came back. `boss`: a boss
   * fight was in progress (its attempt is only reported when it ends, which a closed page never does).
   */
  z.object({ e: z.literal("quit"), t: T, a: Id.optional(), played: Dur, boss: Id.optional(), ...At }).strict(),
  /**
   * The player came back after a "quit". It cancels the latest quit of the session, and repeats
   * that quit's `played`, `a`, `boss`, `q`, `i` and `k` so the export can take the quit back out
   * of its counts without joining batches (optional only so that early batches without them
   * still parse).
   */
  z.object({ e: z.literal("resume"), t: T, a: Id.optional(), played: Dur.optional(), boss: Id.optional(), ...At }).strict(),
  /** The player chose Restart. */
  z.object({ e: z.literal("restart"), t: T, ...At }).strict(),
  /** The game ended. `played` is simulated seconds of play in the session so far. */
  z.object({ e: z.literal("end"), t: T, r: z.enum(["won", "lost"]), played: Dur, falls: Count }).strict(),
]);
export type TelemetryEvent = z.infer<typeof TelemetryEvent>;

/** Where the player stood, as counts on a coarse grid of one area: `c` is flat pairs [cell index, samples, ...], index = row * w + column. */
export const TelemetryGrid = z.object({
  a: Id,
  /** Tiles per cell side, and the grid's size in cells. */
  cs: z.number().int().min(1).max(64),
  w: z.number().int().min(1).max(512),
  h: z.number().int().min(1).max(512),
  c: z.array(z.number().int().min(0).max(1_000_000)).max(TELEMETRY_LIMITS.gridCells * 2),
}).strict();
export type TelemetryGrid = z.infer<typeof TelemetryGrid>;

export const TelemetryBatch = z.object({
  v: z.literal(TELEMETRY_VERSION),
  /** Session: random, one per play of one game. */
  s: SessionId,
  /** Game id and published version (0 = an unpublished draft). */
  g: z.string().regex(/^[a-z0-9]{8,32}$/),
  gv: z.number().int().min(0).max(100_000),
  /** 0 for the first batch of the session, then counting up. */
  seq: z.number().int().min(0).max(TELEMETRY_LIMITS.batchesPerSession - 1),
  dev: z.enum(TELEMETRY_DEVICES),
  inp: z.enum(TELEMETRY_INPUTS),
  kind: z.enum(TELEMETRY_KINDS),
  diff: z.enum(["relaxed", "standard", "tough"]),
  /** Renderer and, in a 3D open world, the camera. */
  r: z.enum(["2d", "3d"]),
  cam: z.enum(["overhead", "chase", "first"]).optional(),
  /**
   * Set by the collector when the browser reports automation (navigator.webdriver): the study's
   * harness and the end-to-end proof play this way. It is a label the client sets, not proof
   * that a session was scripted, and it is trusted only to lower what a session counts for: the
   * export keeps such sessions in a section of their own, never counted as people, and they
   * never reach the index, lessons or calibration.
   */
  auto: z.literal(true).optional(),
  /**
   * Short build id of the site (a commit prefix), so data from a broken build can be set
   * aside in the raw store. The export drops it: it never appears in a committed file.
   */
  build: z.string().regex(/^[A-Za-z0-9._-]{1,24}$/).optional(),
  /** Simulated and wall-clock seconds covered by this batch. */
  played: Dur,
  wall: Dur,
  ev: z.array(TelemetryEvent).max(TELEMETRY_LIMITS.eventsPerBatch),
  grid: z.array(TelemetryGrid).max(TELEMETRY_LIMITS.gridAreas).optional(),
  /** Presses per action in this batch (action ids of the input layer: "jump", "attack", "interact", ...). */
  acts: z.record(Id, Count).refine((r) => Object.keys(r).length <= TELEMETRY_LIMITS.actions).optional(),
  /** Actions the player has bound to something other than the game's default. */
  rebound: z.array(Id).max(TELEMETRY_LIMITS.actions).optional(),
  /** Seconds spent in each frame-rate bucket (FPS_BUCKETS plus one). */
  fps: z.array(Count).length(FPS_BUCKETS.length + 1).optional(),
}).strict();
export type TelemetryBatch = z.infer<typeof TelemetryBatch>;

/** Parses an untrusted batch. Returns null instead of throwing: the route answers 400 and stores nothing. */
export function parseTelemetryBatch(value: unknown): TelemetryBatch | null {
  const r = TelemetryBatch.safeParse(value);
  return r.success ? r.data : null;
}

/* ------------------------------------------------------------------ files */

/** How much to trust a number: "none" = no data, "low" = under TELEMETRY_LIMITS.minSessionsForConfidence sessions (for a game, also under minPeopleForConfidence people). */
export const Confidence = z.enum(["none", "low", "ok"]);
export type Confidence = z.infer<typeof Confidence>;

const Quartiles = z.object({ p25: z.number(), p50: z.number(), p75: z.number() });

/**
 * `telemetry/calibration.json`: what stream G's human model reads (docs/feedback/streams/g-difficulty.md).
 * People against the bot, per kind of step and per boss fight. Every row carries its sample
 * size; a consumer ignores rows whose confidence is not "ok" unless it has nothing better.
 * An empty file (no rows) means "no data yet" and must change nothing.
 */
/**
 * Automated play (sessions whose header carries `auto`) the export has released for these games
 * and left out of every number in the file. Present so a file that rests on few or no people
 * says plainly that scripted play exists and counted for nothing. Absent in files written before
 * it existed.
 */
export const AutomatedLeftOut = z.object({ sessions: z.number().int().min(0), games: z.number().int().min(0) });
export type AutomatedLeftOut = z.infer<typeof AutomatedLeftOut>;

export const Calibration = z.object({
  v: z.literal(1),
  /** Automated sessions left out of this file (see AutomatedLeftOut). */
  automatedLeftOut: AutomatedLeftOut.optional(),
  /** The UTC day of the export ("2026-12-14"; files written before that carried a full ISO time), or null for the empty file committed before any data. */
  generatedAt: z.string().nullable(),
  sessions: z.number().int().min(0),
  games: z.number().int().min(0),
  /**
   * What the bot side of every ratio in the file is: "profile" = the human profile that proved
   * each game (from its bundle; the production case), "bot" = a mid-skill bot session recorded
   * through the recorder (`baselineFromAcc`).
   */
  baseline: z.enum(["profile", "bot"]).default("profile"),
  /**
   * How long a quest stage takes a person against the mid-skill bot on the same game, grouped
   * by objective type and kind of game. `ratio` is human seconds over bot seconds per stage
   * (the median over stages of each stage's median human time divided by the bot's time).
   */
  steps: z.array(z.object({
    objective: z.string(),
    kind: z.enum(TELEMETRY_KINDS),
    /** Stage completions by people, and how many stages of how many games they cover. */
    n: z.number().int(),
    stages: z.number().int(),
    games: z.number().int(),
    humanS: Quartiles,
    /** Null when no bot baseline exists for these stages. */
    botS: z.number().nullable(),
    ratio: Quartiles.nullable(),
    /** Falls per completion of such a stage, and "What now?" opens and stuck events per completion. */
    fallsPer: z.number(),
    helpPer: z.number(),
    stuckPer: z.number(),
    /** Share of sessions that reached such a stage and never finished it. */
    dropRate: z.number(),
    /**
     * Reading time (the `read` of stage_done): quartiles over games of each game's median
     * seconds from such a stage starting to the first movement or button press. Null without
     * readings; absent in files written before it existed.
     */
    readS: Quartiles.nullable().optional(),
    confidence: Confidence,
  })).default([]),
  /** Boss fights by the game's chosen difficulty and kind of game. */
  bosses: z.array(z.object({
    difficulty: z.enum(["relaxed", "standard", "tough"]),
    kind: z.enum(TELEMETRY_KINDS),
    /** Sessions that fought a boss, fights (session and boss), and games. */
    sessions: z.number().int(),
    fights: z.number().int(),
    games: z.number().int(),
    /** Share of fights won at all, and the cumulative share won by attempt 1, 2, 3, 5 and 8. */
    winRate: z.number(),
    wonBy: z.object({ a1: z.number(), a2: z.number(), a3: z.number(), a5: z.number(), a8: z.number() }),
    /** Attempts a fight that was won took, and attempts made before giving up on one that was not. */
    attemptsToWin: Quartiles.nullable(),
    attemptsBeforeQuit: Quartiles.nullable(),
    /** Seconds of the winning attempt for people, and for the bot where a baseline exists. */
    winS: Quartiles.nullable(),
    botWinS: z.number().nullable(),
    botAttempts: z.number().nullable(),
    confidence: Confidence,
  })).default([]),
  /** Falls per ten minutes of play outside boss fights, by difficulty and kind. */
  falls: z.array(z.object({
    difficulty: z.enum(["relaxed", "standard", "tough"]),
    kind: z.enum(TELEMETRY_KINDS),
    sessions: z.number().int(),
    minutes: z.number(),
    per10min: z.number(),
    botPer10min: z.number().nullable(),
    confidence: Confidence,
  })).default([]),
  /**
   * Pooled over kinds of game, for stream G's human model. `pace` is keyed by G's step kinds
   * (go, talk, use, collect, defeat, boss, drive, craft, build): people's median seconds for a
   * step over the bot's seconds for the same step, pooled over stages; `n` is the stages pooled.
   */
  pace: z.record(z.string(), z.object({ ratio: z.number(), n: z.number().int() })).default({}),
  /** Per difficulty: share of fights won AT attempt 1, 2, ... 8 (not cumulative), share never won, and fights. */
  bossesByDifficulty: z.partialRecord(
    z.enum(["relaxed", "standard", "tough"]),
    z.object({ wonByAttempt: z.array(z.number()), quit: z.number(), n: z.number().int() }),
  ).default({}),
  /**
   * `pace` per the game's chosen difficulty (the bot side of a ratio is the proving profile of
   * that difficulty, so pooling difficulties mixes baselines). Same floors and clamps as `pace`.
   */
  paceByDifficulty: z.partialRecord(
    z.enum(["relaxed", "standard", "tough"]),
    z.record(z.string(), z.object({ ratio: z.number(), n: z.number().int() })),
  ).default({}),
  /** Per difficulty: falls per ten minutes of play outside boss fights, and sessions. */
  fallsByDifficulty: z.partialRecord(
    z.enum(["relaxed", "standard", "tough"]),
    z.object({ per10min: z.number(), n: z.number().int() }),
  ).default({}),
  /**
   * Per difficulty: reading time, the median over games of each game's median seconds from a
   * stage starting to the first movement or button press, and the readings behind it. Same
   * floors as the blocks above (a key is left out below them).
   */
  readingByDifficulty: z.partialRecord(
    z.enum(["relaxed", "standard", "tough"]),
    z.object({ p50: z.number(), n: z.number().int() }),
  ).default({}),
});
export type Calibration = z.infer<typeof Calibration>;

export const EMPTY_CALIBRATION: Calibration = {
  v: 1, generatedAt: null, sessions: 0, games: 0, baseline: "profile", steps: [], bosses: [], falls: [],
  pace: {}, paceByDifficulty: {}, bossesByDifficulty: {}, fallsByDifficulty: {}, readingByDifficulty: {},
};

/** Parses a calibration file; anything unreadable is the empty calibration, so a consumer never fails on it. */
export function parseCalibration(value: unknown): Calibration {
  const r = Calibration.safeParse(value);
  return r.success ? r.data : EMPTY_CALIBRATION;
}

/**
 * How people fared in one game, in a few numbers: one row of `telemetry/index.json`.
 * Stream F's reference cards and the gallery read this; a game with no row has no data.
 */
export const GameFared = z.object({
  game: z.string(),
  /** Latest version with data, and the kind and difficulty that version was played at. */
  version: z.number().int(),
  /**
   * The first version of the content epoch the numbers cover: versions since the last publish
   * whose reason was not a controls save are one epoch, and their play is merged.
   */
  epoch: z.number().int().optional(),
  kind: z.enum(TELEMETRY_KINDS),
  difficulty: z.enum(["relaxed", "standard", "tough"]),
  /** Sessions that began play, and how many of them won. */
  sessions: z.number().int(),
  wins: z.number().int(),
  winRate: z.number(),
  /** Median minutes played per session, and median minutes of a session that won (null with no wins). */
  minutes: z.number(),
  minutesToWin: z.number().nullable(),
  /** Per session: falls, stuck events, "What now?" opens. */
  fallsPer: z.number(),
  stuckPer: z.number(),
  helpPer: z.number(),
  /** Share of sessions that got past the first main quest stage: a rough measure of "understood how to start". */
  pastFirst: z.number(),
  /** The stage most sessions stopped at without winning, as "<quest>#<stage>", and the share that stopped there. */
  quitAt: z.string().nullable(),
  quitShare: z.number(),
  /** Distinct senders, each counted once per day (absent in files written before it existed). */
  people: z.number().int().optional(),
  confidence: Confidence,
});
export type GameFared = z.infer<typeof GameFared>;

/** `telemetry/index.json`: every game with play data, and the totals. */
export const TelemetryIndex = z.object({
  v: z.literal(1),
  /** Automated sessions left out of this file (see AutomatedLeftOut). */
  automatedLeftOut: AutomatedLeftOut.optional(),
  generatedAt: z.string().nullable(),
  sessions: z.number().int().min(0),
  games: z.array(GameFared).default([]),
});
export type TelemetryIndex = z.infer<typeof TelemetryIndex>;

export const EMPTY_TELEMETRY_INDEX: TelemetryIndex = { v: 1, generatedAt: null, sessions: 0, games: [] };

export function parseTelemetryIndex(value: unknown): TelemetryIndex {
  const r = TelemetryIndex.safeParse(value);
  return r.success ? r.data : EMPTY_TELEMETRY_INDEX;
}

/**
 * `telemetry/lessons.json`: findings across games, each with its numbers. `text` is written
 * by code from the numbers (plain, one sentence, no game or player named); the pipeline may
 * show the lessons that match the game being made to its writing stages. An empty list
 * means no block is added and every model request stays byte-identical.
 */
export const LESSON_TOPICS = ["objective", "boss", "difficulty", "onboarding", "mechanic", "length"] as const;
export type LessonTopic = (typeof LESSON_TOPICS)[number];
/** What knocks players down, as classes (a spec id of an enemy is "enemy", of a boss "boss"). */
export const LESSON_CAUSES = ["enemy", "boss", "hazard", "fall", "law", "need", "time"] as const;
export const LESSON_LENGTHS = ["under_10_minutes", "10_to_30_minutes", "30_to_60_minutes", "over_60_minutes"] as const;

/**
 * The only subjects a lesson may have, per topic: vocabulary ids and fixed words, never a
 * string from play data. The pipeline checks this again where it builds a prompt block.
 */
export function isLessonSubject(topic: string, subject: string): boolean {
  switch (topic) {
    case "objective": return Object.prototype.hasOwnProperty.call(OBJECTIVES, subject);
    case "boss": case "difficulty": return subject === "relaxed" || subject === "standard" || subject === "tough";
    case "mechanic": return (LESSON_CAUSES as readonly string[]).includes(subject);
    case "onboarding": return subject === "first_step";
    case "length": return (LESSON_LENGTHS as readonly string[]).includes(subject);
    default: return false;
  }
}

/** Every character a lesson's text may use: letters, digits, space and , . % ( ) - : ; ' */
export const LESSON_TEXT = /^[A-Za-z0-9 ,.%()\-:;']*$/;

export const Lesson = z.object({
  /** Stable id: "<topic>.<subject>.<kind>", e.g. "objective.escort.open_city". */
  id: z.string(),
  topic: z.enum(LESSON_TOPICS),
  /** What it is about: an objective type, a difficulty, a cause class or a fixed word (`isLessonSubject`). */
  subject: z.string(),
  /** The kind of game it was measured in, or "all". */
  kind: z.enum([...TELEMETRY_KINDS, "all"]),
  /** One plain sentence a designer can act on, built from the numbers below by fixed templates. */
  text: z.string().max(240).regex(LESSON_TEXT),
  /** The measurements behind it: name to value. */
  numbers: z.record(z.string(), z.number()),
  sessions: z.number().int(),
  games: z.number().int(),
  confidence: Confidence,
}).superRefine((l, ctx) => {
  if (!isLessonSubject(l.topic, l.subject)) ctx.addIssue({ code: "custom", path: ["subject"], message: "not a subject of this topic" });
  if (l.id !== `${l.topic}.${l.subject}.${l.kind}`) ctx.addIssue({ code: "custom", path: ["id"], message: "id is not <topic>.<subject>.<kind>" });
  if (!/^[A-Za-z0-9]+$/.test(Object.keys(l.numbers).join(""))) ctx.addIssue({ code: "custom", path: ["numbers"], message: "number names are code words" });
});
export type Lesson = z.infer<typeof Lesson>;

export const Lessons = z.object({
  v: z.literal(1),
  /** Automated sessions left out of this file (see AutomatedLeftOut). */
  automatedLeftOut: AutomatedLeftOut.optional(),
  generatedAt: z.string().nullable(),
  sessions: z.number().int().min(0),
  games: z.number().int().min(0),
  lessons: z.array(Lesson).default([]),
});
export type Lessons = z.infer<typeof Lessons>;

export const EMPTY_LESSONS: Lessons = { v: 1, generatedAt: null, sessions: 0, games: 0, lessons: [] };

export function parseLessons(value: unknown): Lessons {
  const r = Lessons.safeParse(value);
  return r.success ? r.data : EMPTY_LESSONS;
}

/**
 * `telemetry/games/<id>.json`: how one game is played. The readable part is derived from the
 * latest version with data (`fared.version`); `all` totals every version. `acc` (last in the
 * file) is the export's mergeable accumulator, opaque to readers: raw batches expire, so it is
 * the only memory of the game's play. Positions (`hotspots`, `heat`) are empty under
 * TELEMETRY_LIMITS.minSessionsForPositions sessions; nothing in the file is per session.
 */
const Share = z.number().min(0).max(1);
const Difficulty = z.enum(["relaxed", "standard", "tough"]);
const StageRow = z.object({
  quest: z.string(),
  stage: z.number().int(),
  objective: z.string(),
  main: z.boolean(),
  /** Sessions that reached / finished the stage at least once. */
  reached: z.number().int(),
  finished: z.number().int(),
  /** Median simulated seconds of a completion (null with none). */
  medianS: z.number().nullable(),
  falls: z.number().int(),
  /** Starts after the first in the same session, mission retries, abandons and fails here. */
  retries: z.number().int(),
  abandons: z.number().int(),
  fails: z.number().int(),
  stuck: z.number().int(),
  stuckBy: z.record(z.string(), z.number().int()),
  help: z.number().int(),
  /** Sessions whose last quit (not followed by a return) was on this stage. */
  quits: z.number().int(),
});
const BossRow = z.object({
  boss: z.string(),
  difficulty: Difficulty,
  fights: z.number().int(),
  attempts: z.number().int(),
  wins: z.number().int(),
  losses: z.number().int(),
  left: z.number().int(),
  winRate: Share,
  /** Share of fights won at attempt 1, 2, 3, 4-5, 6-8, 9 and over (not cumulative). */
  wonAt: z.object({ a1: Share, a2: Share, a3: Share, a4_5: Share, a6_8: Share, a9: Share }),
  medianWinS: z.number().nullable(),
  medianHpLeftAtLoss: z.number().nullable(),
});
/** One mission stage, people's play: sessions that reached and finished it, and the mission events at it. */
const MissionStageRow = z.object({
  stage: z.number().int(),
  objective: z.string(),
  reached: z.number().int(),
  finished: z.number().int(),
  /** Mission "failed" and "abandoned" events at this stage (an abandon after a fail counts in both). */
  failed: z.number().int(),
  abandoned: z.number().int(),
  /** Stuck reports on this stage. */
  stuck: z.number().int(),
  medianS: z.number().nullable(),
});
/** One open-world mission of the game (from its bundle), with its mission events counted. */
const MissionRow = z.object({
  quest: z.string(),
  kind: z.enum(["story", "side", "activity", "finale"]),
  /** Mission events by state: counts of events, not of sessions. */
  offered: z.number().int(),
  started: z.number().int(),
  passed: z.number().int(),
  failed: z.number().int(),
  retried: z.number().int(),
  abandoned: z.number().int(),
  stages: z.array(MissionStageRow),
});
const QuitRow = z.object({ quest: z.string(), stage: z.number().int(), count: z.number().int(), share: Share });
export const GameSummary = z.object({
  v: z.literal(1),
  game: z.string(),
  generatedAt: z.string(),
  confidence: Confidence,
  fared: GameFared,
  /** Every version together: which versions have data, sessions that began, wins, minutes played. */
  all: z.object({
    versions: z.array(z.number().int()),
    sessions: z.number().int(),
    wins: z.number().int(),
    minutes: z.number(),
  }),
  /** Which numbers are exact counts and which are estimates, in plain words. */
  notes: z.array(z.string()),
  stages: z.array(StageRow),
  bosses: z.array(BossRow),
  /** Where people stopped without coming back, most first. */
  quits: z.array(QuitRow),
  /**
   * Open worlds: every mission of the game in spec order, with where people failed, gave up
   * and got stuck. Absent for games without missions and in files written before it existed.
   */
  missions: z.array(MissionRow).optional(),
  /** What was played again: areas revisited, missions and boss fights restarted. */
  replayed: z.array(z.object({
    what: z.enum(["area", "mission", "boss"]),
    id: z.string(),
    /** Entries after the first, and sessions that came back at least once. */
    times: z.number().int(),
    sessions: z.number().int(),
  })),
  /** Cells of the stuck hotspots: where people made no progress, how, and where the guide pointed. */
  hotspots: z.array(z.object({
    area: z.string(),
    /** Top-left tile of the cell and its side in tiles. */
    x: z.number().int(),
    y: z.number().int(),
    size: z.number().int(),
    count: z.number().int(),
    how: z.record(z.string(), z.number().int()),
    meanS: z.number(),
    /** Top-left tile of the cell the guide pointed at most often from here, if it pointed anywhere. */
    guide: z.object({ x: z.number().int(), y: z.number().int() }).nullable(),
  })),
  /**
   * Where people stood, per area, at most 32 cells on the longer side. Each row is a string,
   * one character per cell: "." no one, "1" to "9" the cell's share of the busiest cell in ninths.
   */
  heat: z.array(z.object({
    area: z.string(),
    size: z.number().int(),
    w: z.number().int(),
    h: z.number().int(),
    rows: z.array(z.string()),
  })),
  /** Shares of sessions by device, input, renderer and camera; shares of seconds by frame rate; presses per session; rebinds. */
  devices: z.object({
    device: z.record(z.string(), Share),
    input: z.record(z.string(), Share),
    renderer: z.record(z.string(), Share),
    camera: z.record(z.string(), Share),
    fps: z.record(z.string(), Share),
    actions: z.record(z.string(), z.number()),
    /** Rebinds of the action per session (the recorder reports each change once), at most 1. */
    rebound: z.record(z.string(), Share),
  }),
  /**
   * The UTC day the export had read to when it wrote this file. `key` is "" in files written since
   * the exact position moved to the export's private state (it dated the last play to the minute).
   */
  cursor: z.object({ day: z.string(), key: z.string() }).nullable().optional(),
  /**
   * How many times this file's numbers were released. A version of the game changes in the file
   * only when at least TELEMETRY_LIMITS.minPeopleForGame new people played that version (or that
   * many new automated sessions) since its last release. A "person" is a sender address on a UTC
   * day: a group is at least three address-days, so one person on three days or on three
   * networks makes a group alone. Absent in files written before it existed.
   */
  releases: z.number().int().min(0).optional(),
  /**
   * Sessions played by automation (the header's `auto`), kept apart from people's: every other
   * section of the file is people's play only. Absent in files written before it existed.
   */
  automated: z.object({
    sessions: z.number().int(),
    wins: z.number().int(),
    stages: z.array(StageRow),
    bosses: z.array(BossRow),
    quits: z.array(QuitRow),
    missions: z.array(MissionRow).optional(),
  }).optional(),
  acc: z.unknown(),
});
export type GameSummary = z.infer<typeof GameSummary>;

/** Parses a game's summary file; null for anything unreadable. */
export function parseGameSummary(value: unknown): GameSummary | null {
  const r = GameSummary.safeParse(value);
  return r.success ? r.data : null;
}
