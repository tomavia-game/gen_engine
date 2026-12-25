import { z } from "zod";
import { CONTROL_ACTIONS } from "./controls";
import { Button } from "./sim";
import type { GameSpec } from "./spec";
import { OBJECTIVES } from "./vocab";

export const TELEMETRY_VERSION = 1;

export const TELEMETRY_LIMITS = {
  batchBytes: 24_000,
  eventsPerBatch: 240,
  batchesPerSession: 400,
  idChars: 48,
  gridAreas: 6,
  gridCells: 600,
  actions: 32,
  flushSeconds: 30,
  retentionDays: 90,
  minSessionsForPositions: 3,
  minSessionsForConfidence: 10,
  minPeopleForGame: 3,
  minPeopleForConfidence: 5,
  minGamesForConfidence: 3,
  maxStageSeconds: 10_800,
  maxSessionSeconds: 43_200,
  maxCounter: 99,
} as const;

export const FALL_WORDS = ["hazard", "fall", "law", "need", "time", "unknown"] as const;

export const TELEMETRY_ACTIONS: readonly string[] = [...new Set([
  ...Object.keys(Button).map((k) => k.toLowerCase()),
  ...CONTROL_ACTIONS.map((a) => a.id),
])].sort();

export function telemetryKindOf(spec: GameSpec): TelemetryKind {
  const open = spec.open;
  if (!open) return spec.meta.view === "side" ? "side" : "top";
  const fam = open.family ?? "core";
  return fam === "survival" || (fam === "core" && !!spec.blocks?.length) ? "open_survival" : "open_city";
}

