import { TELEMETRY_LIMITS } from "@gen/spec";
import type { Config } from "./config";
import { HttpError, type ApiErrorBody } from "./errors";

/** Request body limits in bytes. */
export const LIMITS = {
  json: 16 * 1024,
  shots: 2_500_000,
  /** One play-telemetry batch (POST /api/telemetry). */
  telemetry: TELEMETRY_LIMITS.batchBytes,
};

export function corsHeaders(cfg: Config, request: Request): Record<string, string> {
  if (cfg.allowedOrigins.length === 0) return {};
  const origin = request.headers.get("origin");
  let allow: string | undefined;
  if (cfg.allowedOrigins.includes("*")) allow = "*";
  else if (origin && cfg.allowedOrigins.includes(origin)) allow = origin;
  if (!allow) return {};
  return {
    "access-control-allow-origin": allow,
    "access-control-allow-methods": "GET, POST, OPTIONS",
    "access-control-allow-headers": "content-type, x-edit-token, x-access-code, x-feedback-key",
    "access-control-max-age": "600",
    ...(allow === "*" ? {} : { vary: "Origin" }),
  };
}

export function json(status: number, body: unknown, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...headers },
  });
}

export function errorResponse(err: HttpError, headers: Record<string, string> = {}): Response {
  const body: ApiErrorBody = { error: err.message, code: err.code };
  return json(err.status, body, headers);
}

/** Reads a JSON object body, enforcing a byte limit even without Content-Length. */
export async function readJson(request: Request, limit: number): Promise<Record<string, unknown>> {
  const declared = Number(request.headers.get("content-length") ?? "0");
  if (declared > limit) throw new HttpError(413, "payload_too_large", "That request is too large.");
  let text = "";
  if (request.body) {
    const reader = request.body.getReader();
    const decoder = new TextDecoder();
    let size = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > limit) {
        await reader.cancel();
        throw new HttpError(413, "payload_too_large", "That request is too large.");
      }
      text += decoder.decode(value, { stream: true });
    }
    text += decoder.decode();
  }
  if (text.trim() === "") return {};
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new HttpError(400, "invalid_json", "The request body is not valid JSON.");
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new HttpError(400, "invalid_json", "The request body must be a JSON object.");
  }
  return parsed as Record<string, unknown>;
}

export function clientIp(cfg: Config, request: Request, fromRuntime?: string): string {
  if (cfg.trustForwardedFor) {
    const xff = request.headers.get("x-forwarded-for");
    const first = xff?.split(",")[0]?.trim();
    if (first) return first.slice(0, 64);
    const real = request.headers.get("x-real-ip")?.trim();
    if (real) return real.slice(0, 64);
  }
  return (fromRuntime ?? "unknown").slice(0, 64);
}
