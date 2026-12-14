import type { AssetManifest, GameRecord, Job, ReferenceCard, RevisionEntry, Shot, ControlsSpec } from "@gen/spec";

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
  /**
   * The controls set on the design sheet (StartJobRequest.controls), checked at start and
   * passed to the pipeline as PipelineInput.controls. Server-only: not part of the public Job.
   */
  controls?: ControlsSpec;
}

/** A game as stored: the public GameRecord plus server-only fields. */
/** `revisions` is stored in its own shape; the public RevisionInfo is built from it for the creator (handler.ts). */
export interface StoredGame extends Omit<GameRecord, "revisions"> {
  editTokenHash: string;
  jobId: string;
  /** Storage keys of the latest draft bundle and its resolved assets, copied on publish. */
  draftKey: string;
  draftAssetsKey: string;
  publishedAt?: number;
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
  /** Published revisions (docs/feedback/streams/e-revise.md). Shown only to the edit-token holder as GameRecord.revisions. */
  revisions?: { used: number; history: RevisionEntry[] };
  /** The revision job running now, if any; reported as revisions.activeJobId while it runs. */
  revisingJobId?: string;
}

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
  listPublishedGames(limit: number): Promise<StoredGame[]>;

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
  getReference(gameId: string): Promise<ReferenceCard | null>;
  /** Every stored reference card, in no particular order. */
  listReferences(): Promise<ReferenceCard[]>;

  /** Public base URL of the asset library (no trailing slash). */
  libraryBase(): string;
  loadLibrary(): Promise<AssetManifest>;
}

export const EMPTY_MANIFEST: AssetManifest = { version: 0, style: "", generatedAt: "", assets: [] };
