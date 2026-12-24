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

/** The code the pipeline puts on the error when a slow writing model stops a job before it spends (issue #267). */
export const PACE_STOP_CODE = "pace.slow_model";

export const ENGINE_FAULT_CODE = "engine.test_player_crashed";

export function failedStage(err: unknown, stages: readonly { id: StageId }[]): StageId | undefined {
  const e = (err ?? {}) as { name?: unknown; detail?: { stage?: unknown } };
  return e.name === "PipelineError" ? stages.find((s) => s.id === e.detail?.stage)?.id : undefined;
}

/** True for that stop: the plan phase ends the job on it instead of going on to a build that would measure again. */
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
  // The pace check's stop (pipeline stages/pace-plan.ts): the writing model is too slow for any game to fit the time left.
  if (name === "PipelineError" && e.detail?.code === PACE_STOP_CODE) return { ...base, kind: "timeout" };
  if (name === "TimeoutError" || name === "AbortError" || (name === "PipelineError" && /out of time/i.test(message))) return { ...base, kind: "timeout" };
  if (status !== undefined || name === "SchemaRejectedError" || /^(APIError|APIConnectionError|RateLimitError|ModelError|ProviderError)$/.test(name)) {
    return { ...base, kind: "model", ...(status !== undefined ? { status } : {}) };
  }
  if (/^(NoSuchKey|ConditionalCheckFailedException|ProvisionedThroughputExceededException|ThrottlingException|AccessDenied)$/.test(name)) return { ...base, kind: "storage" };
  return { ...base, kind: "internal" };
}

/**
 * Failure codes whose error carries a sentence the engine built for the creator (`detail.reason`):
 * the regional ladder's (structure.core_lost), the open-world ladder's (open.unproven) and the pace
 * check's stop (pace.slow_model: the model is slow, try later or switch it off).
 */
const REASONED_CODES = new Set(["structure.core_lost", "open.unproven", ENGINE_FAULT_CODE, PACE_STOP_CODE]);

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
  if (reason.length < 20) return undefined;
  // What to try next is part of the sentence (issue #171). The regional ladder's sentence ends with it; the
  // open-world ladder's says what could not be made and stops, so the advice is added here, and is never cut off.
  const advice = /\bTry\b/.test(reason) ? "" : ` ${TRY_NEXT[e.detail.code] ?? ""}`.trimEnd();
  return `${fitReason(reason, 400 - advice.length)}${advice}`;
}

/**
 * A reason that fits the room left for it, never cut in the middle of a sentence or a word (#278: three missions
 * named, and the creator read "...a game that cannot Try again, or ask for..."). As written when it fits; else the
 * whole sentences of it that fit; else, for one sentence longer than the room, its words up to the room and "...".
 * The pipeline keeps its own sentences inside the room (`OPEN_REASON_MAX`); this is the guard behind it.
 */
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

/** What a creator can try after a failure whose sentence does not say it, by the failure's code. */
const TRY_NEXT: Record<string, string> = {
  "open.unproven": "Try again, or ask for a smaller world or a shorter story.",
};

/**
 * What the creator of a game that could not be proved playable is told when the engine has no sentence of its
 * own for it (issue #171): still that the game could not be made playable and what to try, never only that
 * "something went wrong", which reads as a crash and gives nothing to change. No detail of the failure is in it.
 */
export const UNPROVEN_MESSAGE = "We could not make this game playable: our playtests found a part of it that cannot be finished, so we stopped instead of publishing a game you could not complete. Try again, or ask for a shorter or simpler game.";
