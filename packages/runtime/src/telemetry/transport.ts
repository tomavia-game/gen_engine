import { TELEMETRY_LIMITS, type TelemetryBatch } from "@gen/spec";

type FetchLike = (url: string, init: RequestInit) => Promise<{ status: number; ok: boolean }>;

export interface TransportEnv {
  fetch?: FetchLike | null;
  navigator?: { sendBeacon?(url: string, data?: BodyInit | null): boolean } | null;
}

export interface Transport {
  send(endpoint: string, batch: TelemetryBatch, hiding: boolean): void;
  readonly stopped: boolean;
}

export const MAX_FAILURES = 3;

export function withoutNewerFields(batch: TelemetryBatch): TelemetryBatch | null {
  let changed = false;
  const ev = batch.ev.map((e) => {
    if (e.e !== "stage_done" || e.read === undefined) return e;
    changed = true;
    const { read: _read, ...rest } = e;
    return rest;
  });
  return changed ? { ...batch, ev } : null;
}

function browserEnv(): TransportEnv {
  const g = globalThis as { fetch?: FetchLike; navigator?: TransportEnv["navigator"] };
  return { fetch: typeof g.fetch === "function" ? g.fetch.bind(globalThis) : null, navigator: g.navigator ?? null };
}

export function createTransport(env: TransportEnv = browserEnv()): Transport {
  let failures = 0;
  let stopped = false;
  let older = false;

  const fail = () => {
    if (++failures >= MAX_FAILURES) stopped = true;
  };
  const answered = (status: number, ok: boolean) => {
    if (status === 404 || status === 410 || status === 429) stopped = true;
    else if (ok) failures = 0;
    else fail();
  };

  const post = (endpoint: string, body: string, olderForm: TelemetryBatch | null) => {
    const f = env.fetch;
    if (!f) return fail();
    const request = (text: string) => f(endpoint, { method: "POST", body: text, keepalive: true, headers: { "content-type": "application/json" }, credentials: "omit" });
    try {
      request(body).then((r) => {
        if (r.status !== 400 || !olderForm || stopped) return answered(r.status, r.ok);
        return request(JSON.stringify(olderForm)).then((again) => {
          if (again.ok) older = true;
          answered(again.status, again.ok);
        });
      }).catch(fail);
    } catch {
      fail();
    }
  };

  return {
    get stopped() {
      return stopped;
    },
    send(endpoint, batch, hiding) {
      if (stopped) return;
      let body: string;
      let olderForm: TelemetryBatch | null = null;
      try {
        olderForm = withoutNewerFields(batch);
        if (older && olderForm) {
          batch = olderForm;
          olderForm = null;
        }
        body = JSON.stringify(batch);
      } catch {
        return;
      }
      if (body.length > TELEMETRY_LIMITS.batchBytes) return;
      const beacon = env.navigator?.sendBeacon;
      if (hiding && typeof beacon === "function") {
        let queued = false;
        try {
          queued = beacon.call(env.navigator, endpoint, new Blob([body], { type: "application/json" }));
        } catch {
          queued = false;
        }
        if (queued) return;
      }
      post(endpoint, body, olderForm);
    },
  };
}
