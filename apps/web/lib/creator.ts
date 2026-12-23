import type { ControlsSpec, ModelChoice } from "@gen/spec";
import { asModelChoice } from "./models";

export interface JobEntry {
  id: string;
  prompt: string;
  editToken?: string;
  startedAt?: number;
  answers?: Record<string, string>;
  notes?: string;
  controls?: ControlsSpec;
  gameId?: string;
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
  }
}

function remove(key: string): void {
  try {
    globalThis.localStorage?.removeItem(key);
  } catch {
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

export function getJobEntryForGame(gameId: string): JobEntry | undefined {
  return Object.values(read<Record<string, JobEntry>>(JOBS, {})).find((e) => e.gameId === gameId);
}

export function getEditToken(gameId: string): string | undefined {
  return read<Record<string, string>>(GAMES, {})[gameId];
}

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

export function getAccessCode(): string {
  const v = read<unknown>(ACCESS, "");
  return typeof v === "string" ? v : "";
}

export function saveAccessCode(code: string): void {
  if (code) write(ACCESS, code);
  else remove(ACCESS);
}

export function getModelChoice(): ModelChoice {
  return asModelChoice(read<unknown>(MODEL, "default"));
}

export function saveModelChoice(model: ModelChoice): void {
  if (model === "default") remove(MODEL);
  else write(MODEL, model);
}

export interface RevisionMemo {
  jobId: string;
  prompt: string;
  notify: boolean;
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

export function clearRunningRevision(gameId: string, jobId?: string): void {
  const all = read<Record<string, unknown>>(REVISIONS, {});
  const cur = all[gameId];
  if (cur === undefined) return;
  if (jobId && isMemo(cur) && cur.jobId !== jobId) return;
  delete all[gameId];
  if (Object.keys(all).length) write(REVISIONS, all);
  else remove(REVISIONS);
}
