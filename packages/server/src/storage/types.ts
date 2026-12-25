import type { AssetManifest, FeedbackEntry, GameCheck, GameRecord, Job, ReferenceCard, RevisionEntry, Shot, ControlsSpec, TelemetryBatch } from "@gen/spec";
import { newId } from "../util";

export interface StoredJob extends Omit<Job, "editToken"> {
  editTokenHash?: string;
  ip: string;
  intake?: unknown;
  seed?: number;
  phase?: "plan" | "build";
  planState?: unknown;
  planChanges?: string[];
  revisionLock?: number;
  revisionRefunded?: boolean;
  revisionSlot?: number;
  revisionReserved?: boolean;
  controls?: ControlsSpec;
}

export type StoredRevisionEntry = RevisionEntry & { jobId?: string };

export interface StoredGame extends Omit<GameRecord, "revisions"> {
  editTokenHash: string;
  jobId: string;
  draftKey: string;
  draftAssetsKey: string;
  publishedAt?: number;
  check?: GameCheck;
  rev?: number;
  updatedAt?: number;
  history?: { version: number; at: number; reason: string }[];
  revisions?: { used?: number; history: StoredRevisionEntry[] };
  revisingJobId?: string;
}

export interface PublishedFilter {
  variants?: boolean;
}

export const listedBy = (only: PublishedFilter | undefined) => (game: Pick<StoredGame, "variant">): boolean => only?.variants !== false || !game.variant;

export interface StoredTelemetry {
  day: string;
  key: string;
  receivedAt: number;
  batch: TelemetryBatch;
  newSender?: boolean;
}

export interface TelemetryMeta {
  newSender?: boolean;
}

export const TELEMETRY_DAY_RE = /^\d{4}-\d{2}-\d{2}$/;

export const TELEMETRY_TIME_UNIT_MS = 60_000;

export function telemetryMinute(receivedAt: number): number {
  const ms = Math.max(0, Math.floor(receivedAt));
  return ms - (ms % TELEMETRY_TIME_UNIT_MS);
}

export function telemetryKey(receivedAt: number): string {
  return `${String(telemetryMinute(receivedAt)).padStart(13, "0")}#${newId(8)}`;
}

export interface PlayData {
  lessons: unknown;
  calibration: unknown;
  index: unknown;
  at: number;
}

export const PLAY_DATA_PARTS = ["lessons", "calibration", "index"] as const;

export const PRIVATE_DOC_NAME = /^[a-z0-9][a-z0-9_.-]{0,63}$/;
export const PLAY_GAME_DOC = (gameId: string) => `playgame.${gameId}`;
export const PLAY_INDEX_DOC = "playindex";
export const PLAY_PROBE_DOC = "playprobe";

export interface PutOptions {
  contentType: string;
  cacheControl?: string;
}

export const IMMUTABLE = "public, max-age=31536000, immutable";

export interface Storage {
  readonly kind: "local" | "aws";

  getJob(id: string): Promise<StoredJob | null>;
  putJob(job: StoredJob, opts?: { ifStatus?: Job["status"] }): Promise<boolean>;

  getGame(id: string): Promise<StoredGame | null>;
  putGameIf(game: StoredGame, expected: StoredGame | null): Promise<boolean>;
  putGame(game: StoredGame): Promise<void>;
  listPublishedGames(limit: number, before?: number, only?: PublishedFilter): Promise<StoredGame[]>;

  listDraftGames(limit: number): Promise<StoredGame[]>;

  putShots(jobId: string, shots: Shot[]): Promise<void>;
  getShots(jobId: string): Promise<Shot[] | null>;
  deleteShots(jobId: string): Promise<void>;
  putBuildRecord(jobId: string, json: string): Promise<void>;
  getBuildRecord(jobId: string): Promise<string | null>;
  putShotsStarted(jobId: string): Promise<void>;
  getShotsStarted(jobId: string): Promise<boolean>;

  addToCounter(name: string, by: number, ttlSeconds: number): Promise<number>;
  getCounter(name: string): Promise<number>;

  putFile(key: string, bytes: Uint8Array, opts: PutOptions): Promise<void>;
  getFile(key: string): Promise<Uint8Array | null>;
  copyFile(fromKey: string, toKey: string, opts: PutOptions): Promise<void>;
  publicUrl(key: string): string;

  putReference(card: ReferenceCard): Promise<void>;
  putReferenceIf(card: ReferenceCard, expected: ReferenceCard): Promise<boolean>;
  getReference(gameId: string): Promise<ReferenceCard | null>;
  listReferences(): Promise<ReferenceCard[]>;

  putTelemetry(batch: TelemetryBatch, receivedAt: number, meta?: TelemetryMeta): Promise<void>;
  listTelemetry(day: string, afterKey: string | null, limit: number): Promise<StoredTelemetry[]>;

  getTelemetryPending(gameId: string): Promise<unknown | null>;
  putTelemetryPending(gameId: string, value: unknown): Promise<void>;
  deleteTelemetryPending(gameId: string): Promise<void>;

  getTelemetryGuard(): Promise<unknown | null>;
  putTelemetryGuard(value: unknown): Promise<void>;

  getOrCreateDailySecret(day: string): Promise<string>;

  putPlayData(data: PlayData): Promise<void>;
  getPlayData(): Promise<PlayData | null>;

  putPrivateDoc(name: string, value: unknown): Promise<void>;
  getPrivateDoc(name: string): Promise<unknown | null>;
  deletePrivateDoc(name: string): Promise<void>;

  putFeedback(entry: FeedbackEntry): Promise<void>;
  listFeedback(limit: number): Promise<FeedbackEntry[]>;

  libraryBase(): string;
  loadLibrary(): Promise<AssetManifest>;
}

export const EMPTY_MANIFEST: AssetManifest = { version: 0, style: "", generatedAt: "", assets: [] };
