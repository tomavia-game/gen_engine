import * as recordModule from "@gen/telemetry/record/index";
import type { CreateRecorder } from "@gen/telemetry/record/types";

export { createCollector, type Collector, type CollectorEnv, type CollectorOptions, type FlushReason } from "./collector";
export { browserSaysNo, loadTelemetryPref, setTelemetryPref, telemetryAllowed, TELEMETRY_PREF_KEY, type ConsentEnv } from "./consent";
export { classifyDevice, deviceClass, gameVersion, newSessionId, sessionHeader, telemetryKind } from "./session";
export { createTransport, type Transport } from "./transport";

export function resolveCreateRecorder(): CreateRecorder | null {
  const m = recordModule as unknown as Record<string, unknown>;
  return typeof m.createRecorder === "function" ? (m.createRecorder as CreateRecorder) : null;
}
