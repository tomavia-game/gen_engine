import type { Clock } from "../util/clock";

export interface StreamLimit {
  thinkMs(): number;
  idleMs: number;
  ceilingMs(): number;
}

export interface StreamEvent {
  type: string;
  delta?: string;
  response?: unknown;
  message?: string;
}

export function streamVerdict(s: { elapsedMs: number; sinceEventMs: number; writing: boolean }, limit: StreamLimit): string | undefined {
  if (!s.writing) return s.elapsedMs > limit.thinkMs() ? `timed out after ${Math.round(s.elapsedMs / 1000)} s with no reply text (still thinking)` : undefined;
  if (s.sinceEventMs > limit.idleMs) return `timed out: the reply stopped for ${Math.round(s.sinceEventMs / 1000)} s while writing`;
  if (s.elapsedMs > limit.ceilingMs()) return `timed out at the run's ceiling after ${Math.round(s.elapsedMs / 1000)} s while writing`;
  return undefined;
}

export interface StreamResult {
  response: unknown;
  text: string;
  firstTextMs?: number;
}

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
