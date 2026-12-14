import type { AssetManifest, GameRecord, Job, Shot, TelemetryBatch } from "@gen/spec";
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
}

/** A game as stored: the public GameRecord plus server-only fields. */
export interface StoredGame extends GameRecord {
  editTokenHash: string;
  jobId: string;
  /** Storage keys of the latest draft bundle and its resolved assets, copied on publish. */
  draftKey: string;
  draftAssetsKey: string;
  publishedAt?: number;
}

/** One stored telemetry batch. `key` orders batches of a day by arrival. */
export interface StoredTelemetry {
  day: string;
  key: string;
  receivedAt: number;
  batch: TelemetryBatch;
}

/** A UTC day as telemetry is partitioned, e.g. "2026-12-14". */
export const TELEMETRY_DAY_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Sort key of a telemetry batch: arrival time in ms, zero-padded to 13 digits, then 8 random
 * base32 characters so two batches in the same millisecond do not collide. Fixed length, so
 * string order is arrival order; both adapters use it, so a cursor works on either.
 */
export function telemetryKey(receivedAt: number): string {
  return `${String(Math.max(0, Math.floor(receivedAt))).padStart(13, "0")}#${newId(8)}`;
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

  getGame(id: string): Promise<StoredGame | null>;
  putGame(game: StoredGame): Promise<void>;
  /** Published games, most recently published first. */
  listPublishedGames(limit: number): Promise<StoredGame[]>;

  putShots(jobId: string, shots: Shot[]): Promise<void>;
  getShots(jobId: string): Promise<Shot[] | null>;
  deleteShots(jobId: string): Promise<void>;

  /** Atomically adds `by` to a counter and returns the new value. Counters expire after `ttlSeconds`. */
  addToCounter(name: string, by: number, ttlSeconds: number): Promise<number>;
  getCounter(name: string): Promise<number>;

  putFile(key: string, bytes: Uint8Array, opts: PutOptions): Promise<void>;
  getFile(key: string): Promise<Uint8Array | null>;
  copyFile(fromKey: string, toKey: string, opts: PutOptions): Promise<void>;
  publicUrl(key: string): string;

  /**
   * Stores one validated telemetry batch exactly as given (nothing about the sender), under
   * the UTC day of `receivedAt`. Raw telemetry is private: never in the public bucket or under
   * the files served at /api/files/. It expires after TELEMETRY_LIMITS.retentionDays.
   */
  putTelemetry(batch: TelemetryBatch, receivedAt: number): Promise<void>;
  /**
   * Batches received on one UTC day ("2026-12-14"), in arrival order, strictly after
   * `afterKey` (null = from the start), at most `limit`. Expired or unreadable batches are skipped.
   */
  listTelemetry(day: string, afterKey: string | null, limit: number): Promise<StoredTelemetry[]>;

  /** Public base URL of the asset library (no trailing slash). */
  libraryBase(): string;
  loadLibrary(): Promise<AssetManifest>;
}

export const EMPTY_MANIFEST: AssetManifest = { version: 0, style: "", generatedAt: "", assets: [] };
