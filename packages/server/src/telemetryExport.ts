/**
 * What the telemetry export (scripts/telemetry-export.ts) needs from the server's storage,
 * beyond the raw batches: what a published game version allows (its closed set of ids, design
 * review ruling 7), where its content epochs begin (ruling 11), and where the live copy of the
 * aggregates goes (ruling 22).
 *
 * The pure pieces (`epochStarts`, `bundleAreas`) are typed and tested here. The two adapters
 * that feed runExport are typed against a locally declared ClosedSet shape and take the
 * builder as a parameter, so they can be tested with a stand-in.
 */
import { mkdir, readFile, readdir, rename, rm, writeFile } from "node:fs/promises";
import { dirname, isAbsolute, relative, resolve } from "node:path";
import { isOpenWorld, parseSpec, type GameBundle, type GameSpec } from "@gen/spec";
import { buildWorld } from "@gen/worldgen";
import { versionKeys } from "./keys";
import type { PlayData, Storage, StoredGame } from "./storage/types";

/** The publish reason of a version made by a controls save (publish.ts): it keeps the content epoch. */
export const CONTROLS_REASON = "controls";

/**
 * The versions that begin a content epoch, ascending: every version in the history whose
 * reason is not a controls save, plus version 1 when the history is missing or does not reach
 * back to it (history keeps only the newest entries, and older games have none: everything
 * before the oldest known entry counts as one epoch), plus the game's `contentVersion` when
 * the record carries one.
 */
export function epochStarts(history: StoredGame["history"] | undefined, contentVersion?: unknown): number[] {
  const starts = new Set<number>();
  const entries = (Array.isArray(history) ? history : []).filter((h) => Number.isInteger(h?.version) && h.version >= 1);
  for (const h of entries) if (h.reason !== CONTROLS_REASON) starts.add(h.version);
  if (!entries.some((h) => h.version === 1)) starts.add(1);
  if (typeof contentVersion === "number" && Number.isInteger(contentVersion) && contentVersion >= 1) starts.add(contentVersion);
  return [...starts].sort((a, b) => a - b);
}

/**
 * The area ids a game's own bundle knows: the built world's areas (the world is rebuilt from
 * the spec and its seed exactly as the player does), plus, for an open world, the region ids
 * (its districts share one area).
 */
export function bundleAreas(spec: GameSpec): string[] {
  return bundleWorld(spec).ids;
}

/**
 * The same, with the size of every built area in tiles: the closed set allows one position grid
 * shape per area and clamps positions into it (an open world's districts have no size of their
 * own; positions there are reported in the shared area).
 */
export function bundleWorld(spec: GameSpec): { ids: string[]; sizes: Record<string, { w: number; h: number }> } {
  const world = buildWorld(spec, spec.meta.seed);
  const ids = new Set(Object.keys(world.areas));
  if (isOpenWorld(spec)) for (const r of spec.regions) ids.add(r.id);
  const sizes: Record<string, { w: number; h: number }> = {};
  for (const [id, a] of Object.entries(world.areas)) sizes[id] = { w: a.w, h: a.h };
  return { ids: [...ids].sort(), sizes };
}

/**
 * The spec of a published version, or null when its bundle does not exist or is not a valid
 * spec. A storage error is thrown, not turned into null: the export must fail before its cursor
 * moves, or the game's batches would be skipped as unknown for good.
 */
export async function publishedSpec(storage: Pick<Storage, "getFile">, game: string, version: number): Promise<GameSpec | null> {
  if (!Number.isInteger(version) || version < 1) return null;
  const bytes = await storage.getFile(versionKeys(game, version).bundle);
  if (!bytes) return null;
  try {
    const bundle = JSON.parse(new TextDecoder().decode(bytes)) as Partial<GameBundle>;
    return parseSpec(bundle.spec);
  } catch {
    return null;
  }
}

