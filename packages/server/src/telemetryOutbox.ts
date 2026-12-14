/**
 * The telemetry export's private writes, held back until the committed files are pushed (code
 * review 5, finding 4).
 *
 * One export run changes two things that must move together: the committed files under
 * `telemetry/` (with the cursor in `state.json`) and production's private state (the pending
 * store of games under the floor, the per-session guard, the live copy the running servers
 * read). The workflow pushes the files in a later step. If the private state were written first
 * and the push then failed, the private state would be ahead of the committed cursor: a game
 * promoted in that run would have lost its pending entry, and the next run would fold the same
 * batches into pending games a second time.
 *
 * So a writing run records its private writes, in the order the export made them, as an
 * "outbox" file outside the repository (TELEMETRY_PRIVATE_OUTBOX), and the workflow applies it
 * (scripts/telemetry-export-commit.ts) only once the push succeeded or there was nothing to
 * commit. Every write is a whole-value put or a delete, so applying an outbox twice gives the
 * same state as applying it once.
 *
 * The opposite failure (the push succeeded, applying the outbox failed) leaves the files and the
 * cursor ahead of the private state. That costs less and is visible: games still under the floor
 * lose that run's batches (their pending entries stay at the old cursor and the next run starts
 * from the new one), sessions read in that run are not in the guard (a later batch of one of
 * them could add one more first reach or finish per stage), and the live copy stays one run
 * stale until the next export. Nothing is folded twice and no committed history is lost, which
 * is why the files go first.
 */
import type { GameAcc } from "@gen/telemetry";
import type { PlayData, Storage } from "./storage/types";
import { safeErrorText, type PendingStoreLike } from "./telemetryExport";

/**
 * Where the guard state lived before it had its own storage key: the pending store, under an id
 * that matches the game id pattern. A leftover item there that holds a guard state (not a game's
 * accumulator) is read once as the starting state when the new key is empty, never as a game's,
 * and deleted by the next writing run.
 */
export const LEGACY_GUARD_PENDING_ID = "sessionguard0";

export type PrivateOp =
  | { op: "pending.put"; game: string; value: unknown }
  | { op: "pending.delete"; game: string }
  | { op: "guard.put"; value: unknown }
  | { op: "live.put"; data: PlayData };

export interface PrivateOutbox {
  v: 1;
  /** When the export made it, ms. */
  madeAt: number;
  /** The export's cursor: the commit script checks it against the committed state.json. */
  cursor: { day: string; key: string } | null;
  /**
   * The export's number, which state.json carries too. The cursor names only a day, so two runs
   * of one day share it; the number tells them apart. Absent in an outbox made before it existed.
   */
  exports?: number;
  ops: PrivateOp[];
}

type PrivateStorage = Pick<Storage, "getTelemetryPending" | "putTelemetryPending" | "deleteTelemetryPending" | "getTelemetryGuard" | "putTelemetryGuard" | "putPlayData">;

/** A guard state as SessionGuard writes it (`{ v: 1, s: {...} }`), as opposed to a game's accumulator. */
export function isGuardState(value: unknown): boolean {
  if (!value || typeof value !== "object") return false;
  const x = value as Record<string, unknown>;
  return x.v === 1 && !!x.s && typeof x.s === "object" && !("game" in x) && !("versions" in x);
}

/** A game's pending entry as the export should see it: a leftover guard state under the legacy id is no game's. */
export function pendingValue(game: string, value: unknown): unknown {
  return game === LEGACY_GUARD_PENDING_ID && isGuardState(value) ? null : value;
}

/** The guard state to start from: its own key, or a leftover under the legacy pending id. */
export async function loadGuardState(storage: Pick<Storage, "getTelemetryGuard" | "getTelemetryPending">): Promise<unknown | null> {
  const own = await storage.getTelemetryGuard();
  if (own !== null) return own;
  const legacy = await storage.getTelemetryPending(LEGACY_GUARD_PENDING_ID);
  return isGuardState(legacy) ? legacy : null;
}

/**
 * The private side of a writing run, recorded instead of written: a pending store and a guard
 * store for runExport (reads go to the storage, or to what this run already recorded), and the
 * live copy. `ops` is the outbox's list, in order.
 */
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
      // The leftover legacy item goes once the guard has its own key, unless this run wrote a
      // real game's entry under that id.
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

/**
 * Applies an outbox in order. A failing pending or guard write throws (the caller exits
 * non-zero; applying the same outbox again is safe). A failing live copy is reported as
 * `liveFailed` after everything else was written, as the export did before.
 */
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

/** The outbox as written to disk. */
export function outboxText(outbox: PrivateOutbox): string {
  return JSON.stringify(outbox);
}

/** An outbox read back, or an Error that says what is wrong with it (nothing is applied then). */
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

/** The cursor of a committed state.json (null when there is none). */
export function stateCursor(text: string | null): { day: string; key: string } | null {
  if (text === null) return null;
  const s = JSON.parse(text) as { cursor?: { day?: unknown; key?: unknown } | null };
  return s.cursor && typeof s.cursor.day === "string" && typeof s.cursor.key === "string" ? { day: s.cursor.day, key: s.cursor.key } : null;
}

/** The export number of a committed state.json (null when there is none or it has none). */
export function stateExports(text: string | null): number | null {
  if (text === null) return null;
  const n = (JSON.parse(text) as { exports?: unknown }).exports;
  return typeof n === "number" ? n : null;
}

export function sameCursor(a: PrivateOutbox["cursor"], b: PrivateOutbox["cursor"]): boolean {
  return a === null || b === null ? a === b : a.day === b.day && a.key === b.key;
}
