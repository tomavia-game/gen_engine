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
  | "refused"
  | "invalid_telemetry"
  | "unknown_game"
  | "unavailable"
  | "revision_limit"
  | "revision_running"
  | "revision_broken"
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
