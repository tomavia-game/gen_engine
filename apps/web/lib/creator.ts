/**
 * What this browser remembers about the games it made: job ids with their
 * edit tokens (so a reload resumes the progress screen) and, once a game
 * exists, the edit token that lets this browser publish it.
 *
 * localStorage can be missing or throw (private mode, blocked storage), so
 * every access is guarded and the app keeps working without it.
 */

export interface JobEntry {
  id: string;
  prompt: string;
  editToken?: string;
  /** Client clock when the pipeline was started, for the elapsed timer. */
  startedAt?: number;
  answers?: Record<string, string>;
  /** The creator's note from the design sheet, kept for a retry. */
  notes?: string;
  gameId?: string;
  createdAt: number;
}

const JOBS = "gen.jobs.v1";
const GAMES = "gen.games.v1";
const ACTIVE = "gen.activeJob.v1";
const ACCESS = "gen.accessCode.v1";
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

export function getEditToken(gameId: string): string | undefined {
  return read<Record<string, string>>(GAMES, {})[gameId];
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
