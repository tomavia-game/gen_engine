import type { AssetManifest, FeedbackEntry, GameCheck, GameRecord, Job, ReferenceCard, RevisionEntry, Shot, ControlsSpec, TelemetryBatch } from "@gen/spec";
import { newId } from "../util";

/** A job as stored: the public Job minus the edit token, plus server-only fields. */
export interface StoredJob extends Omit<Job, "editToken"> {
  /** sha256 hex of the edit token; set when the job starts. */
  editTokenHash?: string;
  /** Client IP that created the job (for logs and abuse review). */
  ip: string;
  /** Opaque intake state handed back to runPipeline. */
  intake?: unknown;
  seed?: number;
  /**
   * What the worker does next for a running job (docs/FLESHOUT.md, O1): "plan" writes or
   * revises the plan and stops in review; "build" (or absent) runs the pipeline.
   */
  phase?: "plan" | "build";
  /** Opaque PlanOutput.state of the plan shown; passed back as PipelineInput.plan. */
  planState?: unknown;
  /** The creator's change requests, oldest first; the last one is applied by the next plan phase. */
  planChanges?: string[];
  /** A revision job's lock token (revise/lock.ts), given back by the worker when the job ends. */
  revisionLock?: number;
  /** A revision job gave its edit back when it ended (revise/end.ts); written in the job's one ending write. */
  revisionRefunded?: boolean;
  /**
   * A revision job's slot (revise/end.ts): its number among the game's revision jobs, the value
   * `revjobs#<gameId>` took for it. Its edit is the counter `revslot#<gameId>#<slot>` (1 while it
   * holds one). Absent on jobs written before slots, whose edit is on `revused#<gameId>`.
   */
  revisionSlot?: number;
  /**
   * The route has written the revision job but not yet taken its edit (code review 5, finding 3).
   * The worker never runs a reserved job; the route clears the mark once the edit is taken.
   * A reserved job left behind by a dead request is ended by the stale rule (revise/active.ts).
   */
  revisionReserved?: boolean;
  /**
   * The controls set on the design sheet (StartJobRequest.controls), checked at start and
   * passed to the pipeline as PipelineInput.controls. Server-only: not part of the public Job.
   */
  controls?: ControlsSpec;
}

/**
 * A history entry as stored: the public entry plus the revision job that made it, so the stale
 * rule can tell that a dead job's revision was published (code review 5, finding 5). The job id
 * is stripped before the creator sees the history.
 */
export type StoredRevisionEntry = RevisionEntry & { jobId?: string };

/** A game as stored: the public GameRecord plus server-only fields. */
/** `revisions` is stored in its own shape; the public RevisionInfo is built from it for the creator (handler.ts). */
export interface StoredGame extends Omit<GameRecord, "revisions"> {
  editTokenHash: string;
  jobId: string;
  /** Storage keys of the latest draft bundle and its resolved assets, copied on publish. */
  draftKey: string;
  draftAssetsKey: string;
  publishedAt?: number;
  /** The last check of this version on a newer build (republish.ts with `mark`); dropped by the next publish. */
  check?: GameCheck;
  /**
   * The record's write counter: every write of the record adds one, and every write is
   * conditional on the counter the writer read (Storage.putGameIf). Set by the storage
   * adapter only; never copy it from one record to another. Absent on records written before it existed (read as 0).
   */
  rev?: number;
  /** When the newest version was published (publishedAt stays the first time, so the gallery order is stable). */
  updatedAt?: number;
  /** One entry per published version, oldest first, the newest PUBLISH_HISTORY kept (publish.ts). */
  history?: { version: number; at: number; reason: string }[];
  /** Counted edit prompts (docs/feedback/streams/e-revise.md): the history. `used` is only on records from before the count moved to the counter `revused#<id>` (revise/end.ts); read it through `editsUsed`. Shown only to the edit-token holder as GameRecord.revisions. */
  revisions?: { used?: number; history: StoredRevisionEntry[] };
  /** The revision job running now, if any; reported as revisions.activeJobId while it runs. */
  revisingJobId?: string;
}

/** One stored telemetry batch. `key` orders batches of a day by arrival. */
export interface StoredTelemetry {
  day: string;
  key: string;
  receivedAt: number;
  batch: TelemetryBatch;
  /**
   * Set by the route on the first batch of a sender's first session of a game on a UTC day
   * (TelemetryMeta). One anonymous bit: it cannot link two sessions or name a sender.
   */
  newSender?: boolean;
}

/** What the route may store beside a batch. Nothing in it identifies or links a sender. */
export interface TelemetryMeta {
  /** The first session of its sender for this game today (counts distinct people at export). */
  newSender?: boolean;
}

/** A UTC day as telemetry is partitioned, e.g. "2026-12-14". */
export const TELEMETRY_DAY_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * The arrival time a stored batch keeps: whole minutes (code review 3, m9). With the batch's
 * own `t` (seconds since its session began) a millisecond arrival time would date a play to the
 * second and could be joined with edge logs; the aggregates never need more than the day.
 */
