import type { JobFailure, StageId } from "@gen/spec";
import { PublishError } from "../publish";

const KNOWN_ERRORS = new Set([
  "Error", "TypeError", "RangeError", "SyntaxError", "ReferenceError", "AbortError",
  "PipelineError", "TimeoutError", "RefusalError", "SchemaRejectedError", "PublishError",
  "APIError", "APIConnectionError", "APIConnectionTimeoutError", "RateLimitError", "ModelError", "ProviderError",
  "NoSuchKey", "ConditionalCheckFailedException", "ProvisionedThroughputExceededException", "ThrottlingException", "AccessDenied", "ZodError",
]);

const CODE = /^[a-z][a-z0-9_]*(\.[a-z0-9_]+)+/;

export const PACE_STOP_CODE = "pace.slow_model";

export const ENGINE_FAULT_CODE = "engine.test_player_crashed";

export function failedStage(err: unknown, stages: readonly { id: StageId }[]): StageId | undefined {
  const e = (err ?? {}) as { name?: unknown; detail?: { stage?: unknown } };
  return e.name === "PipelineError" ? stages.find((s) => s.id === e.detail?.stage)?.id : undefined;
}

export function isPaceStop(err: unknown): boolean {
  const e = (err ?? {}) as { name?: unknown; detail?: { code?: unknown } };
  return e.name === "PipelineError" && e.detail?.code === PACE_STOP_CODE;
}

export function classifyFailure(err: unknown, stage: StageId, startedAt: number, now = Date.now()): JobFailure {
  const e = (err ?? {}) as { name?: unknown; message?: unknown; status?: unknown; statusCode?: unknown; detail?: { issues?: unknown; code?: unknown }; cause?: unknown };
  const name = err instanceof PublishError ? "PublishError" : typeof e.name === "string" && KNOWN_ERRORS.has(e.name) ? e.name : "Error";
  const message = typeof e.message === "string" ? e.message : "";
  const status = [e.status, e.statusCode].find((x): x is number => typeof x === "number" && x >= 100 && x < 600);
  const base = { stage, error: name, seconds: Math.max(0, Math.round((now - startedAt) / 1000)) };

  const issues = Array.isArray(e.detail?.issues) ? (e.detail!.issues as unknown[]).filter((x): x is string => typeof x === "string") : [];
  if (issues.length) {
    const count = new Map<string, number>();
    for (const i of issues) {
      const code = CODE.exec(i)?.[0];
      if (code) count.set(code, (count.get(code) ?? 0) + 1);
    }
    const codes = [...count.entries()].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).slice(0, 8).map(([c]) => c);
    return { ...base, kind: e.detail?.code === ENGINE_FAULT_CODE ? "engine" : "unproven", ...(codes.length ? { codes } : {}) };
  }
  if (err instanceof PublishError) return { ...base, kind: "storage" };
  if (name === "RefusalError" || (name === "PipelineError" && /can't be made|cannot be made/i.test(message))) return { ...base, kind: "refused" };
  if (name === "PipelineError" && e.detail?.code === PACE_STOP_CODE) return { ...base, kind: "timeout" };
  if (name === "TimeoutError" || name === "AbortError" || (name === "PipelineError" && /out of time/i.test(message))) return { ...base, kind: "timeout" };
  if (status !== undefined || name === "SchemaRejectedError" || /^(APIError|APIConnectionError|RateLimitError|ModelError|ProviderError)$/.test(name)) {
    return { ...base, kind: "model", ...(status !== undefined ? { status } : {}) };
  }
  if (/^(NoSuchKey|ConditionalCheckFailedException|ProvisionedThroughputExceededException|ThrottlingException|AccessDenied)$/.test(name)) return { ...base, kind: "storage" };
  return { ...base, kind: "internal" };
}

const REASONED_CODES = new Set(["structure.core_lost", "open.unproven", ENGINE_FAULT_CODE, PACE_STOP_CODE]);

export function creatorReason(err: unknown): string | undefined {
  const e = (err ?? {}) as { name?: unknown; detail?: { code?: unknown; reason?: unknown } };
  if (e.name !== "PipelineError" || typeof e.detail?.code !== "string" || !REASONED_CODES.has(e.detail.code)) return undefined;
  const reason = typeof e.detail.reason === "string" ? e.detail.reason.replace(/\s+/g, " ").trim() : "";
  if (reason.length < 20) return undefined;
  const advice = /\bTry\b/.test(reason) ? "" : ` ${TRY_NEXT[e.detail.code] ?? ""}`.trimEnd();
  return `${fitReason(reason, 400 - advice.length)}${advice}`;
}

export function fitReason(reason: string, room: number): string {
  if (reason.length <= room) return reason;
  let whole = "";
  for (const s of reason.match(/[^.!?]+[.!?]+(?:\s+|$)/g) ?? []) {
    if ((whole + s).trimEnd().length > room) break;
    whole += s;
  }
  if (whole.trim().length >= 20) return whole.trimEnd();
  const cut = reason.slice(0, room - 3);
  return `${/\s/.test(cut) ? cut.replace(/\s+\S*$/, "") : cut}...`;
}

const TRY_NEXT: Record<string, string> = {
  "open.unproven": "Try again, or ask for a smaller world or a shorter story.",
};

export const UNPROVEN_MESSAGE = "We could not make this game playable: our playtests found a part of it that cannot be finished, so we stopped instead of publishing a game you could not complete. Try again, or ask for a shorter or simpler game.";
