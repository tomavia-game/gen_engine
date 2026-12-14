/**
 * Sends telemetry batches, fire and forget.
 *
 * While the page is hiding or closing, `navigator.sendBeacon` (the browser delivers it after
 * unload); otherwise `fetch` with `keepalive` and `credentials: "omit"`. A beacon is a
 * same-origin request and the browser attaches the site's cookies to it like to any other; the
 * site sets none for players, and the server never reads a cookie on this route. No retry
 * queue: a lost batch is acceptable, a retry storm is not. The endpoint is same-origin
 * (`/api/telemetry` through the site's rewrite), so neither needs a CORS preflight.
 *
 * Stops for the rest of the session after three failures in a row (a network error or a
 * status that is not 2xx), and at once on 404 or 410 (no such route) or 429 (the server
 * asked us to slow down). Nothing here is awaited by the caller.
 */
import { TELEMETRY_LIMITS, type TelemetryBatch } from "@gen/spec";

type FetchLike = (url: string, init: RequestInit) => Promise<{ status: number; ok: boolean }>;

export interface TransportEnv {
  fetch?: FetchLike | null;
  navigator?: { sendBeacon?(url: string, data?: BodyInit | null): boolean } | null;
}

export interface Transport {
  /** Queue one batch. `hiding`: the page is being hidden or closed (use the beacon). */
  send(endpoint: string, batch: TelemetryBatch, hiding: boolean): void;
  /** True once a stop rule fired; later sends do nothing. */
  readonly stopped: boolean;
}

export const MAX_FAILURES = 3;

function browserEnv(): TransportEnv {
  const g = globalThis as { fetch?: FetchLike; navigator?: TransportEnv["navigator"] };
  return { fetch: typeof g.fetch === "function" ? g.fetch.bind(globalThis) : null, navigator: g.navigator ?? null };
}

export function createTransport(env: TransportEnv = browserEnv()): Transport {
  let failures = 0;
  let stopped = false;

  const fail = () => {
    if (++failures >= MAX_FAILURES) stopped = true;
  };
  const answered = (status: number, ok: boolean) => {
    if (status === 404 || status === 410 || status === 429) stopped = true;
    else if (ok) failures = 0;
    else fail();
  };

  const post = (endpoint: string, body: string) => {
    const f = env.fetch;
    if (!f) return fail();
    try {
      f(endpoint, { method: "POST", body, keepalive: true, headers: { "content-type": "application/json" }, credentials: "omit" })
        .then((r) => answered(r.status, r.ok), fail);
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
      try {
        body = JSON.stringify(batch);
      } catch {
        return;
      }
      // The recorder keeps batches inside the limit; one that is not would be refused anyway.
      if (body.length > TELEMETRY_LIMITS.batchBytes) return;
      const beacon = env.navigator?.sendBeacon;
      if (hiding && typeof beacon === "function") {
        let queued = false;
        try {
          queued = beacon.call(env.navigator, endpoint, new Blob([body], { type: "application/json" }));
        } catch {
          queued = false;
        }
        // The browser refused to queue it (too much in flight): try keepalive fetch, which also outlives the page.
        if (queued) return;
      }
      post(endpoint, body);
    },
  };
}
