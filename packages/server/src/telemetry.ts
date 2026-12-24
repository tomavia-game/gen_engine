import { createHash, createHmac } from "node:crypto";
import {
  OBJECTIVES,
  TELEMETRY_ACTIONS as SPEC_TELEMETRY_ACTIONS,
  TELEMETRY_ERRORS,
  TELEMETRY_REFUSALS,
  parseTelemetryBatch,
  type ApiHealth,
  type TelemetryAnswer,
  type TelemetryBatch,
  type TelemetryDayCounts,
  type TelemetryRefusal,
} from "@gen/spec";
import type { ApiContext, ServerDeps } from "./deps";
import { HttpError } from "./errors";
import { LIMITS, clientIp, json, readJson } from "./http";
import type { Storage } from "./storage/types";
import { COUNTER_TTL_SECONDS, dayKey } from "./util";

const DAY_MS = 86_400_000;

export const GAME_CACHE = {
  max: 2_000,
  existsMs: 60 * 60_000,
  missingMs: 60_000,
};

export const COUNTS_CACHE_MS = 60_000;

type TelemetryErrorWord = (typeof TELEMETRY_ERRORS)[number];
type Outcome = "accepted" | TelemetryRefusal | TelemetryErrorWord;
type PlayKind = "h" | "a" | "p";
type Known = { version: number | null; published: boolean; until: number };

export function keyedHash(salt: string, parts: readonly string[]): string {
  return createHmac("sha256", salt).update(parts.join("|")).digest("hex").slice(0, 24);
}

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

export const TELEMETRY_ACTIONS: ReadonlySet<string> = new Set(SPEC_TELEMETRY_ACTIONS);

export function batchInVocabulary(batch: TelemetryBatch): boolean {
  for (const ev of batch.ev) {
    const k = (ev as { k?: unknown }).k;
    if (k !== undefined && !(typeof k === "string" && Object.hasOwn(OBJECTIVES, k))) return false;
    if (ev.e === "stuck") for (const a of ev.p ?? []) if (!TELEMETRY_ACTIONS.has(a)) return false;
  }
  for (const a of Object.keys(batch.acts ?? {})) if (!TELEMETRY_ACTIONS.has(a)) return false;
  for (const a of batch.rebound ?? []) if (!TELEMETRY_ACTIONS.has(a)) return false;
  return true;
}

function playKind(batch: TelemetryBatch): PlayKind {
  if (batch.probe) return "p";
  return batch.auto ? "a" : "h";
}

function outcomeCounter(day: string, outcome: Outcome): string {
  return outcome === "accepted" || outcome === "duplicate" ? `telstat#${day}#${outcome}` : `telstat#${day}#refused#${outcome}`;
}

function errorWord(err: unknown): TelemetryErrorWord {
  const code = err instanceof HttpError ? err.code : undefined;
  return TELEMETRY_ERRORS.find((w) => w === code) ?? "invalid";
}

const REFUSED_WORDS = [...TELEMETRY_REFUSALS.filter((w) => w !== "duplicate"), ...TELEMETRY_ERRORS];

async function dayCounts(storage: Pick<Storage, "getCounter">, day: string): Promise<TelemetryDayCounts> {
  const read = (outcome: Outcome) => storage.getCounter(outcomeCounter(day, outcome));
  const [accepted, duplicate, ...refused] = await Promise.all([read("accepted"), read("duplicate"), ...REFUSED_WORDS.map(read)]);
  const reasons = Object.fromEntries(REFUSED_WORDS.map((w, i) => [w, refused[i]!] as const).filter(([, n]) => n > 0));
  return { day, accepted: accepted!, duplicate: duplicate!, refused: refused.reduce((a, b) => a + b, 0), reasons };
}

export type TelemetryCountsReader = () => Promise<ApiHealth["telemetryCounts"]>;

