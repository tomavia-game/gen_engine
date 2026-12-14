import type { Clock } from "../util/clock";

/**
 * How long a streamed call may run (providers/subq.ts). Measured against SubQ on 2026-12-14:
 * Savant streams its reply text steadily (gaps under a second) but not its thinking on long calls:
 * a call that thought for 113 s sent nothing at all in that time, then wrote its answer in 38 s.
 * So silence cannot tell a dead call from a thinking one until text starts, and the rule has two
 * phases:
 *   - thinking (no reply text yet): the call's own cap, `thinkMs()`, read live so a pace measured
 *     meanwhile lengthens it;
 *   - writing (reply text arriving): the cap no longer applies, since finishing is almost always
 *     cheaper than starting again. The call ends only when nothing has arrived for `idleMs`, or at
 *     `ceilingMs()` (what the run's deadline allows).
 * All three are milliseconds since the call started, except `idleMs`, since the last event.
 */
export interface StreamLimit {
  thinkMs(): number;
  idleMs: number;
  ceilingMs(): number;
}

/** The events of a Responses stream this reader uses. */
export interface StreamEvent {
  type: string;
  delta?: string;
  response?: unknown;
  message?: string;
}

/** Why a streamed call was stopped, or undefined while it may go on. */
export function streamVerdict(s: { elapsedMs: number; sinceEventMs: number; writing: boolean }, limit: StreamLimit): string | undefined {
  if (!s.writing) return s.elapsedMs > limit.thinkMs() ? `timed out after ${Math.round(s.elapsedMs / 1000)} s with no reply text (still thinking)` : undefined;
  if (s.sinceEventMs > limit.idleMs) return `timed out: the reply stopped for ${Math.round(s.sinceEventMs / 1000)} s while writing`;
  if (s.elapsedMs > limit.ceilingMs()) return `timed out at the run's ceiling after ${Math.round(s.elapsedMs / 1000)} s while writing`;
  return undefined;
}

export interface StreamResult {
  /** The final response object (response.completed or response.incomplete), when one arrived. */
  response: unknown;
  /** The reply text, from the deltas. */
  text: string;
  /** Milliseconds from the call's start to its first reply text, if any. */
  firstTextMs?: number;
}

/**
 * Read a stream to its end under `limit`. `abort` stops the request (the caller's AbortController);
 * the reader then throws an Error whose message starts with the label and says which rule stopped it
 * ("timed out ..."), so the model layer's failure line reads "timeout".
 */
export async function readStream(events: AsyncIterable<StreamEvent>, opts: { label: string; limit: StreamLimit; clock: Clock; abort: () => void; tickMs?: number }): Promise<StreamResult> {
  const { clock, limit } = opts;
  const t0 = clock.now();
  let last = t0;
  let writing = false;
  let firstTextMs: number | undefined;
  let text = "";
  let response: unknown;
  let done = false;
  let stopped: string | undefined;

  // The watchdog wakes every tick; the stream may be silent for minutes while the model thinks.
  const watchdog = (async () => {
    while (!done) {
      await clock.sleep(opts.tickMs ?? 1000);
      if (done) return;
      const now = clock.now();
      const why = streamVerdict({ elapsedMs: now - t0, sinceEventMs: now - last, writing }, limit);
      if (why) {
        stopped = why;
        opts.abort();
        return;
      }
    }
  })();

  try {
    for await (const ev of events) {
      last = clock.now();
      if (ev.type === "response.output_text.delta" && typeof ev.delta === "string") {
        if (!writing) firstTextMs = last - t0;
        writing = true;
        text += ev.delta;
      } else if (ev.type === "response.completed" || ev.type === "response.incomplete") {
        response = ev.response;
      } else if (ev.type === "response.failed" || ev.type === "error") {
        const r = ev.response as { error?: { message?: string } } | undefined;
        throw new Error(`${opts.label}: the provider reported a failure (${String(r?.error?.message ?? ev.message ?? ev.type).slice(0, 200)})`);
      }
      if (stopped) break;
    }
  } catch (err) {
    if (stopped) throw new Error(`${opts.label}: ${stopped}`);
    throw err;
  } finally {
    done = true;
  }
  void watchdog;
  if (stopped) throw new Error(`${opts.label}: ${stopped}`);
  return { response, text, ...(firstTextMs !== undefined ? { firstTextMs } : {}) };
}
