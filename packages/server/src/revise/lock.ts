import type { Storage } from "../storage/types";

export const REVISION_LOCK_BUCKET_MS = 20 * 60_000;
const LOCK_TTL_SECONDS = 2 * 3600;

export const revisionLockName = (gameId: string, bucket: number) => `revlock#${gameId}#${bucket}`;

export async function takeRevisionLock(storage: Storage, gameId: string, now = Date.now()): Promise<number | null> {
  const bucket = Math.floor(now / REVISION_LOCK_BUCKET_MS);
  const n = await storage.addToCounter(revisionLockName(gameId, bucket), 1, LOCK_TTL_SECONDS);
  if (n !== 1 || (await storage.getCounter(revisionLockName(gameId, bucket - 1))) > 0) {
    await storage.addToCounter(revisionLockName(gameId, bucket), -1, LOCK_TTL_SECONDS);
    return null;
  }
  return bucket;
}

export async function releaseRevisionLock(storage: Storage, gameId: string, bucket: number): Promise<void> {
  await storage.addToCounter(revisionLockName(gameId, bucket), -1, LOCK_TTL_SECONDS);
}
