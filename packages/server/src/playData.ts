/**
 * The live play data the pipeline reads through PipelineHost.playData (design review ruling 22,
 * docs/OPERATIONS.md "How fresh data reaches the live site").
 *
 * The telemetry export writes the aggregate files to the repository and a private copy to
 * storage (Storage.putPlayData). Running servers read that copy, so new play data needs no
 * code deploy and starts none. Each server instance keeps what it read for PLAY_DATA_TTL_MS,
 * so a job sees data at most that stale and a storage read costs at most one per period.
 *
 * Never an error: a storage failure is null (a run without play data). With STORAGE=local and
 * nothing stored, the committed files under <repo>/telemetry/ are read instead, so local
 * development sees them.
 */
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { findRepoRoot } from "./config";
import type { Storage } from "./storage/types";

export const PLAY_DATA_TTL_MS = 10 * 60_000;
export const PLAY_DATA_EMPTY_TTL_MS = 30_000;

export type PlayDataView = { lessons?: unknown; calibration?: unknown; index?: unknown } | null;

type Entry = { value: Promise<PlayDataView>; until: number };
/** Per storage instance (one per server or Lambda instance), so every job of an instance shares it. */
const cache = new WeakMap<object, Entry>();

export interface PlayDataOptions {
  now?: () => number;
  /** Where the committed files are read from when local storage holds no copy (default <repo>/telemetry). */
  repoTelemetryDir?: string;
  log?: (line: string) => void;
}

/** Reads the play data for a job, through the instance cache. */
export function readPlayData(storage: Storage, opts: PlayDataOptions = {}): Promise<PlayDataView> {
  const now = (opts.now ?? Date.now)();
  const hit = cache.get(storage);
  if (hit && hit.until > now) return hit.value;
  const value = load(storage, opts);
  const entry: Entry = { value, until: now + PLAY_DATA_TTL_MS };
  cache.set(storage, entry);
  // Nothing read (no copy yet, a read during the export's write, a failure) is believed only briefly.
  void value.then((v) => {
    if (v === null) entry.until = Math.min(entry.until, now + PLAY_DATA_EMPTY_TTL_MS);
  });
  return value;
}

/** Forgets what an instance read (tests). */
export function forgetPlayData(storage: Storage): void {
  cache.delete(storage);
}

async function load(storage: Storage, opts: PlayDataOptions): Promise<PlayDataView> {
  try {
    const stored = await storage.getPlayData();
    if (stored) return { lessons: stored.lessons, calibration: stored.calibration, index: stored.index };
    if (storage.kind === "local") return await committedFiles(opts.repoTelemetryDir ?? join(findRepoRoot(), "telemetry"));
    return null;
  } catch (err) {
    const e = err as { name?: string; message?: string };
    (opts.log ?? console.error)(`[gen/server] play data could not be read: ${e?.name ?? "Error"}: ${e?.message ?? String(err)}`);
    return null;
  }
}

async function committedFiles(dir: string): Promise<PlayDataView> {
  const read = async (name: string): Promise<unknown> => {
    try {
      return JSON.parse(await readFile(join(dir, name), "utf8")) as unknown;
    } catch {
      return undefined;
    }
  };
  const [lessons, calibration, index] = await Promise.all([read("lessons.json"), read("calibration.json"), read("index.json")]);
  if (lessons === undefined && calibration === undefined && index === undefined) return null;
  return { lessons, calibration, index };
}
