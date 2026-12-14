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
 *
 * An older server: the site and the API deploy separately, and the API's schema is strict, so a
 * server one release behind answers 400 to a batch that carries a field it does not know yet
 * (docs/TELEMETRY.md, "Release order"). A 400 to a batch that has such a field is therefore not
 * counted as a failure: the same batch is sent once more without the newer optional fields, and
 * if that is accepted every later batch of the session (beacons too) goes without them. One extra
 * request, once per session, only against an older server; nothing is asked of the server first.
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

/**
 * The batch without the optional fields added to the contract after its first release (today:
 * `read` on `stage_done`), or null when it carries none. Every such field must be optional in
 * `@gen/spec`, and a new one is added here in the release that adds it there.
 */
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
  /** The server refused a newer field and took the batch without it: send the older form from now on. */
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
        // Refused with a newer field in it: once more without, and remember what the server takes.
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
      post(endpoint, body, olderForm);
    },
  };
}
