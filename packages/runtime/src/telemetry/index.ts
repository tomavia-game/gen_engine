/**
 * Play telemetry in the browser: the collector around `@gen/telemetry`'s recorder, the
 * player's off switch and the browser's do-not-track signal, and the transport.
 * See docs/feedback/streams/h-telemetry.md and the runtime README ("Play telemetry").
 */
import * as recordModule from "@gen/telemetry/record/index";
import type { CreateRecorder } from "@gen/telemetry/record/types";

export { createCollector, type Collector, type CollectorEnv, type CollectorOptions, type FlushReason } from "./collector";
export { browserSaysNo, loadTelemetryPref, setTelemetryPref, telemetryAllowed, TELEMETRY_PREF_KEY, type ConsentEnv } from "./consent";
export { classifyDevice, deviceClass, gameVersion, newSessionId, sessionHeader, telemetryKind } from "./session";
export { createTransport, type Transport } from "./transport";

/**
 * The recorder factory, looked up through the module namespace (like `player/deps.ts` does for
 * the sim) so the shell compiles before `@gen/telemetry` exports `createRecorder`; until it
 * does, telemetry stays off. Only the recorder is imported, never the aggregator.
 */
export function resolveCreateRecorder(): CreateRecorder | null {
  const m = recordModule as unknown as Record<string, unknown>;
  return typeof m.createRecorder === "function" ? (m.createRecorder as CreateRecorder) : null;
}
