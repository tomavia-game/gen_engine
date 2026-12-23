import {
  TELEMETRY_LIMITS, TELEMETRY_NEWER_BATCH_FIELDS, TELEMETRY_NEWER_EVENTS, TELEMETRY_REFUSALS, type TelemetryBatch, type TelemetryEvent,
  type TelemetryRefusal,
} from "@gen/spec";
import type { TelemetryStatus } from "../contracts";
import { QueueStore, type QueueStorage } from "./queueStore";

type FetchLike = (url: string, init: RequestInit) => Promise<{ status: number; ok: boolean; json?(): Promise<unknown> }>;

export interface TransportEnv {
  fetch?: FetchLike | null;
  navigator?: { sendBeacon?(url: string, data?: BodyInit | null): boolean; onLine?: boolean } | null;
  storage?: () => QueueStorage | null | undefined;
  window?: EventTarget | null;
  now?: () => number;
  setTimeout?: (fn: () => void, ms: number) => unknown;
  clearTimeout?: (id: unknown) => void;
}

export interface TransportOptions {
  session: string;
  onLost?: (n: number) => void;
  onStorageFailed?: () => void;
}

export interface Transport {
  send(endpoint: string, batch: TelemetryBatch, hiding: boolean): void;
  hide(): void;
  show(): void;
  clear(): void;
  close(): void;
  status(): TelemetryStatus;
  subscribe(fn: (s: TelemetryStatus) => void): () => void;
  readonly stopped: boolean;
}

export const RETRY_SECONDS = [2, 5, 15, 30, 60] as const;
export const ANSWER_TIMEOUT_MS = 20_000;

type Answer = "stored" | "invalid" | "gone" | "later" | { refused: TelemetryRefusal | "" };

interface Entry {
  batch: TelemetryBatch;
  bytes: number;
  beaconed: boolean;
}

interface Lane {
  session: string;
  endpoint: string;
  since: number | null;
  entries: Entry[];
}

const NEWER_FIELDS = new Set<string>(TELEMETRY_NEWER_BATCH_FIELDS);
const NEWER_EVENTS = new Set<string>(TELEMETRY_NEWER_EVENTS);

function olderEvent(e: TelemetryEvent): TelemetryEvent {
  switch (e.e) {
    case "stage_done": {
      if (e.read === undefined) return e;
      const { read: _read, ...rest } = e;
      return rest;
    }
    case "quit": {
      if (e.x === undefined && e.y === undefined && e.how === undefined) return e;
      const { x: _x, y: _y, how: _how, ...rest } = e;
      return rest;
    }
    case "stuck": {
      if (e.mv === undefined && e.p === undefined && e.ga === undefined && e.how !== "pushing") return e;
      const { mv: _mv, p: _p, ga, gx, gy, ...rest } = e;
      const guide = ga === undefined && gx !== undefined && gy !== undefined ? { gx, gy } : {};
      return { ...rest, ...guide, how: e.how === "pushing" ? "idle" : e.how };
    }
    default:
      return e;
  }
}

export function withoutNewerFields(batch: TelemetryBatch): TelemetryBatch | null {
  const ev = batch.ev.filter((e) => !NEWER_EVENTS.has(e.e)).map(olderEvent);
  const fields = Object.entries(batch).filter(([k]) => !NEWER_FIELDS.has(k));
  const same = fields.length === Object.keys(batch).length && ev.length === batch.ev.length && ev.every((e, i) => e === batch.ev[i]);
  return same ? null : ({ ...Object.fromEntries(fields), ev } as TelemetryBatch);
}

function browserEnv(): TransportEnv {
  const g = globalThis as { fetch?: FetchLike; navigator?: TransportEnv["navigator"]; window?: EventTarget; localStorage?: QueueStorage };
  return {
    fetch: typeof g.fetch === "function" ? g.fetch.bind(globalThis) : null, navigator: g.navigator ?? null, window: g.window ?? null,
    storage: () => g.localStorage,
  };
}

