/**
 * POST /api/telemetry: anonymous play telemetry (docs/feedback/streams/h-telemetry.md).
 *
 * Open to players: no access code, no edit token. The body is one `TelemetryBatch`, sent by
 * the player with `navigator.sendBeacon` (content type text/plain or application/json) or
 * `fetch(..., { keepalive: true })`; the content type is not looked at. What is stored is
 * exactly the parsed batch: no IP, no user agent, no headers. The IP is used only to make a
 * per-day hash for the sender's rate-limit counter, which expires with the counter.
 *
 * Answers: 204 stored (or collection switched off with TELEMETRY=0); 400 invalid_telemetry;
 * 404 unknown_game (no such game, or a version newer than the game's); 413 over
 * TELEMETRY_LIMITS.batchBytes; 429 rate_limited; 503 unavailable when storage fails.
 * A batch's content is never logged.
 */
import { createHash } from "node:crypto";
import { parseTelemetryBatch } from "@gen/spec";
import type { ApiContext, ServerDeps } from "./deps";
import { HttpError } from "./errors";
import { LIMITS, clientIp, readJson } from "./http";
import { COUNTER_TTL_SECONDS, dayKey } from "./util";

/** Known game ids kept per API instance, so a session does not cost a read per batch. */
export const GAME_CACHE = {
  max: 2_000,
  /** How long "exists, at version n" and "does not exist" are believed. */
  existsMs: 60 * 60_000,
  missingMs: 60_000,
};

type Known = { version: number | null; until: number };

/** The per-day sender hash: an IP cannot be recovered from it, and it changes every day. */
export function senderHash(ip: string, day: string, salt: string): string {
  return createHash("sha256").update(`${ip}|${day}|${salt}`).digest("hex").slice(0, 16);
}

export function createTelemetryRoute(deps: Pick<ServerDeps, "config" | "storage">) {
  const { config, storage } = deps;
  const known = new Map<string, Known>();

  function remember(id: string, version: number | null, now: number): void {
    known.delete(id);
    // Map keeps insertion order: drop the oldest entry once full.
    if (known.size >= GAME_CACHE.max) known.delete(known.keys().next().value!);
    known.set(id, { version, until: now + (version === null ? GAME_CACHE.missingMs : GAME_CACHE.existsMs) });
  }

  /** The game's current version, or null when there is no such game. */
  async function gameVersion(id: string, fresh: boolean, now: number): Promise<number | null> {
    const hit = known.get(id);
    if (hit && hit.until > now && !fresh) return hit.version;
    const game = await storage.getGame(id);
    const version = game ? game.version : null;
    remember(id, version, now);
    return version;
  }

  async function countOrRefuse(name: string, max: number): Promise<void> {
    const n = await storage.addToCounter(name, 1, COUNTER_TTL_SECONDS);
    if (n > max) throw new HttpError(429, "rate_limited", "Too many play reports today.");
  }

  return async function postTelemetry(request: Request, ctx: ApiContext | undefined): Promise<Response> {
    if (!config.telemetry) return noContent();
    const body = await readJson(request, LIMITS.telemetry);
    const batch = parseTelemetryBatch(body);
    if (!batch) throw new HttpError(400, "invalid_telemetry", "That play report is not in the expected format.");

    const now = Date.now();
    const day = dayKey(now);
    try {
      const ip = clientIp(config, request, ctx?.clientIp);
      // Counted before the game check, so a sender cannot spend storage reads on made-up ids without limit.
      await countOrRefuse(`tel#${senderHash(ip, day, config.tableName ?? "local")}#${day}`, config.telemetryMaxPerSenderPerDay);

      let version = await gameVersion(batch.g, false, now);
      // A cached version may be older than a publish made since: look again before refusing.
      if (version !== null && batch.gv > version) version = await gameVersion(batch.g, true, now);
      if (version === null || batch.gv > version) throw new HttpError(404, "unknown_game", "That game does not exist.");

      await countOrRefuse(`telall#${day}`, config.telemetryMaxPerDay);
      await storage.putTelemetry(batch, now);
    } catch (err) {
      if (err instanceof HttpError) throw err;
      // One line, no body: a batch's content is never logged.
      const e = err as { name?: string; message?: string };
      console.error(`[gen/server] telemetry storage failed: ${e?.name ?? "Error"}: ${e?.message ?? String(err)}`);
      throw new HttpError(503, "unavailable", "Play reports cannot be stored right now.");
    }
    return noContent();
  };
}

function noContent(): Response {
  return new Response(null, { status: 204, headers: { "cache-control": "no-store" } });
}
