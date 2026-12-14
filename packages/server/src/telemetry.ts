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
 * has that version; for a first batch (seq 0), that its session was not accepted before and the
 * sender's sessions per game per day (two for people, a separate higher cap for `auto`; beyond
 * it the play is answered 204 and not stored); for a later batch, that its session's first
 * batch was accepted (the `telok#` mark); the daily total.
 *
 * What reaches storage about the sender is one bit, `newSender`: set on the first batch of a
 * sender's first non-automated session of a game on a day, so the export can count distinct
 * people (at most one per sender per game per day) without storing anything that links two
 * sessions. Two sessions per sender and five people before the pipeline uses a game mean one
 * sender cannot move a game's summary alone (TELEMETRY_LIMITS.minPeopleForConfidence).
 *
 * Answers: 204 stored, or accepted and dropped (collection switched off with TELEMETRY=0, a
 * draft or an unpublished game, a session over the sender's cap, a later batch of a session
 * that was not accepted, a repeated first batch); 400 invalid_telemetry; 404 unknown_game (no such game, or a
 * version newer than the game's); 413 over TELEMETRY_LIMITS.batchBytes; 429 rate_limited;
 * 503 unavailable when storage fails. A batch's content is never logged.
 */
import { createHash } from "node:crypto";
import { OBJECTIVES, TELEMETRY_ACTIONS as SPEC_TELEMETRY_ACTIONS, parseTelemetryBatch, type TelemetryBatch } from "@gen/spec";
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

/**
 * The per-day sender hash, the only thing the route keeps to count a sender per game per day.
 * Its key is made of the address, the UTC day, and a salt that is the hash of the day's random
 * secret from storage (`getOrCreateDailySecret`, 32 random bytes, private, forgotten after two
 * days) plus TELEMETRY_SALT when the deploy sets one. No constant in the repository lets anyone
 * recompute a sender from an address. The hash lives only in counter keys in the store, which
 * expire with COUNTER_TTL_SECONDS; it never reaches a stored batch, the export, a log line or a
 * committed file (telemetry.test.ts checks this).
 */
export function senderHash(ip: string, day: string, salt: string): string {
  return createHash("sha256").update(`${ip}|${day}|${salt}`).digest("hex").slice(0, 16);
}

/**
 * The action names a batch may report: the `Button` keys in lower case, as the recorder
 * names them.
 */
export const TELEMETRY_ACTIONS: ReadonlySet<string> = new Set(SPEC_TELEMETRY_ACTIONS);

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

      const auto = batch.auto === true;
      // The session mark is per game and per kind of play, so a session accepted for one game,
      // or as scripted play, cannot carry batches for another game or as people's play.
      const mark = `telok#${batch.g}#${auto ? "a" : "h"}#${batch.s}`;
      let newSender = false;
      if (batch.seq === 0) {
        // A repeated first batch of a session already accepted adds nothing and is not counted again.
        if ((await storage.getCounter(mark)) > 0) return noContent();
        // Sessions per sender per game per day: beyond the cap a play is simply not recorded
        // (204, not 429: someone who plays a game five times in a day must not see errors).
        const n = await storage.addToCounter(
          `${auto ? "telsesauto" : "telses"}#${sender}#${batch.g}#${day}`,
          1,
          COUNTER_TTL_SECONDS,
        );
        if (n > (auto ? config.telemetryMaxAutoSessionsPerSenderPerGamePerDay : config.telemetryMaxSessionsPerSenderPerGamePerDay)) return noContent();
        await countOrRefuse(`telall#${day}`, config.telemetryMaxPerDay);
        // Marked before storing, atomically: of two first batches racing for one session id, one is kept.
        if ((await storage.addToCounter(mark, 1, COUNTER_TTL_SECONDS)) > 1) return noContent();
        // The one anonymous bit the export counts people by: this sender's first play of this game today.
        newSender = !auto && n === 1;
      } else {
        // A session exists only if its first batch was accepted: batches of a session over the
        // cap, or of a session id that never sent a first batch, add nothing.
        if ((await storage.getCounter(mark)) <= 0) return noContent();
        await countOrRefuse(`telall#${day}`, config.telemetryMaxPerDay);
      }
      await storage.putTelemetry(batch, now, newSender ? { newSender: true } : undefined);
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
