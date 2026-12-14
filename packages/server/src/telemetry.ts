/**
 * POST /api/telemetry: anonymous play telemetry (docs/feedback/streams/h-telemetry.md).
 *
 * Open to players: no access code, no edit token. The body is one `TelemetryBatch`, sent by
 * the player with `navigator.sendBeacon` (content type text/plain or application/json) or
 * `fetch(..., { keepalive: true })`; the content type is not looked at. What is stored is
 * exactly the parsed batch: no IP, no user agent, no headers. The IP is used only to make a
 * per-day hash for the sender's rate-limit counters, which expire with the counters.
 *
 * The hash is salted with a random secret per UTC day held in storage (never in the
 * repository, so the hash cannot be brute-forced back to an address from the table name or
 * anything else that is public), plus TELEMETRY_SALT when the deploy sets one.
 *
 * Checks, in order: the schema; objective kinds (`k`) against the vocabulary and action names
 * (`acts`, `rebound`) against the input buttons, since nothing a client sent may reach a
 * committed file or a prompt unless it is in a closed set the code knows (design review
 * ruling 7; ids only a game's bundle can check are checked at export); drafts (gv 0) are
 * accepted and dropped; the sender's daily batch limit; that the game exists, is published and
 * has that version; the sender's sessions per game per day (batches with seq 0); the daily
 * total.
 *
 * Answers: 204 stored, or accepted and dropped (collection switched off with TELEMETRY=0, a
 * draft or an unpublished game); 400 invalid_telemetry; 404 unknown_game (no such game, or a
 * version newer than the game's); 413 over TELEMETRY_LIMITS.batchBytes; 429 rate_limited;
 * 503 unavailable when storage fails. A batch's content is never logged.
 */
import { createHash } from "node:crypto";
import { Button, OBJECTIVES, parseTelemetryBatch, type TelemetryBatch } from "@gen/spec";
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

type Known = { version: number | null; published: boolean; until: number };

/** The per-day sender hash: an IP cannot be recovered from it, and it changes every day. */
export function senderHash(ip: string, day: string, salt: string): string {
  return createHash("sha256").update(`${ip}|${day}|${salt}`).digest("hex").slice(0, 16);
}

/**
 * The action names a batch may report: the `Button` keys in lower case, as the recorder
 * names them. TODO(WA): replace with the allowed action list the spec's telemetry file exports.
 */
export const TELEMETRY_ACTIONS: ReadonlySet<string> = new Set(Object.keys(Button).map((k) => k.toLowerCase()));

/** True when every objective kind and action name in the batch is one the code knows. */
export function batchInVocabulary(batch: TelemetryBatch): boolean {
  for (const ev of batch.ev) {
    const k = (ev as { k?: unknown }).k;
    if (k !== undefined && !(typeof k === "string" && Object.hasOwn(OBJECTIVES, k))) return false;
  }
  for (const a of Object.keys(batch.acts ?? {})) if (!TELEMETRY_ACTIONS.has(a)) return false;
  for (const a of batch.rebound ?? []) if (!TELEMETRY_ACTIONS.has(a)) return false;
  return true;
}

export function createTelemetryRoute(deps: Pick<ServerDeps, "config" | "storage">) {
  const { config, storage } = deps;
  const known = new Map<string, Known>();
  /** The salt of the current UTC day, once read from storage (one day at a time). */
  let salt: { day: string; value: Promise<string> } | null = null;

  function daySalt(day: string): Promise<string> {
    if (salt?.day !== day) {
      const value = storage.getOrCreateDailySecret(day).then((secret) =>
        createHash("sha256").update(`${secret}|${config.telemetrySalt ?? ""}`).digest("hex"),
      );
      // A failure is not cached: the next batch asks storage again.
      value.catch(() => {
        if (salt?.value === value) salt = null;
      });
      salt = { day, value };
    }
    return salt.value;
  }

  function remember(id: string, entry: Omit<Known, "until">, now: number): Known {
    known.delete(id);
    // Map keeps insertion order: drop the oldest entry once full.
    if (known.size >= GAME_CACHE.max) known.delete(known.keys().next().value!);
    const k = { ...entry, until: now + (entry.version === null ? GAME_CACHE.missingMs : GAME_CACHE.existsMs) };
    known.set(id, k);
    return k;
  }

  /** The game's current version (null when there is no such game) and whether it is published. */
  async function gameState(id: string, fresh: boolean, now: number): Promise<Known> {
    const hit = known.get(id);
    if (hit && hit.until > now && !fresh) return hit;
    const game = await storage.getGame(id);
    return remember(id, { version: game ? game.version : null, published: !!game?.published }, now);
  }

  async function countOrRefuse(name: string, max: number): Promise<void> {
    const n = await storage.addToCounter(name, 1, COUNTER_TTL_SECONDS);
    if (n > max) throw new HttpError(429, "rate_limited", "Too many play reports today.");
  }

  return async function postTelemetry(request: Request, ctx: ApiContext | undefined): Promise<Response> {
    if (!config.telemetry) return noContent();
    const body = await readJson(request, LIMITS.telemetry);
    const batch = parseTelemetryBatch(body);
    if (!batch || !batchInVocabulary(batch)) throw new HttpError(400, "invalid_telemetry", "That play report is not in the expected format.");
    // A draft's play is not exported (ruling 27): accept it so the client stops quietly, keep nothing.
    if (batch.gv === 0) return noContent();

    const now = Date.now();
    const day = dayKey(now);
    try {
      const ip = clientIp(config, request, ctx?.clientIp);
      const sender = senderHash(ip, day, await daySalt(day));
      // Counted before the game check, so a sender cannot spend storage reads on made-up ids without limit.
      await countOrRefuse(`tel#${sender}#${day}`, config.telemetryMaxPerSenderPerDay);

      let game = await gameState(batch.g, false, now);
      // A cached state may be older than a publish made since (which raises the version): look again before refusing.
      if (game.version !== null && batch.gv > game.version) game = await gameState(batch.g, true, now);
      if (game.version === null || batch.gv > game.version) throw new HttpError(404, "unknown_game", "That game does not exist.");
      if (!game.published) return noContent();

      // Sessions, not batches: a later batch of a session already counted is bounded by the daily limit above.
      if (batch.seq === 0) await countOrRefuse(`telses#${sender}#${batch.g}#${day}`, config.telemetryMaxSessionsPerSenderPerGamePerDay);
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
