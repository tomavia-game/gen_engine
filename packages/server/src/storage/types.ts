import type { AssetManifest, GameRecord, Job, Shot } from "@gen/spec";

/** A job as stored: the public Job minus the edit token, plus server-only fields. */
export interface StoredJob extends Omit<Job, "editToken"> {
  /** sha256 hex of the edit token; set when the job starts. */
  editTokenHash?: string;
  /** Client IP that created the job (for logs and abuse review). */
  ip: string;
  /** Opaque intake state handed back to runPipeline. */
  intake?: unknown;
  seed?: number;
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

  /** Public base URL of the asset library (no trailing slash). */
  libraryBase(): string;
  loadLibrary(): Promise<AssetManifest>;
}

export const EMPTY_MANIFEST: AssetManifest = { version: 0, style: "", generatedAt: "", assets: [] };