export const TELEMETRY_TIME_UNIT_MS = 60_000;

/** An arrival time truncated to its UTC minute, as every stored batch (key, record, ttl) keeps it. */
export function telemetryMinute(receivedAt: number): number {
  const ms = Math.max(0, Math.floor(receivedAt));
  return ms - (ms % TELEMETRY_TIME_UNIT_MS);
}

/**
 * Sort key of a telemetry batch: the arrival time truncated to the minute, in ms zero-padded to
 * 13 digits, then `#` and 8 random base32 characters (40 bits; the adapters also refuse to
 * overwrite an existing key, so a collision inside one minute draws a new suffix instead of
 * losing a batch). Both adapters use it, so a cursor works on either.
 *
 * Ordering, which the export's cursor relies on (packages/telemetry/src/aggregate/export.ts):
 * keys order by minute, and inside one minute in no particular order. That is safe because the
 * cursor never passes a batch younger than the settle window, measured on the truncated
 * `receivedAt`. A batch written after an export passed key `T#x` has a minute later than T as
 * long as settle >= one minute (the width of a truncated minute) + the longest time between
 * the route reading its clock and the item landing (the API function's timeout, 30 s) + clock
 * skew between the writing instance and the exporter. The aggregator's own default (two
 * minutes) leaves 30 s for skew between NTP-synced machines; the export script passes three
 * minutes, leaving 90 s, and never less than 90 s against AWS (exportSettleMs in
 * telemetryExport.ts). Everything in the same minute is then complete before any of it is
 * passed, so its order inside the minute does not matter.
 *
 * Keys written before this change hold the arrival to the millisecond (`<13-digit ms>#<8>`).
 * They have the same width and the same 13-digit time prefix, so plain string order still sorts
 * old and new keys by time; the listing reports their `receivedAt` truncated to the minute too.
 */
export function telemetryKey(receivedAt: number): string {
  return `${String(telemetryMinute(receivedAt)).padStart(13, "0")}#${newId(8)}`;
}

/** The play-data aggregates as the export last stored them (Storage.putPlayData). */
export interface PlayData {
  lessons: unknown;
  calibration: unknown;
  index: unknown;
  /** When the export stored them (ms). */
  at: number;
}

/** The names under which the play-data parts are stored, in a fixed order. */
export const PLAY_DATA_PARTS = ["lessons", "calibration", "index"] as const;

export interface PutOptions {
  contentType: string;
  /** Cache-Control header for the stored object. */
  cacheControl?: string;
}

/** Cache-Control for keys that never change once written. */
export const IMMUTABLE = "public, max-age=31536000, immutable";

/**
 * One interface, two adapters (local files, AWS). Keys are slash-separated
 * paths; public URLs for them come from `publicUrl`.
 */
export interface Storage {
  readonly kind: "local" | "aws";

  getJob(id: string): Promise<StoredJob | null>;
  /**
   * Writes the job. With `ifStatus`, writes only when the stored job currently
   * has that status and returns false otherwise (used to make start idempotent).
   */
  putJob(job: StoredJob, opts?: { ifStatus?: Job["status"] }): Promise<boolean>;

  /** The game record as stored now (a consistent read: never an older copy). */
  getGame(id: string): Promise<StoredGame | null>;
  /**
   * The one way a game record is written. Writes `game` only when the stored record is
   * still the one the writer read: `expected` is that record (its write counter `rev` is
   * what is compared), or null when the game must not exist yet. On success the stored
   * record's counter is one higher and `game.rev` is set to it, so the same object can be
   * the `expected` of the writer's next write. Returns false, writing nothing, when anyone
   * wrote the record in between, whatever they changed (a version, a revision count, a
   * lock field): a writer holding an older copy never wins.
   */
  putGameIf(game: StoredGame, expected: StoredGame | null): Promise<boolean>;
  /**
   * Unconditional write, for seeding a store in tests and for nothing else: it overwrites
   * whatever is there. Server code uses putGameIf (or updateGame in games.ts).
   */
  putGame(game: StoredGame): Promise<void>;
  /** Published games, most recently published first. */
  /** With `before`, only games first published before that time (ms): the next page of the gallery. */
  listPublishedGames(limit: number, before?: number): Promise<StoredGame[]>;

  /** Games that were never published (drafts made before automatic publishing), in no particular order. */
  listDraftGames(limit: number): Promise<StoredGame[]>;

