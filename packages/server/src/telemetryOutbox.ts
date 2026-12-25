import type { GameAcc } from "@gen/telemetry";
import type { PlayData, Storage } from "./storage/types";
import { safeErrorText, type PendingStoreLike } from "./telemetryExport";

export const LEGACY_GUARD_PENDING_ID = "sessionguard0";

export type PrivateOp =
  | { op: "pending.put"; game: string; value: unknown }
  | { op: "pending.delete"; game: string }
  | { op: "guard.put"; value: unknown }
  | { op: "live.put"; data: PlayData };

export interface PrivateOutbox {
  v: 1;
  madeAt: number;
  cursor: { day: string; key: string } | null;
  exports?: number;
  ops: PrivateOp[];
}

type PrivateStorage = Pick<Storage, "getTelemetryPending" | "putTelemetryPending" | "deleteTelemetryPending" | "getTelemetryGuard" | "putTelemetryGuard" | "putPlayData">;

export function isGuardState(value: unknown): boolean {
  if (!value || typeof value !== "object") return false;
  const x = value as Record<string, unknown>;
  return x.v === 1 && !!x.s && typeof x.s === "object" && !("game" in x) && !("versions" in x);
}

export function pendingValue(game: string, value: unknown): unknown {
  return game === LEGACY_GUARD_PENDING_ID && isGuardState(value) ? null : value;
}

export async function loadGuardState(storage: Pick<Storage, "getTelemetryGuard" | "getTelemetryPending">): Promise<unknown | null> {
  const own = await storage.getTelemetryGuard();
  if (own !== null) return own;
  const legacy = await storage.getTelemetryPending(LEGACY_GUARD_PENDING_ID);
  return isGuardState(legacy) ? legacy : null;
}

export function recordingPrivate(storage: PrivateStorage) {
  const ops: PrivateOp[] = [];
  const latest = new Map<string, PrivateOp>();
  const pending: PendingStoreLike<GameAcc> = {
    async load(game) {
      const op = latest.get(game);
      if (op) return op.op === "pending.put" ? (op.value as GameAcc) : null;
      return pendingValue(game, await storage.getTelemetryPending(game)) as GameAcc | null;
    },
    async save(game, acc) {
      const op: PrivateOp = { op: "pending.put", game, value: acc };
      ops.push(op);
      latest.set(game, op);
    },
    async remove(game) {
      const op: PrivateOp = { op: "pending.delete", game };
      ops.push(op);
      latest.set(game, op);
    },
  };
  const guard = {
    load: () => loadGuardState(storage),
    async save(state: unknown) {
      ops.push({ op: "guard.put", value: state });
      if (!latest.has(LEGACY_GUARD_PENDING_ID) && isGuardState(await storage.getTelemetryPending(LEGACY_GUARD_PENDING_ID))) {
        const op: PrivateOp = { op: "pending.delete", game: LEGACY_GUARD_PENDING_ID };
        ops.push(op);
        latest.set(LEGACY_GUARD_PENDING_ID, op);
      }
    },
  };
  const live = (data: PlayData) => void ops.push({ op: "live.put", data });
  return { ops, pending, guard, live };
}

export async function applyOutbox(storage: PrivateStorage, outbox: PrivateOutbox, log: (line: string) => void): Promise<{ applied: number; liveFailed: boolean }> {
  let applied = 0;
  let liveFailed = false;
  const counts = { put: 0, removed: 0, guard: 0, live: 0 };
  for (const op of outbox.ops) {
    switch (op.op) {
      case "pending.put":
        await storage.putTelemetryPending(op.game, op.value);
        counts.put++;
        break;
      case "pending.delete":
        await storage.deleteTelemetryPending(op.game);
        counts.removed++;
        break;
      case "guard.put":
        await storage.putTelemetryGuard(op.value);
        counts.guard++;
        break;
      case "live.put":
        try {
          await storage.putPlayData(op.data);
          counts.live++;
          log("notice: stored the live play data the running servers read");
        } catch (err) {
          log(`warning: the live play data could not be stored: ${safeErrorText(err)}`);
          liveFailed = true;
          continue;
        }
        break;
    }
    applied++;
  }
  log(
    `notice: applied ${applied} of ${outbox.ops.length} private writes: ${counts.put} pending games saved, ${counts.removed} removed, ` +
      `${counts.guard ? "the session guard" : "no session guard"}, ${counts.live ? "the live copy" : "no live copy"}`,
  );
  return { applied, liveFailed };
}

export function outboxText(outbox: PrivateOutbox): string {
  return JSON.stringify(outbox);
}

export function parseOutbox(text: string): PrivateOutbox {
  let x: Partial<PrivateOutbox>;
  try {
    x = JSON.parse(text) as Partial<PrivateOutbox>;
  } catch {
    throw new Error("the outbox is not JSON");
  }
  if (!x || x.v !== 1 || typeof x.madeAt !== "number" || !Array.isArray(x.ops)) throw new Error("the outbox is not an export outbox");
  if (x.cursor !== null && (typeof x.cursor?.day !== "string" || typeof x.cursor?.key !== "string")) throw new Error("the outbox's cursor is unreadable");
  if (x.exports !== undefined && !Number.isInteger(x.exports)) throw new Error("the outbox's export number is unreadable");
  for (const op of x.ops) {
    const ok =
      ((op?.op === "pending.put" || op?.op === "pending.delete") && typeof op.game === "string" && /^[a-z0-9]{8,32}$/.test(op.game)) ||
      op?.op === "guard.put" ||
      (op?.op === "live.put" && !!op.data && typeof op.data === "object");
    if (!ok) throw new Error(`the outbox holds an unknown write: ${JSON.stringify(op?.op ?? null)}`);
  }
  return x as PrivateOutbox;
}

export function stateCursor(text: string | null): { day: string; key: string } | null {
  if (text === null) return null;
  const s = JSON.parse(text) as { cursor?: { day?: unknown; key?: unknown } | null };
  return s.cursor && typeof s.cursor.day === "string" && typeof s.cursor.key === "string" ? { day: s.cursor.day, key: s.cursor.key } : null;
}

export function stateExports(text: string | null): number | null {
  if (text === null) return null;
  const n = (JSON.parse(text) as { exports?: unknown }).exports;
  return typeof n === "number" ? n : null;
}

export function sameCursor(a: PrivateOutbox["cursor"], b: PrivateOutbox["cursor"]): boolean {
  return a === null || b === null ? a === b : a.day === b.day && a.key === b.key;
}