/** Whatever the builder returns (the aggregator's ClosedSet in the export, a stand-in in tests): it is only passed through. */
export type ClosedSetLike = object;

/**
 * runExport's `closed` option: what a game version's own bundle allows, or null (its batches
 * are skipped) when the bundle is missing, does not parse or its world cannot be built. A
 * storage error propagates and fails the run before the cursor moves.
 */
export function closedFromStorage<C extends ClosedSetLike>(
  storage: Pick<Storage, "getFile">,
  fromSpec: (spec: GameSpec, areaIds: readonly string[], areaSizes?: Record<string, { w: number; h: number }>) => C,
): (game: string, version: number) => Promise<C | null> {
  return async (game, version) => {
    const spec = await publishedSpec(storage, game, version);
    if (!spec) return null;
    try {
      const world = bundleWorld(spec);
      return fromSpec(spec, world.ids, world.sizes);
    } catch {
      return null;
    }
  };
}

/**
 * runExport's `epochs` option: the versions of a game that begin a content epoch; [1] for an
 * unknown game. A storage error propagates and fails the run.
 */
export function epochsFromStorage(storage: Pick<Storage, "getGame">): (game: string) => Promise<number[]> {
  return async (game) => {
    const rec = await storage.getGame(game);
    if (!rec) return [1];
    return epochStarts(rec.history, (rec as StoredGame & { contentVersion?: unknown }).contentVersion);
  };
}

/** The bot's side of the calibration for one game version, as runExport's `baselines` reads it. */
export type BaselineLike = { stages: Record<string, number>; bosses: Record<string, { attempts: number; seconds: number }> };

/**
 * runExport's `baselines` option: the human profile's report stored on the game's bundle when
 * it was verified (GameBundle.human, stream G). A missing bundle, or one without a usable
 * report (games made before it existed), is null: left out of the people-against-bot ratios.
 * A storage error propagates and fails the run.
 */
export function baselinesFromStorage(storage: Pick<Storage, "getFile">): (game: string, version: number) => Promise<BaselineLike | null> {
  return async (game, version) => {
    if (!Number.isInteger(version) || version < 1) return null;
    const bytes = await storage.getFile(versionKeys(game, version).bundle);
    if (!bytes) return null;
    let human: { stages?: Record<string, unknown>; bosses?: { ref?: unknown; tries?: unknown; seconds?: unknown }[] } | undefined;
    try {
      human = (JSON.parse(new TextDecoder().decode(bytes)) as { human?: typeof human }).human;
    } catch {
      return null;
    }
    if (!human || typeof human !== "object") return null;
    const stages: BaselineLike["stages"] = {};
    for (const [k, v] of Object.entries(human.stages ?? {})) if (typeof v === "number" && v > 0) stages[k] = v;
    const bosses: BaselineLike["bosses"] = {};
    for (const b of Array.isArray(human.bosses) ? human.bosses : []) {
      if (typeof b?.ref === "string" && typeof b.tries === "number" && typeof b.seconds === "number") bosses[b.ref] = { attempts: b.tries, seconds: b.seconds };
    }
    return Object.keys(stages).length || Object.keys(bosses).length ? { stages, bosses } : null;
  };
}

/** Stores the live copy the running servers read (playData.ts), when the export produced one. */
export async function storeLive(
  storage: Pick<Storage, "putPlayData">,
  live: { lessons: unknown; calibration: unknown; index: unknown } | null | undefined,
  at: number,
): Promise<boolean> {
  if (!live) return false;
  const data: PlayData = { lessons: live.lessons, calibration: live.calibration, index: live.index, at };
  await storage.putPlayData(data);
  return true;
}