function refusalOf(body: unknown): Answer {
  const b = body as { stored?: unknown; why?: unknown } | null;
  if (!b || typeof b !== "object" || b.stored !== false) return "stored";
  if (b.why === "duplicate") return "stored";
  return { refused: TELEMETRY_REFUSALS.find((w) => w === b.why) ?? "" };
}

async function readAnswer(r: Awaited<ReturnType<FetchLike>>): Promise<Answer> {
  if (r.status === 400 || r.status === 413) return "invalid";
  if (r.status === 404 || r.status === 410) return "gone";
  if (!r.ok) return "later";
  if (r.status === 204 || !r.json) return "stored";
  return refusalOf(await r.json().catch(() => null));
}

export function createTransport(options: TransportOptions, env: TransportEnv = browserEnv()): Transport {
  const now = env.now ?? (() => Date.now());
  const startTimer = env.setTimeout ?? ((fn: () => void, ms: number) => setTimeout(fn, ms));
  const stopTimer = env.clearTimeout ?? ((id: unknown) => clearTimeout(id as ReturnType<typeof setTimeout>));
  const store = new QueueStore(env.storage ?? (() => null), () => options.onStorageFailed?.());
  const own: Lane = { session: options.session, endpoint: "", since: null, entries: [] };
  const lanes: Lane[] = [own];
  const watchers = new Set<(s: TelemetryStatus) => void>();

  let ended: { state: "refused" | "stopped"; why?: string } | null = null;
  let older = false;
  let hidden = false;
  let closed = false;
  let waiting = false;
  let failures = 0;
  let sent = 0;
  let lost = 0;
  let timer: unknown = null;
  let flying: Entry | null = null;

  const status = (): TelemetryStatus => ({
    state: ended?.state ?? (waiting && own.entries.length > 0 ? "waiting" : "sending"),
    sent, queued: own.entries.length, lost, ...(ended?.why ? { why: ended.why } : {}),
  });
  const tell = () => {
    const s = status();
    for (const fn of watchers) {
      try {
        fn(s);
      } catch {
        watchers.delete(fn);
      }
    }
  };
  const lose = (lane: Lane) => {
    if (lane !== own) return;
    lost++;
    options.onLost?.(1);
  };

  const save = (lane: Lane) => {
    if (!lane.entries.length) {
      if (lane.since !== null) store.remove(lane.session);
      lane.since = null;
      return;
    }
    lane.since ??= now();
    store.write(lane.session, { at: lane.since, endpoint: lane.endpoint, batches: lane.entries.map((e) => e.batch), ...(lane === own ? {} : { claim: now() }) });
  };
  const empty = (lane: Lane) => {
    lane.entries = [];
    save(lane);
  };
  const stopRetry = () => {
    if (timer !== null) stopTimer(timer);
    timer = null;
  };

  const ask = (endpoint: string, batch: TelemetryBatch): Promise<Answer> =>
    new Promise((resolve) => {
      const abort = typeof AbortController === "function" ? new AbortController() : null;
      const limit = startTimer(() => {
        resolve("later");
        abort?.abort();
      }, ANSWER_TIMEOUT_MS);
      const answer = (a: Answer) => {
        stopTimer(limit);
        resolve(a);
      };
      try {
        if (!env.fetch) return answer("later");
        env.fetch(endpoint, {
          method: "POST", body: JSON.stringify(batch), keepalive: true, headers: { "content-type": "application/json" }, credentials: "omit",
          ...(abort ? { signal: abort.signal } : {}),
        }).then(readAnswer).then(answer, () => answer("later"));
      } catch {
        answer("later");
      }
    });

  const deliver = async (endpoint: string, batch: TelemetryBatch): Promise<Answer> => {
    const olderForm = withoutNewerFields(batch);
    if (older && olderForm) return ask(endpoint, olderForm);
    const first = await ask(endpoint, batch);
    if (first !== "invalid" || !olderForm) return first;
    const again = await ask(endpoint, olderForm);
    if (again === "stored") older = true;
    return again;
  };

  const settle = (lane: Lane, entry: Entry, answer: Exclude<Answer, "later">) => {
    const i = lane.entries.indexOf(entry);
    if (i < 0) return;
    if (answer === "stored" || answer === "invalid") {
      lane.entries.splice(i, 1);
      if (answer === "invalid") lose(lane);
      else if (lane === own) sent++;
      if (lane.since !== null) save(lane);
    } else {
      if (lane === own) ended = answer === "gone" ? { state: "stopped", why: "unknown_game" } : { state: "refused", why: answer.refused || undefined };
      empty(lane);
    }
  };

  const retryLater = () => {
    const seconds = RETRY_SECONDS[Math.min(failures, RETRY_SECONDS.length - 1)]!;
    failures++;
    waiting = true;
    if (hidden || closed) return;
    timer = startTimer(() => {
      timer = null;
      pump();
    }, seconds * 1000);
  };

  const pump = () => {
    if (closed || hidden || flying || timer !== null) return;
    const lane = lanes.find((l) => l.entries.length > 0);
    if (!lane) return;
    if (env.navigator?.onLine === false) {
      waiting = true;
      return tell();
    }
    const entry = lane.entries[0]!;
    flying = entry;
    void deliver(lane.endpoint, entry.batch).then((answer) => {
      flying = null;
      if (answer === "later") retryLater();
      else {
        failures = 0;
        waiting = false;
        settle(lane, entry, answer);
      }
      tell();
      pump();
    });
  };

  const trim = () => {
    let bytes = own.entries.reduce((n, e) => n + e.bytes, 0);
    while (own.entries.length > TELEMETRY_LIMITS.queueBatches || bytes > TELEMETRY_LIMITS.queueBytes) {
      const i = own.entries.findIndex((e) => e.batch.seq !== 0 && e !== flying);
      if (i < 0) return;
      bytes -= own.entries[i]!.bytes;
      own.entries.splice(i, 1);
      lose(own);
    }
  };

  const beacon = (entry: Entry) => {
    entry.beaconed = true;
    const batch = (older && withoutNewerFields(entry.batch)) || entry.batch;
    try {
      if (env.navigator?.sendBeacon?.(own.endpoint, new Blob([JSON.stringify(batch)], { type: "application/json" }))) return;
    } catch {
    }
    void deliver(own.endpoint, entry.batch).then((answer) => {
      if (answer === "later") return;
      settle(own, entry, answer);
      tell();
    });
  };

  const hide = () => {
    if (closed) return;
    hidden = true;
    stopRetry();
    for (const e of [...own.entries]) if (!e.beaconed) beacon(e);
    save(own);
  };

  const online = () => {
    stopRetry();
    failures = 0;
    pump();
  };
  env.window?.addEventListener("online", online);

  for (const left of store.claimOrphans(own.session, now())) {
    lanes.push({ session: left.session, endpoint: left.endpoint, since: left.at, entries: left.batches.map((batch) => ({ batch, bytes: 0, beaconed: false })) });
  }
  pump();

  return {
    get stopped() {
      return ended !== null || closed;
    },
    status,
    subscribe(fn) {
      watchers.add(fn);
      fn(status());
      return () => watchers.delete(fn);
    },
    send(endpoint, batch, hiding) {
      if (ended || closed) return;
      own.endpoint = endpoint;
      const bytes = JSON.stringify(batch).length;
      if (bytes > TELEMETRY_LIMITS.batchBytes) lose(own);
      else own.entries.push({ batch, bytes, beaconed: false });
      trim();
      if (hiding) hide();
      else pump();
      tell();
    },
    hide,
    show() {
      if (closed) return;
      hidden = false;
      for (const e of own.entries) e.beaconed = false;
      pump();
    },
    clear() {
      ended = { state: "stopped", why: "switched_off" };
      stopRetry();
      for (const lane of lanes) empty(lane);
      store.remove(own.session);
      tell();
    },
    close() {
      hide();
      closed = true;
      env.window?.removeEventListener("online", online);
      watchers.clear();
    },
  };
}
