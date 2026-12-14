/**
 * What the telemetry export (scripts/telemetry-export.ts) needs from the server's storage,
 * beyond the raw batches: what a published game version allows (its closed set of ids, design
 * review ruling 7), where its content epochs begin (ruling 11), and where the live copy of the
 * aggregates goes (ruling 22).
 *
 * The pure pieces (`epochStarts`, `bundleAreas`) are typed and tested here. The two adapters
 * that feed runExport are typed against a locally declared ClosedSet shape and take the
 * builder as a parameter, because the aggregator's own types land with another worker's
 * change. TODO(WA): swap `ClosedSetLike` for `ClosedSet` from @gen/telemetry and pass
 * `closedSetFromSpec` directly.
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
  const world = buildWorld(spec, spec.meta.seed);
  const ids = new Set(Object.keys(world.areas));
  if (isOpenWorld(spec)) for (const r of spec.regions) ids.add(r.id);
  return [...ids].sort();
}

/** The spec of a published version, or null when its bundle is missing or does not parse. */
export async function publishedSpec(storage: Pick<Storage, "getFile">, game: string, version: number): Promise<GameSpec | null> {
  if (!Number.isInteger(version) || version < 1) return null;
  try {
    const bytes = await storage.getFile(versionKeys(game, version).bundle);
    if (!bytes) return null;
    const bundle = JSON.parse(new TextDecoder().decode(bytes)) as Partial<GameBundle>;
    return parseSpec(bundle.spec);
  } catch {
    return null;
  }
}

/** TODO(WA): replace with `ClosedSet` from @gen/telemetry. Opaque here: the export only passes it through. */
export type ClosedSetLike = object;

/**
 * runExport's `closed` option: what a game version's own bundle allows, or null (its batches
 * are skipped) when the bundle is missing, does not parse or its world cannot be built.
 */
export function closedFromStorage<C extends ClosedSetLike>(
  storage: Pick<Storage, "getFile">,
  fromSpec: (spec: GameSpec, areaIds: readonly string[]) => C,
): (game: string, version: number) => Promise<C | null> {
  return async (game, version) => {
    const spec = await publishedSpec(storage, game, version);
    if (!spec) return null;
    try {
      return fromSpec(spec, bundleAreas(spec));
    } catch {
      return null;
    }
  };
}

/** runExport's `epochs` option: the versions of a game that begin a content epoch; [1] for an unknown game. */
export function epochsFromStorage(storage: Pick<Storage, "getGame">): (game: string) => Promise<number[]> {
  return async (game) => {
    const rec = await storage.getGame(game).catch(() => null);
    if (!rec) return [1];
    return epochStarts(rec.history, (rec as StoredGame & { contentVersion?: unknown }).contentVersion);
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
