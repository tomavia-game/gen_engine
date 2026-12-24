import type { Storage, StoredGame } from "./storage/types";

export const UPDATE_ATTEMPTS = 8;

export async function updateGame(deps: { storage: Storage }, gameId: string, mutate: (game: StoredGame) => StoredGame | null): Promise<StoredGame | null> {
  for (let attempt = 0; attempt < UPDATE_ATTEMPTS; attempt++) {
    const cur = await deps.storage.getGame(gameId);
    if (!cur) return null;
    const next = mutate(structuredClone(cur));
    if (!next) return cur;
    if (await deps.storage.putGameIf(next, cur)) return next;
  }
  throw new Error(`game ${gameId}: the record kept changing; the update was not written`);
}