/**
 * What one run of the export may write (code review 3, m2). Production's pending store (the
 * accumulators of games under the floor) and the live copy the running servers read are shared
 * by every branch, so only the authoritative run writes them: the workflow on `main`, which sets
 * TELEMETRY_EXPORT_WRITE=1. Any other run against AWS (a developer's machine with credentials, a
 * manual dispatch on another branch) is a dry run: it reads raw batches and the pending store,
 * computes everything, writes the files only into a folder that is not the repository's own
 * `telemetry/` (otherwise it keeps them in memory), keeps pending accumulators in that folder
 * (or in memory), and stores no live copy. Local storage is not shared, so it is always writable.
 */
export interface ExportModeInput {
  storage: "aws" | "local";
  /** TELEMETRY_EXPORT_WRITE=1. */
  write: boolean;
  /** Where the files go (TELEMETRY_DIR), resolved to an absolute path. */
  dir: string;
  /** The repository's own telemetry/ folder, resolved to an absolute path. */
  repoTelemetryDir: string;
}

export interface ExportMode {
  dryRun: boolean;
  /** Write the aggregate files and state.json to `dir` on disk (else they are computed in memory only). */
  files: boolean;
  /**
   * Where the accumulators of games under the floor are saved: the storage's private pending
   * store, a folder on disk under `dir` (read through to the storage for games it does not
   * hold), or memory (likewise).
   */
  pending: "storage" | "folder" | "memory";
  /** Store the live copy the running servers read. */
  live: boolean;
}

export function exportMode(input: ExportModeInput): ExportMode {
  if (input.storage === "local" || input.write) return { dryRun: false, files: true, pending: "storage", live: true };
  const files = trimSlash(input.dir) !== trimSlash(input.repoTelemetryDir);
  return { dryRun: true, files, pending: files ? "folder" : "memory", live: false };
}

const trimSlash = (p: string) => p.replace(/[\\/]+$/, "");

/**
 * Why a private outbox may not be written at `outbox`, or null when it may: it holds session ids,
 * so it must be outside the repository, where `git add -A telemetry` or anything else could commit it.
 */
export function outboxPathProblem(repoRoot: string, outbox: string): string | null {
  const rel = relative(resolve(repoRoot), resolve(outbox));
  return rel === "" || (!rel.startsWith("..") && !isAbsolute(rel)) ? "TELEMETRY_PRIVATE_OUTBOX must be outside the repository" : null;
}

/** The rows one run may read, from TELEMETRY_EXPORT_MAX_ROWS (a whole number from 1); undefined for the default. */
export function exportMaxRows(raw: string | undefined): number | undefined {
  const n = Number(raw?.trim());
  return raw?.trim() && Number.isInteger(n) && n >= 1 ? n : undefined;
}

/**
 * An error as a log line may carry it. The export's lines become workflow annotations, and an
 * AWS error's message names resources by ARN, with the account id in it: every ARN and every
 * run of twelve digits is replaced, and the text is cut to one line of bounded length.
 */