export function createTelemetryCounts(deps: Pick<ServerDeps, "config" | "storage">): TelemetryCountsReader {
  let last: { until: number; value: Promise<ApiHealth["telemetryCounts"]> } | undefined;
  return async () => {
    if (!deps.config.telemetry) return undefined;
    const now = Date.now();
    if (!last || last.until <= now) {
      const value = Promise.all([dayCounts(deps.storage, dayKey(now)), dayCounts(deps.storage, dayKey(now - DAY_MS))])
        .then(([today, yesterday]) => ({ today, yesterday }))
        .catch(() => undefined);
      last = { until: now + COUNTS_CACHE_MS, value };
    }
    return last.value;
  };
}

function createClaims(storage: Pick<Storage, "addToCounter">) {
  let held: string[] = [];
  return {
    async take(name: string): Promise<number> {
      const n = await storage.addToCounter(name, 1, COUNTER_TTL_SECONDS);
      held.push(name);
      return n;
    },
    async giveBack(only?: string): Promise<void> {
      const back = held.filter((name) => only === undefined || name === only);
      held = held.filter((name) => !back.includes(name));
      await Promise.allSettled(back.map((name) => storage.addToCounter(name, -1, COUNTER_TTL_SECONDS)));
    },
  };
}
type Claims = ReturnType<typeof createClaims>;