const Id = z.string().regex(/^[A-Za-z0-9_.:#-]{1,48}$/);
const SessionId = z.string().regex(/^[A-Za-z0-9_-]{16,24}$/);
const T = z.number().int().min(0).max(86_400);
const Dur = z.number().min(0).max(86_400);
const Tile = z.number().int().min(-8).max(4096);
const Count = z.number().int().min(0).max(1_000_000);
const Stage = z.number().int().min(0).max(63);

export const TELEMETRY_DEVICES = ["desktop", "tablet", "phone"] as const;
export const TELEMETRY_INPUTS = ["keyboard", "gamepad", "touch"] as const;
export const TELEMETRY_KINDS = ["side", "top", "open_city", "open_survival"] as const;
export type TelemetryKind = (typeof TELEMETRY_KINDS)[number];
export const STUCK_KINDS = ["idle", "circling", "far", "wander"] as const;
export type StuckKind = (typeof STUCK_KINDS)[number];
export const FPS_BUCKETS = [20, 30, 45, 58] as const;

const At = { q: Id.optional(), i: Stage.optional(), k: Id.optional() };

export const TelemetryEvent = z.discriminatedUnion("e", [
  z.object({ e: z.literal("begin"), t: T }).strict(),
  z.object({ e: z.literal("stage"), t: T, q: Id, i: Stage, k: Id, n: Count, main: z.boolean().optional() }).strict(),
  z.object({ e: z.literal("stage_done"), t: T, q: Id, i: Stage, k: Id, dt: Dur, falls: Count, n: Count, read: Dur.optional() }).strict(),
  z.object({ e: z.literal("quest_done"), t: T, q: Id, dt: Dur, main: z.boolean().optional() }).strict(),
  z.object({
    e: z.literal("mission"), t: T, q: Id, i: Stage.optional(),
    s: z.enum(["offered", "started", "passed", "failed", "retry", "abandoned"]),
    mk: z.enum(["story", "side", "activity", "finale"]).optional(),
  }).strict(),
  z.object({ e: z.literal("fall"), t: T, a: Id, x: Tile, y: Tile, by: Id, boss: Id.optional(), ...At }).strict(),
  z.object({
    e: z.literal("stuck"), t: T, a: Id, x: Tile, y: Tile, gx: Tile.optional(), gy: Tile.optional(),
    how: z.enum(STUCK_KINDS), dt: Dur, ...At,
  }).strict(),
  z.object({ e: z.literal("again"), t: T, what: z.enum(["area", "mission", "boss"]), id: Id, n: Count }).strict(),
  z.object({
    e: z.literal("boss"), t: T, ref: Id, n: Count, r: z.enum(["won", "lost", "left"]),
    dt: Dur, hp: z.number().int().min(0).max(100), phase: z.number().int().min(0).max(15).optional(),
  }).strict(),
  z.object({ e: z.literal("help"), t: T, a: Id.optional(), ...At }).strict(),
  z.object({ e: z.literal("quit"), t: T, a: Id.optional(), played: Dur, boss: Id.optional(), ...At }).strict(),
  z.object({ e: z.literal("resume"), t: T, a: Id.optional(), played: Dur.optional(), boss: Id.optional(), ...At }).strict(),
  z.object({ e: z.literal("restart"), t: T, ...At }).strict(),
  z.object({ e: z.literal("end"), t: T, r: z.enum(["won", "lost"]), played: Dur, falls: Count }).strict(),
]);
export type TelemetryEvent = z.infer<typeof TelemetryEvent>;

export const TelemetryGrid = z.object({
  a: Id,
  cs: z.number().int().min(1).max(64),
  w: z.number().int().min(1).max(512),
  h: z.number().int().min(1).max(512),
  c: z.array(z.number().int().min(0).max(1_000_000)).max(TELEMETRY_LIMITS.gridCells * 2),
}).strict();
export type TelemetryGrid = z.infer<typeof TelemetryGrid>;

export const TelemetryBatch = z.object({
  v: z.literal(TELEMETRY_VERSION),
  s: SessionId,
  g: z.string().regex(/^[a-z0-9]{8,32}$/),
  gv: z.number().int().min(0).max(100_000),
  seq: z.number().int().min(0).max(TELEMETRY_LIMITS.batchesPerSession - 1),
  dev: z.enum(TELEMETRY_DEVICES),
  inp: z.enum(TELEMETRY_INPUTS),
  kind: z.enum(TELEMETRY_KINDS),
  diff: z.enum(["relaxed", "standard", "tough"]),
  r: z.enum(["2d", "3d"]),
  cam: z.enum(["overhead", "chase", "first"]).optional(),
  auto: z.literal(true).optional(),
  build: z.string().regex(/^[A-Za-z0-9._-]{1,24}$/).optional(),
  played: Dur,
  wall: Dur,
  ev: z.array(TelemetryEvent).max(TELEMETRY_LIMITS.eventsPerBatch),
  grid: z.array(TelemetryGrid).max(TELEMETRY_LIMITS.gridAreas).optional(),
  acts: z.record(Id, Count).refine((r) => Object.keys(r).length <= TELEMETRY_LIMITS.actions).optional(),
  rebound: z.array(Id).max(TELEMETRY_LIMITS.actions).optional(),
  fps: z.array(Count).length(FPS_BUCKETS.length + 1).optional(),
}).strict();
export type TelemetryBatch = z.infer<typeof TelemetryBatch>;

export function parseTelemetryBatch(value: unknown): TelemetryBatch | null {
  const r = TelemetryBatch.safeParse(value);
  return r.success ? r.data : null;
}

export const Confidence = z.enum(["none", "low", "ok"]);
export type Confidence = z.infer<typeof Confidence>;

const Quartiles = z.object({ p25: z.number(), p50: z.number(), p75: z.number() });

export const AutomatedLeftOut = z.object({ sessions: z.number().int().min(0), games: z.number().int().min(0) });
export type AutomatedLeftOut = z.infer<typeof AutomatedLeftOut>;

export const Calibration = z.object({
  v: z.literal(1),
  automatedLeftOut: AutomatedLeftOut.optional(),
  generatedAt: z.string().nullable(),
  sessions: z.number().int().min(0),
  games: z.number().int().min(0),
  baseline: z.enum(["profile", "bot"]).default("profile"),
  steps: z.array(z.object({
    objective: z.string(),
    kind: z.enum(TELEMETRY_KINDS),
    n: z.number().int(),
    stages: z.number().int(),
    games: z.number().int(),
    humanS: Quartiles,
    botS: z.number().nullable(),
    ratio: Quartiles.nullable(),
    fallsPer: z.number(),
    helpPer: z.number(),
    stuckPer: z.number(),
    dropRate: z.number(),
    readS: Quartiles.nullable().optional(),
    confidence: Confidence,
  })).default([]),
  bosses: z.array(z.object({
    difficulty: z.enum(["relaxed", "standard", "tough"]),
    kind: z.enum(TELEMETRY_KINDS),
    sessions: z.number().int(),
    fights: z.number().int(),
    games: z.number().int(),
    winRate: z.number(),
    wonBy: z.object({ a1: z.number(), a2: z.number(), a3: z.number(), a5: z.number(), a8: z.number() }),
    attemptsToWin: Quartiles.nullable(),
    attemptsBeforeQuit: Quartiles.nullable(),
    winS: Quartiles.nullable(),
    botWinS: z.number().nullable(),
    botAttempts: z.number().nullable(),
    confidence: Confidence,
  })).default([]),
  falls: z.array(z.object({
    difficulty: z.enum(["relaxed", "standard", "tough"]),
    kind: z.enum(TELEMETRY_KINDS),
    sessions: z.number().int(),
    minutes: z.number(),
    per10min: z.number(),
    botPer10min: z.number().nullable(),
    confidence: Confidence,
  })).default([]),
  pace: z.record(z.string(), z.object({ ratio: z.number(), n: z.number().int() })).default({}),
  bossesByDifficulty: z.partialRecord(
    z.enum(["relaxed", "standard", "tough"]),
    z.object({ wonByAttempt: z.array(z.number()), quit: z.number(), n: z.number().int() }),
  ).default({}),
  paceByDifficulty: z.partialRecord(
    z.enum(["relaxed", "standard", "tough"]),
    z.record(z.string(), z.object({ ratio: z.number(), n: z.number().int() })),
  ).default({}),
  fallsByDifficulty: z.partialRecord(
    z.enum(["relaxed", "standard", "tough"]),
    z.object({ per10min: z.number(), n: z.number().int() }),
  ).default({}),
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

export function parseCalibration(value: unknown): Calibration {
  const r = Calibration.safeParse(value);
  return r.success ? r.data : EMPTY_CALIBRATION;
}

export const GameFared = z.object({
  game: z.string(),
  version: z.number().int(),
  epoch: z.number().int().optional(),
  kind: z.enum(TELEMETRY_KINDS),
  difficulty: z.enum(["relaxed", "standard", "tough"]),
  sessions: z.number().int(),
  wins: z.number().int(),
  winRate: z.number(),
  minutes: z.number(),
  minutesToWin: z.number().nullable(),
  fallsPer: z.number(),
  stuckPer: z.number(),
  helpPer: z.number(),
  pastFirst: z.number(),
  quitAt: z.string().nullable(),
  quitShare: z.number(),
  people: z.number().int().optional(),
  confidence: Confidence,
});
export type GameFared = z.infer<typeof GameFared>;

export const TelemetryIndex = z.object({
  v: z.literal(1),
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

export const LESSON_TOPICS = ["objective", "boss", "difficulty", "onboarding", "mechanic", "length"] as const;
export type LessonTopic = (typeof LESSON_TOPICS)[number];
export const LESSON_CAUSES = ["enemy", "boss", "hazard", "fall", "law", "need", "time"] as const;
export const LESSON_LENGTHS = ["under_10_minutes", "10_to_30_minutes", "30_to_60_minutes", "over_60_minutes"] as const;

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

export const LESSON_TEXT = /^[A-Za-z0-9 ,.%()\-:;']*$/;

export const Lesson = z.object({
  id: z.string(),
  topic: z.enum(LESSON_TOPICS),
  subject: z.string(),
  kind: z.enum([...TELEMETRY_KINDS, "all"]),
  text: z.string().max(240).regex(LESSON_TEXT),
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

const Share = z.number().min(0).max(1);
const Difficulty = z.enum(["relaxed", "standard", "tough"]);
const StageRow = z.object({
  quest: z.string(),
  stage: z.number().int(),
  objective: z.string(),
  main: z.boolean(),
  reached: z.number().int(),
  finished: z.number().int(),
  medianS: z.number().nullable(),
  falls: z.number().int(),
  retries: z.number().int(),
  abandons: z.number().int(),
  fails: z.number().int(),
  stuck: z.number().int(),
  stuckBy: z.record(z.string(), z.number().int()),
  help: z.number().int(),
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
  wonAt: z.object({ a1: Share, a2: Share, a3: Share, a4_5: Share, a6_8: Share, a9: Share }),
  medianWinS: z.number().nullable(),
  medianHpLeftAtLoss: z.number().nullable(),
});
const MissionStageRow = z.object({
  stage: z.number().int(),
  objective: z.string(),
  reached: z.number().int(),
  finished: z.number().int(),
  failed: z.number().int(),
  abandoned: z.number().int(),
  stuck: z.number().int(),
  medianS: z.number().nullable(),
});
const MissionRow = z.object({
  quest: z.string(),
  kind: z.enum(["story", "side", "activity", "finale"]),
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
  all: z.object({
    versions: z.array(z.number().int()),
    sessions: z.number().int(),
    wins: z.number().int(),
    minutes: z.number(),
  }),
  notes: z.array(z.string()),
  stages: z.array(StageRow),
  bosses: z.array(BossRow),
  quits: z.array(QuitRow),
  missions: z.array(MissionRow).optional(),
  replayed: z.array(z.object({
    what: z.enum(["area", "mission", "boss"]),
    id: z.string(),
    times: z.number().int(),
    sessions: z.number().int(),
  })),
  hotspots: z.array(z.object({
    area: z.string(),
    x: z.number().int(),
    y: z.number().int(),
    size: z.number().int(),
    count: z.number().int(),
    how: z.record(z.string(), z.number().int()),
    meanS: z.number(),
    guide: z.object({ x: z.number().int(), y: z.number().int() }).nullable(),
  })),
  heat: z.array(z.object({
    area: z.string(),
    size: z.number().int(),
    w: z.number().int(),
    h: z.number().int(),
    rows: z.array(z.string()),
  })),
  devices: z.object({
    device: z.record(z.string(), Share),
    input: z.record(z.string(), Share),
    renderer: z.record(z.string(), Share),
    camera: z.record(z.string(), Share),
    fps: z.record(z.string(), Share),
    actions: z.record(z.string(), z.number()),
    rebound: z.record(z.string(), Share),
  }),
  cursor: z.object({ day: z.string(), key: z.string() }).nullable().optional(),
  releases: z.number().int().min(0).optional(),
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

export function parseGameSummary(value: unknown): GameSummary | null {
  const r = GameSummary.safeParse(value);
  return r.success ? r.data : null;
}
