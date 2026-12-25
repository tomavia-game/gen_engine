import type { GameAcc } from "@gen/telemetry";
import { PRIVATE_DOC_NAME, type PlayData, type Storage } from "./storage/types";
import { safeErrorText, type PendingStoreLike } from "./telemetryExport";

export const LEGACY_GUARD_PENDING_ID = "sessionguard0";

export type PrivateOp =
  | { op: "pending.delete"; game: string }
  | { op: "guard.put"; value: unknown }
  | { op: "live.put"; data: PlayData }
  | { op: "doc.put"; name: string; value: unknown }
  | { op: "doc.delete"; name: string };

export interface PrivateOutbox {
  v: 1;
  madeAt: number;
  cursor: { day: string; key: string } | null;
  exports?: number;
  ops: PrivateOp[];
}

type PrivateStorage = Pick<
  Storage,
  "getTelemetryPending" | "deleteTelemetryPending" | "getTelemetryGuard" | "putTelemetryGuard" | "putPlayData" | "putPrivateDoc" | "deletePrivateDoc"
>;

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
  const removed = new Set<string>();
  const pending: PendingStoreLike<GameAcc> = {
    async load(game) {
      return removed.has(game) ? null : pendingValue(game, await storage.getTelemetryPending(game)) as GameAcc | null;
    },
    async remove(game) {
      ops.push({ op: "pending.delete", game });
      removed.add(game);
    },
  };
  const guard = {
    load: () => loadGuardState(storage),
    async save(state: unknown) {
      ops.push({ op: "guard.put", value: state });
      if (!removed.has(LEGACY_GUARD_PENDING_ID) && isGuardState(await storage.getTelemetryPending(LEGACY_GUARD_PENDING_ID))) {
        await pending.remove(LEGACY_GUARD_PENDING_ID);
      }
    },
  };
  const live = (data: PlayData) => void ops.push({ op: "live.put", data });
  const putDoc = (name: string, value: unknown) => void ops.push({ op: "doc.put", name, value });
  const deleteDoc = (name: string) => void ops.push({ op: "doc.delete", name });
  return { ops, pending, guard, live, putDoc, deleteDoc };
}

export async function applyOutbox(storage: PrivateStorage, outbox: PrivateOutbox, log: (line: string) => void): Promise<{ applied: number; liveFailed: boolean }> {
  let applied = 0;
  let liveFailed = false;
  const counts = { removed: 0, guard: 0, live: 0, docs: 0 };
  for (const op of outbox.ops) {
    switch (op.op) {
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
      case "doc.put": case "doc.delete":
        try {
          if (op.op === "doc.put") await storage.putPrivateDoc(op.name, op.value);
          else await storage.deletePrivateDoc(op.name);
          counts.docs++;
        } catch (err) {
          log(`warning: a private play-data document could not be stored: ${safeErrorText(err)}`);
          liveFailed = true;
          continue;
        }
        break;
    }
    applied++;
  }
  log(
    `notice: applied ${applied} of ${outbox.ops.length} private writes: ${counts.removed} held-back entries removed, ` +
      `${counts.guard ? "the session guard" : "no session guard"}, ${counts.live ? "the live copy" : "no live copy"}, ${counts.docs} play-data documents`,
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
      (op?.op === "pending.delete" && typeof op.game === "string" && /^[a-z0-9]{8,32}$/.test(op.game)) ||
      op?.op === "guard.put" ||
      ((op?.op === "doc.put" || op?.op === "doc.delete") && typeof op.name === "string" && PRIVATE_DOC_NAME.test(op.name)) ||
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
