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
 * Checks, in order, cheapest first so a flood costs as little as possible: the body size; the
 * schema; objective kinds (`k`) against the vocabulary and action names (`acts`, `rebound`)
 * against the input buttons, since nothing a client sent may reach a committed file or a
 * prompt unless it is in a closed set the code knows (design review ruling 7; ids only a game's
 * bundle can check are checked at export); a `begin` only on a first batch (seq 0) and at most
 * one, at most one `end` in any batch (400 otherwise); drafts (gv 0) are accepted and dropped
 * (all of these without touching storage); the sender's daily batch limit; that the game
 * exists, is published and has that version (cached); then everything about the batch's own
 * sender and session: for a first batch, that its session was not accepted before and the
 * sender's sessions per game per day (two for people, a separate higher cap for `auto`; beyond
 * it the play is answered 204 and not stored); for a later batch, that its session's first
 * batch was accepted (the `telok#` mark) and that its batch number was not stored before (the
 * `telsq#` mark, also a keyed hash); only then the per-game caps on batches and on people's and
 * scripted sessions per day, whatever the sender (beyond them, 204 and not stored); the daily
 * total; the first batch's session mark; the store. A batch refused or dropped for its sender's
 * or its session's own reasons spends no per-game or global counter, so one address cannot use
 * up a game's sessions for the day (code review 5, finding 3).
 *
 * The sender is whatever address the request presents (`clientIp`): a caller who talks to the
 * API's public address directly can present a new one per request. The per-sender caps resist
 * accident and casual misuse, not a determined caller; the per-game and global caps bound what
 * such a caller can store. Counter names never show a sender, and the per-sender-per-game
 * session counters and session marks are keyed hashes, so no game or session id is readable in
 * them either; the per-game caps are keyed by the game id, which is public.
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
import { createHash, createHmac } from "node:crypto";
import { OBJECTIVES, TELEMETRY_ACTIONS as SPEC_TELEMETRY_ACTIONS, parseTelemetryBatch, type TelemetryBatch } from "@gen/spec";
import type { ApiContext, ServerDeps } from "./deps";
import { HttpError } from "./errors";
import { LIMITS, clientIp, readJson } from "./http";
import { COUNTER_TTL_SECONDS, dayKey } from "./util";

const DAY_MS = 86_400_000;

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
/**
 * The name part of a counter that must not show what it counts (a sender, a game, a session):
 * an HMAC keyed by the day's salt over the parts, 24 hex characters.
 */
export function keyedHash(salt: string, parts: readonly string[]): string {
  return createHmac("sha256", salt).update(parts.join("|")).digest("hex").slice(0, 24);
}

