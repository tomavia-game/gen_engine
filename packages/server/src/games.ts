/**
 * Changing a stored game record: read it, change the copy, write it back only if nobody
 * wrote it in between, and try again when somebody did. Every change of a game record that
 * is not a publish goes through here (a revision's count and history, the mark of a running
 * revision); publishes use the same conditional write in publish.ts.
 */
import type { Storage, StoredGame } from "./storage/types";

export const UPDATE_ATTEMPTS = 8;

/**
 * `mutate` gets a copy of the stored record and returns the record to store, or null to
 * leave it alone. It may run several times, each time on the newest record, so it must
 * derive what it writes from its argument (never from a copy read earlier). Returns the
 * record as stored, the untouched record when `mutate` returned null, or null when the
 * game does not exist.
 */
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
