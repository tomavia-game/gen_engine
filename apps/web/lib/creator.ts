/**
 * What this browser remembers about the games it made: job ids with their
 * edit tokens (so a reload resumes the progress screen) and, once a game
 * exists, its edit token: it marks this browser as the creator (the play page
 * shows the creator's own note and tags), lets it revise the game and lets it
 * publish an old draft made before every finished game went to the gallery
 * automatically; and the revision of a game that is still running (so a reload resumes it).
 *
 * localStorage can be missing or throw (private mode, blocked storage), so
 * every access is guarded and the app keeps working without it.
 */
import type { ControlsSpec, ModelChoice } from "@gen/spec";
import { asModelChoice } from "./models";

export interface JobEntry {
  id: string;
  prompt: string;
  editToken?: string;
  /** Client clock when the pipeline was started, for the elapsed timer. */
  startedAt?: number;
  answers?: Record<string, string>;
  /** The creator's note from the design sheet, kept for a retry. */
  notes?: string;
  /** The design sheet's controls as sent (only what differs from the defaults), kept for a retry. */
  controls?: ControlsSpec;
  gameId?: string;
  /** Set only when the job runs on a model other than the default (from `job.model`), for the play page's tag. */
  model?: ModelChoice;
  createdAt: number;
}

const JOBS = "gen.jobs.v1";
const GAMES = "gen.games.v1";
const ACTIVE = "gen.activeJob.v1";
const ACCESS = "gen.accessCode.v1";
const MODEL = "gen.model.v1";
const NOTED = "gen.galleryNoted.v1";
const MAX_JOBS = 20;

function read<T>(key: string, fallback: T): T {
  try {
    const raw = globalThis.localStorage?.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function write(key: string, value: unknown): void {
  try {
    globalThis.localStorage?.setItem(key, JSON.stringify(value));
  } catch {
    // Storage full or blocked: the session still works, it just won't survive a reload.
  }
}

function remove(key: string): void {
  try {
    globalThis.localStorage?.removeItem(key);
  } catch {
    /* ignore */
  }
}

export function getJobEntry(id: string): JobEntry | undefined {
  return read<Record<string, JobEntry>>(JOBS, {})[id];
}

export function saveJobEntry(entry: Partial<JobEntry> & { id: string }): JobEntry {
  const all = read<Record<string, JobEntry>>(JOBS, {});
  const defaults: JobEntry = { id: entry.id, prompt: "", createdAt: Date.now() };
  const merged: JobEntry = Object.assign(defaults, all[entry.id], stripUndefined(entry));
  all[entry.id] = merged;
  // Keep the newest few so the store does not grow forever.
  const kept = Object.values(all).sort((a, b) => b.createdAt - a.createdAt).slice(0, MAX_JOBS);
  write(JOBS, Object.fromEntries(kept.map((e) => [e.id, e])));
  return merged;
}

export function setActiveJob(id: string | null): void {
  if (id) write(ACTIVE, id);
  else remove(ACTIVE);
}

export function getActiveJob(): JobEntry | undefined {
  const id = read<string | null>(ACTIVE, null);
  return id ? getJobEntry(id) : undefined;
}

export function rememberGame(gameId: string, editToken: string): void {
  const all = read<Record<string, string>>(GAMES, {});
  all[gameId] = editToken;
  write(GAMES, all);
}

/** The job this browser made a game with, if it remembers one. */
export function getJobEntryForGame(gameId: string): JobEntry | undefined {
  return Object.values(read<Record<string, JobEntry>>(JOBS, {})).find((e) => e.gameId === gameId);
}

export function getEditToken(gameId: string): string | undefined {
  return read<Record<string, string>>(GAMES, {})[gameId];
}

/** Whether the play page already showed the creator its "in the gallery" note for this game (shown once). */
export function isGalleryNoteSeen(gameId: string): boolean {
  return read<string[]>(NOTED, []).includes(gameId);
}

export function markGalleryNoteSeen(gameId: string): void {
  const seen = read<string[]>(NOTED, []).filter((id) => id !== gameId);
  write(NOTED, [gameId, ...seen].slice(0, MAX_JOBS));
}

function stripUndefined<T extends object>(o: T): Partial<T> {
  return Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) as Partial<T>;
}

/** The access code this browser last made a game with, for sites that ask for one. Empty when none. */
export function getAccessCode(): string {
  const v = read<unknown>(ACCESS, "");
  return typeof v === "string" ? v : "";
}

export function saveAccessCode(code: string): void {
  if (code) write(ACCESS, code);
  else remove(ACCESS);
}

/**
 * The model choice the creator last set on the home page. It is only a preference: the
 * form applies it only while the server offers that choice (lib/models.ts, effectiveModel).
 */
export function getModelChoice(): ModelChoice {
  return asModelChoice(read<unknown>(MODEL, "default"));
}

export function saveModelChoice(model: ModelChoice): void {
  if (model === "default") remove(MODEL);
  else write(MODEL, model);
}

/* ------------------------------------------------------------ running revisions */

/**
 * A revision this browser asked for and has not seen end yet, so a reload picks it up
 * (the server also reports it as `revisions.activeJobId`). One per game: the server runs
 * at most one revision of a game at a time.
 */
export interface RevisionMemo {
  jobId: string;
  /** The creator's request, shown while it runs. */
  prompt: string;
  /** The creator ticked "Tell me when it is done" (and the browser granted it at the time). */
  notify: boolean;
  /** Client clock when it was asked for. */
  startedAt: number;
}

const REVISIONS = "gen.revisions.v1";

function isMemo(v: unknown): v is RevisionMemo {
  const m = v as Partial<RevisionMemo> | null;
  return !!m && typeof m.jobId === "string" && typeof m.prompt === "string";
}

export function getRunningRevision(gameId: string): RevisionMemo | undefined {
  const v = read<Record<string, unknown>>(REVISIONS, {})[gameId];
  if (!isMemo(v)) return undefined;
  return { jobId: v.jobId, prompt: v.prompt, notify: v.notify === true, startedAt: typeof v.startedAt === "number" ? v.startedAt : 0 };
}

export function saveRunningRevision(gameId: string, memo: RevisionMemo): void {
  const all = read<Record<string, unknown>>(REVISIONS, {});
  all[gameId] = memo;
  write(REVISIONS, all);
}

/** Forget the running revision of a game; with `jobId`, only when it is that job. */
export function clearRunningRevision(gameId: string, jobId?: string): void {
  const all = read<Record<string, unknown>>(REVISIONS, {});
  const cur = all[gameId];
  if (cur === undefined) return;
  if (jobId && isMemo(cur) && cur.jobId !== jobId) return;
  delete all[gameId];
  if (Object.keys(all).length) write(REVISIONS, all);
  else remove(REVISIONS);
}
