/**
 * The revision lock of a game (docs/feedback/streams/e-revise.md, "The limit under concurrency").
 *
 * No storage interface of its own: an atomic counter keyed by game and a 20-minute time
 * bucket. Taking it adds 1 to the current bucket; the taker holds it when the result is 1
 * and the previous bucket is empty, otherwise it takes its 1 back. The worker gives it back
 * when the job ends. A worker that dies leaves a lock that stops mattering after at most two
 * buckets, because the key is time-based (nothing waits for DynamoDB's lazy TTL deletion).
 * A job runs at most 15 minutes, so a held lock always sits in the current or previous
 * bucket. The hard limit is the publish-time re-check in jobs/revise.ts; this only keeps two
 * paid runs from starting at once.
 */
import type { Storage } from "../storage/types";

export const REVISION_LOCK_BUCKET_MS = 20 * 60_000;
/** Long enough to outlive two buckets; expiry is never relied on. */
const LOCK_TTL_SECONDS = 2 * 3600;

export const revisionLockName = (gameId: string, bucket: number) => `revlock#${gameId}#${bucket}`;

/** Takes the game's revision lock. Returns the token (the bucket) to give back, or null when it is held. */
export async function takeRevisionLock(storage: Storage, gameId: string, now = Date.now()): Promise<number | null> {
  const bucket = Math.floor(now / REVISION_LOCK_BUCKET_MS);
  const n = await storage.addToCounter(revisionLockName(gameId, bucket), 1, LOCK_TTL_SECONDS);
  if (n !== 1 || (await storage.getCounter(revisionLockName(gameId, bucket - 1))) > 0) {
    await storage.addToCounter(revisionLockName(gameId, bucket), -1, LOCK_TTL_SECONDS);
    return null;
  }
  return bucket;
}

/** Gives the lock back. Call once per token taken. */
export async function releaseRevisionLock(storage: Storage, gameId: string, bucket: number): Promise<void> {
  await storage.addToCounter(revisionLockName(gameId, bucket), -1, LOCK_TTL_SECONDS);
}