export function createTelemetryRoute(deps: Pick<ServerDeps, "config" | "storage">) {
  const { config, storage } = deps;
  const known = new Map<string, Known>();
  const salts = new Map<string, Promise<string>>();

  function daySalt(day: string): Promise<string> {
    const hit = salts.get(day);
    if (hit) return hit;
    const value = storage.getOrCreateDailySecret(day).then((secret) =>
      createHash("sha256").update(`${secret}|${config.telemetrySalt ?? ""}`).digest("hex"),
    );
    value.catch(() => {
      if (salts.get(day) === value) salts.delete(day);
    });
    if (salts.size >= 2) for (const d of [...salts.keys()].sort().slice(0, salts.size - 1)) salts.delete(d);
    salts.set(day, value);
    return value;
  }

  function remember(id: string, entry: Omit<Known, "until">, now: number): Known {
    known.delete(id);
    if (known.size >= GAME_CACHE.max) known.delete(known.keys().next().value!);
    const k = { ...entry, until: now + (entry.version === null ? GAME_CACHE.missingMs : GAME_CACHE.existsMs) };
    known.set(id, k);
    return k;
  }

  async function gameState(id: string, fresh: boolean, now: number): Promise<Known> {
    const hit = known.get(id);
    if (hit && hit.until > now && !fresh) return hit;
    const game = await storage.getGame(id);
    return remember(id, { version: game ? game.version : null, published: !!game?.published }, now);
  }

  const playCaps: Record<PlayKind, { sender: number; game: number }> = {
    h: { sender: config.telemetryMaxSessionsPerSenderPerGamePerDay, game: config.telemetryMaxSessionsPerGamePerDay },
    a: { sender: config.telemetryMaxAutoSessionsPerSenderPerGamePerDay, game: config.telemetryMaxAutoSessionsPerGamePerDay },
    p: { sender: config.telemetryMaxProbeSessionsPerSenderPerGamePerDay, game: config.telemetryMaxProbeSessionsPerGamePerDay },
  };

  const tooMany = () => new HttpError(429, "rate_limited", "Too many play reports today.");

  async function claimAndStore(claims: Claims, batch: TelemetryBatch, sender: string, salt: string, now: number): Promise<TelemetryRefusal | null> {
    const day = dayKey(now);
    const kind = playKind(batch);
    const mark = (key: string) => `telok#${keyedHash(key, [batch.g, kind, batch.s])}`;
    const once = (key: string) => `telsq#${keyedHash(key, [batch.g, kind, batch.s, String(batch.seq)])}`;
    let newSender = false;

    if ((await storage.getCounter(mark(salt))) <= 0) {
      const saltBefore = await daySalt(dayKey(now - DAY_MS));
      if ((await storage.getCounter(mark(saltBefore))) > 0) {
        if ((await storage.getCounter(once(saltBefore))) > 0) return "duplicate";
      } else if ((await claims.take(mark(salt))) > 1) {
        await claims.giveBack(mark(salt));
      } else {
        const plays = await claims.take(`telses#${keyedHash(salt, [sender, batch.g, day, kind])}`);
        if (plays > playCaps[kind].sender) return "session_cap";
        if ((await claims.take(`telg#${batch.g}#${day}#${kind}`)) > playCaps[kind].game) return "session_cap";
        newSender = kind === "h" && plays === 1;
      }
    }

    if ((await claims.take(once(salt))) > 1) return "duplicate";
    if ((await claims.take(`telg#${batch.g}#${day}#b`)) > config.telemetryMaxBatchesPerGamePerDay) return "game_cap";
    if ((await claims.take(`telall#${day}`)) > config.telemetryMaxPerDay) throw tooMany();
    await storage.putTelemetry(batch, now, newSender ? { newSender: true } : undefined);
    return null;
  }

  async function storeOnce(batch: TelemetryBatch, sender: string, salt: string, now: number): Promise<TelemetryRefusal | null> {
    const claims = createClaims(storage);
    let stored = false;
    try {
      const why = await claimAndStore(claims, batch, sender, salt, now);
      stored = why === null;
      return why;
    } finally {
      if (!stored) await claims.giveBack();
    }
  }

  async function receive(request: Request, ctx: ApiContext | undefined): Promise<TelemetryRefusal | null> {
    if (!config.telemetry) return "off";
    const body = await readJson(request, LIMITS.telemetry);
    const batch = parseTelemetryBatch(body);
    if (!batch || !batchInVocabulary(batch) || !batchShapeOk(batch)) throw new HttpError(400, "invalid_telemetry", "That play report is not in the expected format.");
    if (batch.gv === 0) return "draft";

    const now = Date.now();
    const day = dayKey(now);
    try {
      const salt = await daySalt(day);
      const sender = senderHash(clientIp(config, request, ctx?.clientIp), day, salt);
      if ((await storage.addToCounter(`tel#${sender}#${day}`, 1, COUNTER_TTL_SECONDS)) > config.telemetryMaxPerSenderPerDay) throw tooMany();

      let game = await gameState(batch.g, false, now);
      if (game.version !== null && batch.gv > game.version) game = await gameState(batch.g, true, now);
      if (game.version === null || batch.gv > game.version) throw new HttpError(404, "unknown_game", "That game does not exist.");
      if (!game.published) return "unpublished";
      return await storeOnce(batch, sender, salt, now);
    } catch (err) {
      if (err instanceof HttpError) throw err;
      const e = err as { name?: string; message?: string };
      console.error(`[gen/server] telemetry storage failed: ${e?.name ?? "Error"}: ${e?.message ?? String(err)}`);
      throw new HttpError(503, "unavailable", "Play reports cannot be stored right now.");
    }
  }

  async function tally(outcome: Outcome): Promise<void> {
    try {
      await storage.addToCounter(outcomeCounter(dayKey(), outcome), 1, COUNTER_TTL_SECONDS);
    } catch {
      return;
    }
  }

  return async function postTelemetry(request: Request, ctx: ApiContext | undefined): Promise<Response> {
    let why: TelemetryRefusal | null;
    try {
      why = await receive(request, ctx);
    } catch (err) {
      await tally(errorWord(err));
      throw err;
    }
    await tally(why ?? "accepted");
    return why ? notStored(why) : noContent();
  };
}

function notStored(why: TelemetryRefusal): Response {
  const answer: TelemetryAnswer = { stored: false, why };
  return json(200, answer);
}

function noContent(): Response {
  return new Response(null, { status: 204, headers: { "cache-control": "no-store" } });
}
