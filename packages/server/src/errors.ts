/**
 * Every API error is JSON: `{ "error": "<player-facing message>", "code": "<machine code>" }`
 * with a matching HTTP status. Clients branch on `code`, show `error`.
 */
export type ErrorCode =
  | "bad_request"
  | "invalid_json"
  | "payload_too_large"
  | "unauthorized"
  | "forbidden"
  | "not_found"
  | "method_not_allowed"
  | "conflict"
  | "rate_limited"
  | "budget_exhausted"
  /** A creator's note or change request was refused for the content limits; the job did not move. */
  | "refused"
  /** POST /api/telemetry: the batch does not match the telemetry schema. */
  | "invalid_telemetry"
  /** POST /api/telemetry: no such game, or a version newer than the game's. */
  | "unknown_game"
  /** Storage could not take the request right now; try again later. */
  | "unavailable"
  /** The game has used all REVISION_LIMITS.perGame revisions (POST /api/games/:id/revise). */
  | "revision_limit"
  /** Another revision of this game is running; wait for it to finish. */
  | "revision_running"
  /** REVISION_LIMITS.jobsPerGame revision jobs have started for this game; editing it is not working. */
  | "revision_broken"
  /** Revising games is switched off on this server (REVISIONS=0). */
  | "revisions_off"
  | "internal";

export interface ApiErrorBody {
  error: string;
  code: ErrorCode;
}

export class HttpError extends Error {
  constructor(
    readonly status: number,
    readonly code: ErrorCode,
    message: string,
  ) {
    super(message);
  }
}

export const badRequest = (msg: string) => new HttpError(400, "bad_request", msg);
export const notFound = (msg = "Not found.") => new HttpError(404, "not_found", msg);
export const conflict = (msg: string) => new HttpError(409, "conflict", msg);
export const refused = (msg: string) => new HttpError(422, "refused", msg);
