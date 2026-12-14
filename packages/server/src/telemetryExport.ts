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