  putShots(jobId: string, shots: Shot[]): Promise<void>;
  getShots(jobId: string): Promise<Shot[] | null>;
  /** Clears the shots and the started mark. */
  deleteShots(jobId: string): Promise<void>;
  /**
   * The build record of a job (jobs/record.ts, issue #47), as JSON text of at most RECORD_MAX_BYTES.
   * Operator-only: it holds the game as written, so it is kept with the job records (local db/builds/,
   * a DynamoDB item on AWS), never under the files the CDN or /api/files serve.
   */
  putBuildRecord(jobId: string, json: string): Promise<void>;
  getBuildRecord(jobId: string): Promise<string | null>;
  /** The client's "I have loaded the draft and am rendering" mark (POST /shots/started); no free text. */
  putShotsStarted(jobId: string): Promise<void>;
  getShotsStarted(jobId: string): Promise<boolean>;

  /** Atomically adds `by` to a counter and returns the new value. Counters expire after `ttlSeconds`. */
  addToCounter(name: string, by: number, ttlSeconds: number): Promise<number>;
  getCounter(name: string): Promise<number>;

  putFile(key: string, bytes: Uint8Array, opts: PutOptions): Promise<void>;
  getFile(key: string): Promise<Uint8Array | null>;
  copyFile(fromKey: string, toKey: string, opts: PutOptions): Promise<void>;
  publicUrl(key: string): string;

  /** The reference card of a published game (one per game: the newest version's). */
  putReference(card: ReferenceCard): Promise<void>;
  /**
   * Write `card` only if the stored card is still exactly `expected` (the card as it was read).
   * False when it is not: a publish wrote a newer card meanwhile, and a publish never loses to
   * upkeep. The one caller is the library's upkeep (references.ts).
   */
  putReferenceIf(card: ReferenceCard, expected: ReferenceCard): Promise<boolean>;
  getReference(gameId: string): Promise<ReferenceCard | null>;
  /** Every stored reference card, in no particular order. */
  listReferences(): Promise<ReferenceCard[]>;

  /**
   * Stores one validated telemetry batch exactly as given (nothing about the sender), under
   * the UTC day of `receivedAt`. Raw telemetry is private: never in the public bucket or under
   * the files served at /api/files/. It expires after TELEMETRY_LIMITS.retentionDays.
   * `meta.newSender` is stored only when true.
   */
  putTelemetry(batch: TelemetryBatch, receivedAt: number, meta?: TelemetryMeta): Promise<void>;
  /**
   * Batches received on one UTC day ("2026-12-14"), in arrival order, strictly after
   * `afterKey` (null = from the start), at most `limit`. Expired or unreadable batches are skipped.
   */
  listTelemetry(day: string, afterKey: string | null, limit: number): Promise<StoredTelemetry[]>;

  /**
   * The export's private memory for games with too few plays to appear in the committed
   * files (telemetry `pending`): one opaque JSON value per game id, replaced whole. Private
   * like raw telemetry: never in the bucket, never under /api/files/.
   */
  getTelemetryPending(gameId: string): Promise<unknown | null>;
  putTelemetryPending(gameId: string, value: unknown): Promise<void>;
  deleteTelemetryPending(gameId: string): Promise<void>;

  /**
   * The telemetry export's per-session guard state (SessionGuard in @gen/telemetry; session ids
   * inside, so private like the pending store), one opaque JSON value replaced whole. Stored
   * under its own key, which no game id can equal (code review 5): AWS `telguard / state` with
   * chunks beside it, local `db/telguard.json`. Before this it lived in the pending store under
   * the game-shaped id `sessionguard0` (LEGACY_GUARD_PENDING_ID in telemetryOutbox.ts, which still reads it there and moves it).
   */
  getTelemetryGuard(): Promise<unknown | null>;
  putTelemetryGuard(value: unknown): Promise<void>;

  /**
   * A random secret for one UTC day ("2026-12-14"), made on first use (32 random bytes, hex)
   * and shared by every API instance: the first writer wins a conditional put and the others
   * read its value. Kept private (never in the bucket) and forgotten after two days. The
   * telemetry route salts its sender hash with it, so the hash cannot be brute-forced back to
   * an address from anything in the repository.
   */
  getOrCreateDailySecret(day: string): Promise<string>;

  /**
   * The live copy of the play-data aggregates (telemetry/lessons.json, calibration.json,
   * index.json) that the export writes and the running pipeline reads through
   * PipelineHost.playData. Private: never in the bucket. A reader sees a complete set (the
   * one before a write in progress, or the new one) or null, never a mixture.
   */
  putPlayData(data: PlayData): Promise<void>;
  getPlayData(): Promise<PlayData | null>;

  /**
   * Player feedback on games (feedback.ts in @gen/spec). Private: never in the bucket, never
   * under /api/files/. Listed newest first, at most `limit`.
   */
  putFeedback(entry: FeedbackEntry): Promise<void>;
  listFeedback(limit: number): Promise<FeedbackEntry[]>;

  /** Public base URL of the asset library (no trailing slash). */
  libraryBase(): string;
  loadLibrary(): Promise<AssetManifest>;
}

export const EMPTY_MANIFEST: AssetManifest = { version: 0, style: "", generatedAt: "", assets: [] };
