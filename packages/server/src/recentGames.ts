import type { GameBundle, GameFingerprint, GameSpec } from "@gen/spec";
import { versionKeys } from "./keys";
import type { Storage } from "./storage/types";

export const RECENT_GAMES = 12;

export const RECENT_GAMES_TTL_MS = 60_000;

type Entry = { value: Promise<GameFingerprint[]>; until: number };
const cache = new WeakMap<object, Entry>();

export type FingerprintOf = (spec: GameSpec) => GameFingerprint;

export function readRecentGames(storage: Storage, of: FingerprintOf | undefined, opts: { now?: () => number; log?: (line: string) => void } = {}): Promise<GameFingerprint[]> {
  if (!of) return Promise.resolve([]);
  const now = (opts.now ?? Date.now)();
  const hit = cache.get(storage);
  if (hit && hit.until > now) return hit.value;
  const value = load(storage, of, opts.log ?? console.error);
  cache.set(storage, { value, until: now + RECENT_GAMES_TTL_MS });
  return value;
}

async function load(storage: Storage, of: FingerprintOf, log: (line: string) => void): Promise<GameFingerprint[]> {
  try {
    const games = await storage.listPublishedGames(RECENT_GAMES, undefined, { variants: false });
    const read = await Promise.all(games.map(async (g) => {
      try {
        const bytes = (await storage.getFile(versionKeys(g.id, g.version).bundle)) ?? (await storage.getFile(g.draftKey));
        return bytes ? [of((JSON.parse(new TextDecoder().decode(bytes)) as GameBundle).spec)] : [];
      } catch {
        return [];
      }
    }));
    return read.flat();
  } catch (err) {
    log(`[gen/server] the games published last could not be read: ${(err as { name?: string })?.name ?? "Error"}`);
    return [];
  }
}
