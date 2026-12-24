import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { findRepoRoot } from "./config";
import type { Storage } from "./storage/types";

export const PLAY_DATA_TTL_MS = 10 * 60_000;
export const PLAY_DATA_EMPTY_TTL_MS = 30_000;

export type PlayDataView = { lessons?: unknown; calibration?: unknown; index?: unknown } | null;

type Entry = { value: Promise<PlayDataView>; until: number };
const cache = new WeakMap<object, Entry>();

export interface PlayDataOptions {
  now?: () => number;
  repoTelemetryDir?: string;
  log?: (line: string) => void;
}

export function readPlayData(storage: Storage, opts: PlayDataOptions = {}): Promise<PlayDataView> {
  const now = (opts.now ?? Date.now)();
  const hit = cache.get(storage);
  if (hit && hit.until > now) return hit.value;
  const value = load(storage, opts);
  const entry: Entry = { value, until: now + PLAY_DATA_TTL_MS };
  cache.set(storage, entry);
  void value.then((v) => {
    if (v === null) entry.until = Math.min(entry.until, now + PLAY_DATA_EMPTY_TTL_MS);
  });
  return value;
}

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
