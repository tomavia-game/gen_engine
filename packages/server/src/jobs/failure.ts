/**
 * Classifies why a job failed (Job.failure), from the error alone: its class name, an HTTP
 * status and the verification issue codes a PipelineError carries. Never copies a message,
 * a prompt or a reply onto the job; the full error goes to the log only.
 */
import type { JobFailure, StageId } from "@gen/spec";
import { PublishError } from "../publish";

/** The error classes a failure may name. Anything else is recorded as "Error", so a library cannot put text on the job through a class name. */
const KNOWN_ERRORS = new Set([
  "Error", "TypeError", "RangeError", "SyntaxError", "ReferenceError", "AbortError",
  "PipelineError", "TimeoutError", "RefusalError", "SchemaRejectedError", "PublishError",
  "APIError", "APIConnectionError", "APIConnectionTimeoutError", "RateLimitError", "ModelError", "ProviderError",
  "NoSuchKey", "ConditionalCheckFailedException", "ProvisionedThroughputExceededException", "ThrottlingException", "AccessDenied", "ZodError",
]);

const CODE = /^[a-z][a-z0-9_]*(\.[a-z0-9_]+)+/;

export function classifyFailure(err: unknown, stage: StageId, startedAt: number, now = Date.now()): JobFailure {
  const e = (err ?? {}) as { name?: unknown; message?: unknown; status?: unknown; statusCode?: unknown; detail?: { issues?: unknown }; cause?: unknown };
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
    return { ...base, kind: "unproven", ...(codes.length ? { codes } : {}) };
  }
  if (err instanceof PublishError) return { ...base, kind: "storage" };
  if (name === "RefusalError" || (name === "PipelineError" && /can't be made|cannot be made/i.test(message))) return { ...base, kind: "refused" };
  if (name === "TimeoutError" || name === "AbortError" || (name === "PipelineError" && /out of time/i.test(message))) return { ...base, kind: "timeout" };
  if (status !== undefined || name === "SchemaRejectedError" || /^(APIError|APIConnectionError|RateLimitError|ModelError|ProviderError)$/.test(name)) {
    return { ...base, kind: "model", ...(status !== undefined ? { status } : {}) };
  }
  if (/^(NoSuchKey|ConditionalCheckFailedException|ProvisionedThroughputExceededException|ThrottlingException|AccessDenied)$/.test(name)) return { ...base, kind: "storage" };
  return { ...base, kind: "internal" };
}

/**
 * Failure codes whose error carries a sentence the engine built for the creator (`detail.reason`):
 * the regional ladder's (structure.core_lost) and the open-world ladder's (open.unproven).
 */
const REASONED_CODES = new Set(["structure.core_lost", "open.unproven"]);

/**
 * The creator-facing sentence of a failure the engine can explain in the game's own terms
 * (the regional ladder: which parts of which places could not be made playable; the open-world
 * ladder: which missions the test player could not finish and why), or undefined. Only for a PipelineError whose detail names a known code; one line, at most
 * 400 characters. It is shown to the creator of that game as Job.error and stored nowhere else.
 */
export function creatorReason(err: unknown): string | undefined {
  const e = (err ?? {}) as { name?: unknown; detail?: { code?: unknown; reason?: unknown } };
  if (e.name !== "PipelineError" || typeof e.detail?.code !== "string" || !REASONED_CODES.has(e.detail.code)) return undefined;
  const reason = typeof e.detail.reason === "string" ? e.detail.reason.replace(/\s+/g, " ").trim() : "";
  return reason.length >= 20 ? reason.slice(0, 400) : undefined;
}
