import { TELEMETRY_LIMITS, parseTelemetryBatch, type TelemetryBatch } from "@gen/spec";

export type QueueStorage = Pick<Storage, "getItem" | "setItem" | "removeItem" | "key" | "length">;

export interface StoredQueue {
  at: number;
  endpoint: string;
  batches: TelemetryBatch[];
  claim?: number;
}

export interface Orphan extends StoredQueue {
  session: string;
}

export const QUEUE_PREFIX = "gx.tel.q.";
export const CLAIM_MS = 60_000;

function parseQueue(raw: string | null): StoredQueue | null {
  try {
    const q = JSON.parse(raw ?? "null") as Partial<StoredQueue> | null;
    if (!q || typeof q.at !== "number" || typeof q.endpoint !== "string" || !q.endpoint || !Array.isArray(q.batches)) return null;
    const batches = q.batches.map(parseTelemetryBatch).filter((b): b is TelemetryBatch => b !== null);
    if (!batches.length) return null;
    return { at: q.at, endpoint: q.endpoint, batches, ...(typeof q.claim === "number" ? { claim: q.claim } : {}) };
  } catch {
    return null;
  }
}

export class QueueStore {
  private failed = false;

  constructor(private readonly storage: () => QueueStorage | null | undefined, private readonly onFailed: () => void) {}

  private use<T>(fn: (s: QueueStorage) => T, otherwise: T): T {
    try {
      const s = this.storage();
      return s ? fn(s) : otherwise;
    } catch {
      if (!this.failed) {
        this.failed = true;
        this.onFailed();
      }
      return otherwise;
    }
  }

  write(session: string, queue: StoredQueue): void {
    this.use((s) => s.setItem(QUEUE_PREFIX + session, JSON.stringify(queue)), undefined);
  }

  remove(session: string): void {
    this.use((s) => s.removeItem(QUEUE_PREFIX + session), undefined);
  }

  claimOrphans(own: string, now: number): Orphan[] {
    return this.others(own).flatMap((session) => {
      const queue = parseQueue(this.use((s) => s.getItem(QUEUE_PREFIX + session), null));
      if (!queue || now - queue.at > TELEMETRY_LIMITS.orphanHours * 3_600_000) {
        this.remove(session);
        return [];
      }
      if (queue.claim !== undefined && now - queue.claim < CLAIM_MS) return [];
      this.write(session, { ...queue, claim: now });
      return [{ ...queue, session }];
    });
  }

  private others(own: string): string[] {
    return this.use((s) => {
      const keys = Array.from({ length: s.length }, (_, i) => s.key(i));
      return keys.flatMap((k) => (k?.startsWith(QUEUE_PREFIX) && k !== QUEUE_PREFIX + own ? [k.slice(QUEUE_PREFIX.length)] : []));
    }, []);
  }
}