/** One `begin` at most, only on a session's first batch (seq 0); one `end` at most in any batch. */
export function batchShapeOk(batch: TelemetryBatch): boolean {
  let begins = 0;
  let ends = 0;
  for (const ev of batch.ev) {
    if (ev.e === "begin") begins++;
    else if (ev.e === "end") ends++;
  }
  return begins <= (batch.seq === 0 ? 1 : 0) && ends <= 1;
}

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
  /** The salts of the days asked for (today, and yesterday for sessions that cross midnight), once read from storage. */
  const salts = new Map<string, Promise<string>>();

  function daySalt(day: string): Promise<string> {
    const hit = salts.get(day);
    if (hit) return hit;
    const value = storage.getOrCreateDailySecret(day).then((secret) =>
      createHash("sha256").update(`${secret}|${config.telemetrySalt ?? ""}`).digest("hex"),
    );
    // A failure is not cached: the next batch asks storage again.
    value.catch(() => {
      if (salts.get(day) === value) salts.delete(day);
    });
    // Only today and yesterday are ever asked for: keep the newest one besides this.
    if (salts.size >= 2) for (const d of [...salts.keys()].sort().slice(0, salts.size - 1)) salts.delete(d);
    salts.set(day, value);
    return value;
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
    // 1. Size, schema, vocabulary and the begin/end rules: no storage touched.
    const body = await readJson(request, LIMITS.telemetry);
    const batch = parseTelemetryBatch(body);
    if (!batch || !batchInVocabulary(batch) || !batchShapeOk(batch)) throw new HttpError(400, "invalid_telemetry", "That play report is not in the expected format.");
    // A draft's play is not exported (ruling 27): accept it so the client stops quietly, keep nothing.
    if (batch.gv === 0) return noContent();

    const now = Date.now();
    const day = dayKey(now);
    try {
      const ip = clientIp(config, request, ctx?.clientIp);
      const daySaltValue = await daySalt(day);
      const sender = senderHash(ip, day, daySaltValue);
      // 2. The sender's counter, before the game check, so a sender cannot spend storage reads on made-up ids without limit.
      await countOrRefuse(`tel#${sender}#${day}`, config.telemetryMaxPerSenderPerDay);

      // 3. The game (cached).
      let game = await gameState(batch.g, false, now);
      // A cached state may be older than a publish made since (which raises the version): look again before refusing.
      if (game.version !== null && batch.gv > game.version) game = await gameState(batch.g, true, now);
      if (game.version === null || batch.gv > game.version) throw new HttpError(404, "unknown_game", "That game does not exist.");
      if (!game.published) return noContent();

      // 4. The sender's own session and batch rules, before any per-game or global counter is
      // spent: a batch refused or dropped for its own sender's or session's reasons moves no
      // shared counter, so one address cannot use up a game's daily sessions (code review 5,
      // finding 3). The session mark is per game and per kind of play, so a session accepted for
      // one game, or as scripted play, cannot carry batches for another game or as people's play.
      // Its name is a keyed hash: no game or session id is readable in it.
      const auto = batch.auto === true;
      const kind = auto ? "a" : "h";
      const mark = (salt: string) => `telok#${keyedHash(salt, [batch.g, kind, batch.s])}`;
      const markNow = mark(daySaltValue);
      let newSender = false;
      if (batch.seq === 0) {
        // A repeated first batch of a session already accepted adds nothing and is not counted again.
        if ((await storage.getCounter(markNow)) > 0) return noContent();
        // Sessions per sender per game per day: beyond the cap a play is simply not recorded
        // (204, not 429: someone who plays a game five times in a day must not see errors).
        const n = await storage.addToCounter(`telses#${keyedHash(daySaltValue, [sender, batch.g, day, kind])}`, 1, COUNTER_TTL_SECONDS);
        if (n > (auto ? config.telemetryMaxAutoSessionsPerSenderPerGamePerDay : config.telemetryMaxSessionsPerSenderPerGamePerDay)) return noContent();
        // The one anonymous bit the export counts people by: this sender's first play of this game today.
        newSender = !auto && n === 1;
      } else {
        // A session exists only if its first batch was accepted: batches of a session over the
        // cap, or of a session id that never sent a first batch, add nothing. A session that
        // began before midnight UTC was marked with the previous day's secret.
        if ((await storage.getCounter(markNow)) <= 0 && (await storage.getCounter(mark(await daySalt(dayKey(now - DAY_MS))))) <= 0) return noContent();
        // Each batch number of a session is stored once, so a session stores at most
        // TELEMETRY_LIMITS.batchesPerSession batches (the export also drops a repeated seq).
        if ((await storage.addToCounter(`telsq#${keyedHash(daySaltValue, [batch.g, kind, batch.s, String(batch.seq)])}`, 1, COUNTER_TTL_SECONDS)) > 1) return noContent();
      }

      // 5. Per-game caps, whatever the sender: the sender address is whatever the caller
      // presents, so these (and the global cap) are what bound one caller. Beyond them a batch
      // is answered 204 and not stored, so a busy honest day shows players no errors. Only a
      // batch its sender and session were allowed reaches them.
      if ((await storage.addToCounter(`telg#${batch.g}#${day}#b`, 1, COUNTER_TTL_SECONDS)) > config.telemetryMaxBatchesPerGamePerDay) return noContent();
      if (batch.seq === 0) {
        const sessions = await storage.addToCounter(`telg#${batch.g}#${day}#${kind}`, 1, COUNTER_TTL_SECONDS);
        if (sessions > (auto ? config.telemetryMaxAutoSessionsPerGamePerDay : config.telemetryMaxSessionsPerGamePerDay)) return noContent();
      }

      // 6. The daily total.
      await countOrRefuse(`telall#${day}`, config.telemetryMaxPerDay);
      // A first batch is marked last before storing, atomically: of two first batches racing for
      // one session id, one is kept. Marked only once every cap has let it through, so a later
      // batch of a session refused by a per-game or the global cap finds no mark. (Racing copies
      // of one first batch each passed the sender's session cap above, so what they spend of the
      // per-game counters is bounded by that cap.)
      if (batch.seq === 0 && (await storage.addToCounter(markNow, 1, COUNTER_TTL_SECONDS)) > 1) return noContent();
      // 7. The store.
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