export function safeErrorText(err: unknown): string {
  const e = err as { name?: unknown; message?: unknown } | null;
  const name = typeof e?.name === "string" && /^[A-Za-z0-9_.]{1,60}$/.test(e.name) ? e.name : "Error";
  const message = (typeof e?.message === "string" ? e.message : String(err))
    .replace(/arn:[^\s"',)]+/gi, "<arn>")
    .replace(/\d{12}/g, "<number>")
    .replace(/\s+/g, " ")
    .slice(0, 300);
  return `${name}: ${message}`;
}

/** TELEMETRY_EXPORT_RESUME: "next-day" is the only value; anything else is no decision. */
export function exportResume(raw: string | undefined): "next-day" | undefined {
  return raw?.trim() === "next-day" ? "next-day" : undefined;
}

/** The line a dry run prints, so the workflow log says plainly that production was not touched. */
export const DRY_RUN_NOTICE = "notice: dry run: production's pending store and live copy were not written";

/** ExportFs as the aggregator declares it (runExport's `fs` option). */
export interface ExportFsLike {
  read(path: string): Promise<string | null>;
  write(path: string, text: string): Promise<void>;
  list(path: string): Promise<string[]>;
  remove(path: string): Promise<void>;
}

/** A pending store as runExport takes it; the accumulator is passed through untouched. */
export interface PendingStoreLike<A> {
  load(game: string): Promise<A | null>;
  save(game: string, acc: A): Promise<void>;
  remove(game: string): Promise<void>;
}

/**
 * The pending store of a dry run: saves and removals go to `folder` through `fs` (a removal
 * leaves `null`, so a later dry run does not read production's entry back); a game the folder
 * does not hold is read from the storage. It never writes the storage.
 */
export function dryRunPending<A>(storage: Pick<Storage, "getTelemetryPending">, fs: ExportFsLike, folder: string): PendingStoreLike<A> {
  const path = (game: string) => `${folder}/${encodeURIComponent(game)}.json`;
  return {
    async load(game) {
      const text = await fs.read(path(game));
      if (text !== null) return JSON.parse(text) as A | null;
      return (await storage.getTelemetryPending(game)) as A | null;
    },
    save: (game, acc) => fs.write(path(game), JSON.stringify(acc)),
    remove: (game) => fs.write(path(game), "null"),
  };
}

/** An ExportFs on the disk (the aggregator's own is private to it). */
export function diskFs(): ExportFsLike {
  return {
    async read(p) {
      try {
        return await readFile(p, "utf8");
      } catch (e) {
        if ((e as NodeJS.ErrnoException).code === "ENOENT") return null;
        throw e;
      }
    },
    async write(p, text) {
      await mkdir(dirname(p), { recursive: true });
      const tmp = `${p}.tmp`;
      await writeFile(tmp, text, "utf8");
      await rename(tmp, p);
    },
    async list(p) {
      try {
        return await readdir(p);
      } catch (e) {
        if ((e as NodeJS.ErrnoException).code === "ENOENT") return [];
        throw e;
      }
    },
    async remove(p) {
      await rm(p, { force: true });
    },
  };
}

/**
 * Reads through to `base`, keeps every write and removal in memory: a dry run on the repository's
 * own telemetry/ folder starts from its committed files and leaves them as they are.
 */
export function overlayFs(base: ExportFsLike): ExportFsLike & { written: Map<string, string | null> } {
  const written = new Map<string, string | null>();
  const parent = (p: string) => p.slice(0, p.lastIndexOf("/"));
  const name = (p: string) => p.slice(p.lastIndexOf("/") + 1);
  return {
    written,
    async read(p) {
      return written.has(p) ? written.get(p)! : base.read(p);
    },
    async write(p, text) {
      written.set(p, text);
    },
    async list(p) {
      const names = new Set(await base.list(p));
      for (const [k, v] of written) {
        if (parent(k) !== p) continue;
        if (v === null) names.delete(name(k));
        else names.add(name(k));
      }
      return [...names].sort();
    },
    async remove(p) {
      written.set(p, null);
    },
  };
}

/** The script's settle window: three minutes (telemetryKey in storage/types.ts has the argument). */
export const EXPORT_SETTLE_MS = 180_000;
/** The least a run against AWS may use: one truncated minute plus the API function's 30 s timeout. */
export const MIN_AWS_SETTLE_MS = 90_000;

/**
 * The settle window of a run from TELEMETRY_SETTLE_MS. Local runs take any value (0 in tests, so
 * a batch just written is read); a run against AWS never goes below MIN_AWS_SETTLE_MS, or it
 * could pass the key of a minute that is still being written and miss its later batches.
 */
export function exportSettleMs(storage: "aws" | "local", raw: string | undefined): { ms: number; raised: boolean } {
  const n = raw?.trim() ? Number(raw) : NaN;
  const asked = Number.isFinite(n) && n >= 0 ? n : EXPORT_SETTLE_MS;
  if (storage === "aws" && asked < MIN_AWS_SETTLE_MS) return { ms: MIN_AWS_SETTLE_MS, raised: true };
  return { ms: asked, raised: false };
}
